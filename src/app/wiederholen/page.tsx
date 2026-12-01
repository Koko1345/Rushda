import type { Metadata } from "next";
import { ReviewPlayer } from "@/components/learning/review-player";
import { requirePageUser } from "@/server/auth/page";
import { getGoalStatus } from "@/server/services/activity";
import { getReviewSession } from "@/server/services/review";
import { newCardsPerDay } from "@/shared/flashcards";

export const metadata: Metadata = { title: "Wiederholen – Rushda" };

export default async function ReviewPage() {
  const user = await requirePageUser();
  const [session, goal] = await Promise.all([
    getReviewSession(user),
    getGoalStatus(user),
  ]);
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <p className="eyebrow">Karteikarten</p>
        <h1 className="page-title">Wiederholen</h1>
        <p className="text-sm text-ink-muted">
          {session.dueCount === 0 && session.newCount === 0
            ? `Du hast ${session.totalCards} ${session.totalCards === 1 ? "Karte" : "Karten"}.`
            : `Heute: ${session.dueCount} fällig, ${session.newCount} neu (höchstens ${newCardsPerDay} neue pro Tag).`}{" "}
          Was du gut kannst, kommt seltener dran – was schwerfällt, öfter.
        </p>
      </header>
      <ReviewPlayer cards={session.cards} goal={goal} />
    </div>
  );
}
