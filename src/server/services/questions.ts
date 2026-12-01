import "server-only";
import { and, asc, desc, eq, isNull, ne, type SQL, sql } from "drizzle-orm";
import { type CurrentUser, requireRole } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { postComments, posts, users } from "@/server/db/schema";
import {
  type QuestionFilter,
  questionFilterSchema,
  type TeacherQuestion,
} from "@/shared/schemas/community";

// Fragen-Übersicht für Lehrer: alle Fragen von anderen (oberste Kommentare)
// unter den EIGENEN Beiträgen – der Admin sieht alle Beiträge.
// "Offen" = der Lehrer des Beitrags hat noch nicht geantwortet und keine
// Antwort ist als "Antwort des Lehrers" markiert.

const pageSize = 100;

// Die Antworten stehen in derselben Tabelle – in der Unterabfrage heißt sie
// "reply", die äußere Zeile (die Frage) bleibt "post_comments".
// (Drizzles `alias()` schreibt in einer sql-Vorlage nur den Namen, nicht
// "post_comments AS reply" – deshalb hier ausgeschrieben.)

/** SQL: Gibt es eine Antwort des Beitrags-Lehrers bzw. eine markierte? */
const answeredSql = sql<boolean>`exists (
  select 1 from post_comments as reply
  where reply.parent_id = ${postComments.id}
    and reply.hidden_at is null
    and (reply.author_id = ${posts.authorId} or reply.is_teacher_answer)
)`;

const replyCountSql = sql<number>`(
  select count(*)::int from post_comments as reply
  where reply.parent_id = ${postComments.id} and reply.hidden_at is null
)`;

/** Bedingungen: nur Fragen anderer, nicht ausgeblendet, nur eigene Beiträge. */
function questionConditions(user: CurrentUser, filter: QuestionFilter): SQL {
  const conditions: SQL[] = [
    isNull(postComments.parentId),
    isNull(postComments.hiddenAt),
    ne(postComments.authorId, posts.authorId),
  ];
  if (user.role !== "ADMIN") conditions.push(eq(posts.authorId, user.id));
  if (filter === "open") conditions.push(sql`not ${answeredSql}`);
  return and(...conditions)!;
}

export async function listTeacherQuestions(
  actor: CurrentUser | null,
  filterInput: unknown = "open",
): Promise<TeacherQuestion[]> {
  const user = requireRole(actor, ["ADMIN", "TEACHER"]);
  const filter = questionFilterSchema.parse(filterInput);
  const rows = await db
    .select({
      id: postComments.id,
      postId: postComments.postId,
      postTitle: posts.title,
      body: postComments.body,
      author: users.name,
      createdAt: postComments.createdAt,
      answered: answeredSql,
      replyCount: replyCountSql,
    })
    .from(postComments)
    .innerJoin(posts, eq(postComments.postId, posts.id))
    .innerJoin(users, eq(postComments.authorId, users.id))
    .where(questionConditions(user, filter))
    // Offene: wer am längsten wartet, zuerst. Alle: neueste zuerst.
    .orderBy(
      filter === "open"
        ? asc(postComments.createdAt)
        : desc(postComments.createdAt),
    )
    .limit(pageSize);
  return rows.map((row) => ({
    ...row,
    createdAt: row.createdAt.toISOString(),
  }));
}

/** Für die Verwaltung: Anzahl offener Fragen. */
export async function countOpenQuestions(
  actor: CurrentUser | null,
): Promise<number> {
  const user = requireRole(actor, ["ADMIN", "TEACHER"]);
  const [row] = await db
    .select({ value: sql<number>`count(*)::int` })
    .from(postComments)
    .innerJoin(posts, eq(postComments.postId, posts.id))
    .where(questionConditions(user, "open"));
  return row?.value ?? 0;
}
