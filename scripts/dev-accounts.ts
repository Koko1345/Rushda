// Legt feste Testkonten für die LOKALE Entwicklung an (eins pro Rolle) und gibt
// die Zugangsdaten aus. Aufruf im Projektordner:  pnpm dev:accounts
//
// Kann mehrfach laufen: Vorhandene Konten bleiben, Rolle und Kurszuweisungen
// werden wiederhergestellt. NIEMALS in Produktion verwenden – die Passwörter
// stehen hier absichtlich im Klartext.
import { eq } from "drizzle-orm";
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
import type { UserRole } from "@/shared/schemas/user";

const devAccounts: {
  role: UserRole;
  name: string;
  email: string;
  password: string;
}[] = [
  {
    role: "ADMIN",
    name: "Dev Admin",
    email: "dev-admin@example.com",
    password: "Dev-Admin-2026!",
  },
  {
    role: "TEACHER",
    name: "Dev Lehrer",
    email: "dev-lehrer@example.com",
    password: "Dev-Lehrer-2026!",
  },
  {
    role: "STUDENT",
    name: "Dev Student",
    email: "dev-student@example.com",
    password: "Dev-Student-2026!",
  },
];

// Der Lehrer bekommt diese Kurse (aus den Startdaten), sofern vorhanden.
const teacherCourseSlugs = ["das-arabische-alphabet", "fiqh"];

async function ensureAccount(account: (typeof devAccounts)[number]) {
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, account.email));
  const id =
    existing?.id ??
    (
      await auth.api.signUpEmail({
        body: {
          name: account.name,
          email: account.email,
          password: account.password,
        },
      })
    ).user.id;
  await db.update(users).set({ role: account.role }).where(eq(users.id, id));
  return { id, created: !existing };
}

// Beispiel-Beiträge für den Lern-Feed (BEISPIELINHALTE – nur lokal).
const examplePosts = [
  {
    section: "arabisch-lesen",
    lesson: "kurze-vokale",
    title: "Merkhilfe: Fatha, Kasra, Damma",
    body: "Fatha liegt **oben** wie ein Dach – du sagst „a“.\nKasra liegt **unten** – „i“.\nDamma ist ein kleines Wāw – „u“.\n\nÜbe mit بَ بِ بُ und sprich laut mit.",
  },
  {
    section: "arabisch-lesen",
    lesson: null,
    title: "Tipp: Jeden Tag fünf Minuten",
    body: "Lieber kurz und täglich als lange und selten. Fünf Minuten Buchstaben-Übersicht am Tag bringen mehr als eine Stunde am Wochenende.",
  },
  {
    section: "wissen",
    lesson: null,
    title: "Was bedeutet طهارة?",
    body: "Ṭahāra bedeutet Reinheit. Im Level „Fiqh“ lernst du, warum sie für das Gebet wichtig ist.",
  },
];

// Beispiel für eine „Frage der Woche“ (eigene Prüfung über den Titel, damit
// sie auch in schon vorhandenen Entwicklungsdatenbanken ergänzt wird).
const examplePoll = {
  title: "Frage der Woche: Welches Zeichen steht für „u“?",
  poll: {
    options: [
      { id: "fatha", text: "Fatha (بَ)" },
      { id: "kasra", text: "Kasra (بِ)" },
      { id: "damma", text: "Damma (بُ)" },
    ],
    correctOptionId: "damma",
    explanation: "Die Damma sieht aus wie ein kleines Wāw und klingt wie „u“.",
  },
};

/** Legt die Beispiel-Frage der Woche an, falls es sie noch nicht gibt. */
async function ensureExamplePoll(teacherId: string) {
  const [existing] = await db
    .select({ id: posts.id })
    .from(posts)
    .where(eq(posts.title, examplePoll.title));
  const [section] = await db
    .select({ id: sections.id })
    .from(sections)
    .where(eq(sections.slug, "arabisch-lesen"));
  if (existing || !section) return false;
  await db.insert(posts).values({
    authorId: teacherId,
    sectionId: section.id,
    title: examplePoll.title,
    body: "",
    poll: examplePoll.poll,
    status: "PUBLISHED",
    publishedAt: new Date(),
  });
  return true;
}

/** Legt die Beispiel-Beiträge an, wenn der Lehrer noch keine hat. */
async function ensureExamplePosts(teacher: {
  id: string;
  name: string;
  email: string;
}) {
  const existing = await db
    .select({ id: posts.id })
    .from(posts)
    .where(eq(posts.authorId, teacher.id));
  if (existing.length > 0) return 0;
  await ensureTeacherProfile({ ...teacher, role: "TEACHER" });
  let created = 0;
  for (const [index, example] of examplePosts.entries()) {
    const [section] = await db
      .select({ id: sections.id })
      .from(sections)
      .where(eq(sections.slug, example.section));
    if (!section) continue;
    const [lesson] = example.lesson
      ? await db
          .select({ id: lessons.id })
          .from(lessons)
          .where(eq(lessons.slug, example.lesson))
      : [];
    await db.insert(posts).values({
      authorId: teacher.id,
      sectionId: section.id,
      lessonId: lesson?.id ?? null,
      title: example.title,
      body: example.body,
      status: "PUBLISHED",
      // Ältere Beiträge etwas früher datieren, damit die Reihenfolge stimmt.
      publishedAt: new Date(
        Date.now() - (examplePosts.length - index) * 3_600_000,
      ),
    });
    created++;
  }
  return created;
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Testkonten werden in Produktion nicht angelegt.");
  }

  const rows: string[] = [];
  let examplePostCount = 0;
  for (const account of devAccounts) {
    const { id, created } = await ensureAccount(account);
    if (account.role === "TEACHER") {
      for (const slug of teacherCourseSlugs) {
        const [course] = await db
          .select({ id: courses.id })
          .from(courses)
          .where(eq(courses.slug, slug));
        if (course) {
          await db
            .insert(courseTeachers)
            .values({ courseId: course.id, userId: id })
            .onConflictDoNothing();
        }
      }
      examplePostCount = await ensureExamplePosts({
        id,
        name: account.name,
        email: account.email,
      });
      if (await ensureExamplePoll(id)) examplePostCount++;
    }
    rows.push(
      `  ${account.role.padEnd(8)} ${account.email.padEnd(26)} ${account.password}${created ? "" : "   (gab es schon)"}`,
    );
  }

  console.log("✓ Testkonten für http://localhost:3000\n");
  console.log(`  ${"Rolle".padEnd(8)} ${"E-Mail".padEnd(26)} Passwort`);
  console.log(rows.join("\n"));
  console.log(
    "\n  Der Lehrer ist den Kursen „Das arabische Alphabet“ und „Grundlagen der Reinheit“ zugewiesen.",
  );
  if (examplePostCount > 0) {
    console.log(
      `  ${examplePostCount} Beispiel-Beiträge des Lehrers angelegt (siehe /entdecken).`,
    );
  }
  console.log(
    "  Hinweis: Wurde ein Passwort über die Website geändert, gilt das neue.",
  );
}

main().then(
  () => process.exit(0),
  (error: unknown) => {
    console.error(
      `✗ ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exit(1);
  },
);
