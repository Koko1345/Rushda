// Platzhalter-Töne für die LOKALE Entwicklung: Legt für jeden Text aus der
// Buchstaben-Übersicht und den Übungen, der noch keine Aufnahme hat, einen
// kurzen Piepton in die Aussprache-Bibliothek. So kann man alle Abspielknöpfe
// ausprobieren, ohne selbst aufzunehmen. Ein Ton ist KEINE Aussprache.
//
// Aufruf im Projektordner:
//   pnpm dev:audio              Platzhalter anlegen (Vorhandenes bleibt)
//   pnpm dev:audio --entfernen  alle Platzhalter wieder löschen
// NIEMALS in Produktion verwenden.
import { like } from "drizzle-orm";
import { db } from "@/server/db";
import { pronunciations } from "@/server/db/schema";
import { deleteObject } from "@/server/storage";
import { placeholderMarker } from "@/shared/schemas/pronunciations";
import {
  addPlaceholderPronunciations,
  allPronunciationTexts,
} from "./lib/placeholder-audio";

async function removePlaceholders() {
  const removed = await db
    .delete(pronunciations)
    .where(like(pronunciations.storageKey, `%/${placeholderMarker}%`))
    .returning({ storageKey: pronunciations.storageKey });
  for (const row of removed) {
    await deleteObject(row.storageKey);
  }
  console.log(`✓ ${removed.length} Platzhalter-Töne gelöscht.`);
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Platzhalter-Töne werden in Produktion nicht angelegt.");
  }
  if (process.argv.includes("--entfernen")) {
    await removePlaceholders();
    return;
  }
  const texts = await allPronunciationTexts();
  const added = await addPlaceholderPronunciations(texts);
  console.log(
    `✓ ${added} Platzhalter-Töne angelegt (${texts.length - added} Texte hatten schon eine Aufnahme).`,
  );
  console.log(
    "  In der Verwaltung unter „Aussprache“ als „Platzhalter-Ton“ markiert.",
  );
  console.log("  Wieder entfernen: pnpm dev:audio --entfernen");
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
