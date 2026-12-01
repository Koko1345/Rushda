import "server-only";
import { and, eq, gte, sql } from "drizzle-orm";
import { type CurrentUser, requireUser } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { dailyActivity, learningGoals } from "@/server/db/schema";
import { parseInput } from "@/server/errors";
import {
  addDays,
  berlinDay,
  currentStreak,
  defaultDailyGoal,
} from "@/shared/flashcards";
import { type GoalStatus, goalInputSchema } from "@/shared/schemas/flashcards";

// Tagesziel und Serie. Ein Lernschritt = eine wiederholte Karte, eine
// abgeschlossene Lektion oder ein abgegebenes Quiz. Gezählt nach deutscher
// Zeit (Europe/Berlin). Nur für den Nutzer selbst – nie für andere sichtbar.

/** So weit zurück wird die Serie berechnet (danach reicht es als Anzeige). */
const streakWindowDays = 400;

async function dailyGoalOf(userId: string): Promise<number> {
  const [row] = await db
    .select({ dailyGoal: learningGoals.dailyGoal })
    .from(learningGoals)
    .where(eq(learningGoals.userId, userId));
  return row?.dailyGoal ?? defaultDailyGoal;
}

/**
 * Zählt Lernschritte für heute. Wird von anderen Services aufgerufen, NACHDEM
 * die eigentliche Aktion geklappt hat. Ein Fehler hier darf die Aktion nicht
 * kaputt machen – er wird nur protokolliert.
 */
export async function recordLearningSteps(
  userId: string,
  steps = 1,
  now = new Date(),
) {
  try {
    const goal = await dailyGoalOf(userId);
    await db
      .insert(dailyActivity)
      .values({ userId, day: berlinDay(now), steps, goal })
      .onConflictDoUpdate({
        target: [dailyActivity.userId, dailyActivity.day],
        set: { steps: sql`${dailyActivity.steps} + ${steps}`, goal },
      });
  } catch (error) {
    console.error("Lernschritt konnte nicht gezählt werden", error);
  }
}

export async function getGoalStatus(
  actor: CurrentUser | null,
  now = new Date(),
): Promise<GoalStatus> {
  const user = requireUser(actor);
  const today = berlinDay(now);
  const [dailyGoal, rows] = await Promise.all([
    dailyGoalOf(user.id),
    db
      .select({
        day: dailyActivity.day,
        steps: dailyActivity.steps,
        goal: dailyActivity.goal,
      })
      .from(dailyActivity)
      .where(
        and(
          eq(dailyActivity.userId, user.id),
          gte(dailyActivity.day, addDays(today, -streakWindowDays)),
        ),
      ),
  ]);
  const todaySteps = rows.find((row) => row.day === today)?.steps ?? 0;
  // Heute zählt das aktuelle Ziel; frühere Tage das Ziel von damals.
  const reachedDays = new Set(
    rows
      .filter((row) =>
        row.day === today ? row.steps >= dailyGoal : row.steps >= row.goal,
      )
      .map((row) => row.day),
  );
  return {
    dailyGoal,
    today: todaySteps,
    reached: todaySteps >= dailyGoal,
    streak: currentStreak(reachedDays, today),
  };
}

export async function setDailyGoal(actor: CurrentUser | null, input: unknown) {
  const user = requireUser(actor);
  const { dailyGoal } = parseInput(goalInputSchema, input);
  await db
    .insert(learningGoals)
    .values({ userId: user.id, dailyGoal })
    .onConflictDoUpdate({
      target: learningGoals.userId,
      set: { dailyGoal },
    });
  return { dailyGoal };
}
