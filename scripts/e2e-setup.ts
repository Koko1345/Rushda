// Setzt die E2E-Test-Datenbank neu auf. Wird von `pnpm test:e2e` vor dem Start
// des Testservers aufgerufen (siehe playwright.config.ts) – nicht von Hand nötig.
//
// 1. Datenbank aus DATABASE_URL löschen und neu anlegen (NUR wenn der Name auf
//    "_e2e" endet – Schutz für die Entwicklungsdatenbank)
// 2. Migrationen anwenden
// 3. Startdaten + Testkonten + Entwurfskurs + Test-Töne anlegen
import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { auth } from "@/server/auth";
import { db } from "@/server/db";
import {
  courses,
  courseTeachers,
  lessons,
  posts,
  sections,
  users,
} from "@/server/db/schema";
import { ensureTeacherProfile } from "@/server/services/teacher-profiles";
import { seedContent } from "@/server/seed/seed-content";
import { deleteAllWithPrefix } from "@/server/storage";
import { storageConfig } from "@/server/storage/config";
import {
  e2eAccounts,
  e2eDraftCourse,
  e2eMissingPronunciations,
  e2eAlphabetLessons,
  e2eFeedPost,
  e2eLeavingTeacher,
} from "../e2e/accounts";
import {
  addPlaceholderPronunciations,
  allPronunciationTexts,
} from "./lib/placeholder-audio";

async function recreateDatabase(databaseUrl: string) {
  const url = new URL(databaseUrl);
  const name = url.pathname.slice(1);
  // Schutz: niemals eine andere Datenbank als die Test-Datenbank löschen.
  if (!/^[a-z0-9_]+_e2e$/.test(name)) {
    throw new Error(
      `Abbruch: "${name}" ist keine E2E-Datenbank (Name muss auf _e2e enden).`,
    );
  }
  // Zum Löschen/Anlegen mit der Verwaltungsdatenbank "postgres" verbinden.
  url.pathname = "/postgres";
  const admin = postgres(url.toString(), { max: 1, onnotice: () => {} });
  try {
    // WITH (FORCE) trennt noch offene Verbindungen (z. B. eines alten Testservers).
    await admin.unsafe(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await admin.unsafe(`CREATE DATABASE "${name}"`);
  } finally {
    await admin.end();
  }
  return name;
}

async function createAccount(
  account: { name: string; email: string; password: string },
  role: "ADMIN" | "TEACHER" | "STUDENT",
) {
  // Über Better Auth registrieren (Passwort-Hash wie bei echten Nutzern) …
  const { user } = await auth.api.signUpEmail({
    body: {
      name: account.name,
      email: account.email,
      password: account.password,
    },
  });
  // … dann die Rolle direkt setzen (das Skript ist vertrauenswürdig).
  await db.update(users).set({ role }).where(eq(users.id, user.id));
  return user.id;
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL fehlt.");
  }
  const name = await recreateDatabase(databaseUrl);

  // Testdateien im Speicher leeren – aber NUR unter dem E2E-Präfix.
  const prefix = storageConfig().S3_KEY_PREFIX;
  if (prefix !== "e2e/") {
    throw new Error(`Abbruch: S3_KEY_PREFIX ist "${prefix}", erwartet "e2e/".`);
  }
  const removed = await deleteAllWithPrefix(prefix);
  await migrate(db, { migrationsFolder: "drizzle" });
  await seedContent();

  await createAccount(e2eAccounts.admin, "ADMIN");
  const teacherId = await createAccount(e2eAccounts.teacher, "TEACHER");
  await createAccount(e2eAccounts.student, "STUDENT");

  // Unveröffentlichter Kurs mit einer Lektion – der Lehrerin zugewiesen.
  const [section] = await db
    .select({ id: sections.id })
    .from(sections)
    .where(eq(sections.slug, e2eDraftCourse.sectionSlug));
  const [draft] = await db
    .insert(courses)
    .values({
      sectionId: section!.id,
      slug: e2eDraftCourse.slug,
      title: e2eDraftCourse.title,
      published: false,
      sortOrder: 99,
    })
    .returning({ id: courses.id });
  await db.insert(lessons).values({
    courseId: draft!.id,
    slug: e2eDraftCourse.lessonSlug,
    title: e2eDraftCourse.lessonTitle,
    content: "Nur für die Lehrerin sichtbar.",
    published: true,
  });

  const [alphabet] = await db
    .select({ id: courses.id })
    .from(courses)
    .where(eq(courses.slug, "das-arabische-alphabet"));
  await db.insert(lessons).values([
    {
      courseId: alphabet!.id,
      slug: e2eAlphabetLessons.quiz.slug,
      title: e2eAlphabetLessons.quiz.title,
      content: "Hier legt die Lehrerin im Test ein Quiz an.",
      published: true,
      sortOrder: 98,
    },
    {
      courseId: alphabet!.id,
      slug: e2eAlphabetLessons.draft.slug,
      title: e2eAlphabetLessons.draft.title,
      content: "Nur für Lehrer und Admin sichtbar.",
      published: false,
      sortOrder: 99,
    },
  ]);
  await db.insert(courseTeachers).values([
    { courseId: alphabet!.id, userId: teacherId },
    { courseId: draft!.id, userId: teacherId },
  ]);

  // Lern-Feed: ein veröffentlichter Beitrag der Lehrerin.
  await ensureTeacherProfile({
    id: teacherId,
    name: e2eAccounts.teacher.name,
    email: e2eAccounts.teacher.email,
    role: "TEACHER",
  });
  await db.insert(posts).values({
    authorId: teacherId,
    sectionId: section!.id,
    title: e2eFeedPost.title,
    body: e2eFeedPost.body,
    status: "PUBLISHED",
    publishedAt: new Date(),
  });

  // Ein zweiter Lehrer (gleicher Kurs) mit Beitrag – er löscht in
  // account.spec.ts sein Konto.
  const leavingId = await createAccount(e2eLeavingTeacher, "TEACHER");
  await db
    .insert(courseTeachers)
    .values({ courseId: alphabet!.id, userId: leavingId });
  await ensureTeacherProfile({
    id: leavingId,
    name: e2eLeavingTeacher.name,
    email: e2eLeavingTeacher.email,
    role: "TEACHER",
  });
  await db.insert(posts).values({
    authorId: leavingId,
    sectionId: section!.id,
    title: e2eLeavingTeacher.postTitle,
    body: "Wird mit dem Konto gelöscht.",
    status: "PUBLISHED",
    publishedAt: new Date(Date.now() - 60_000),
  });

  // Aussprache: Töne für alle Texte – bis auf ein paar, deren Upload getestet wird.
  const missing = new Set<string>(e2eMissingPronunciations);
  const texts = (await allPronunciationTexts()).filter((t) => !missing.has(t));
  const audio = await addPlaceholderPronunciations(texts);

  console.log(
    `✓ E2E-Datenbank "${name}" neu aufgesetzt, ${removed} alte Testdateien gelöscht, ${audio} Test-Töne angelegt.`,
  );
}

main().then(
  () => process.exit(0),
  (error: unknown) => {
    console.error(error);
    process.exit(1);
  },
);
