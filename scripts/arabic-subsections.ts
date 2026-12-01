// EINMALIG für bestehende Datenbanken (lokal): Arabisch bekommt die
// Unterbereiche „Lesen“ und „Verstehen“ (November 2026). Löscht nichts.
//
// - legt den obersten Bereich „Arabisch“ (Slug `arabisch`) und den noch leeren
//   Unterbereich „Verstehen“ an (über die Startdaten)
// - der bisherige Bereich `arabisch-lesen` (mit den drei Levels) heißt jetzt
//   „Lesen“ und hängt unter „Arabisch“ – Adressen, Fortschritt und Beiträge
//   bleiben
// - Reihenfolge der Bereiche wie in den Startdaten
//
// Aufruf im Projektordner:
//   pnpm exec tsx --conditions=react-server --env-file=.env scripts/arabic-subsections.ts
//       zeigt nur, was passieren würde
//   … scripts/arabic-subsections.ts --ausfuehren
//       führt es aus
// In Produktion nicht nötig (neue Datenbanken bekommen den Aufbau aus den Startdaten).
import { eq } from "drizzle-orm";
import { db } from "@/server/db";
import { sections } from "@/server/db/schema";
import { seedSections } from "@/server/seed/data";
import { seedContent } from "@/server/seed/seed-content";

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Nur für die lokale Entwicklung gedacht.");
  }
  const execute = process.argv.includes("--ausfuehren");
  const reading = seedSections.find((s) => s.slug === "arabisch-lesen");
  if (!reading?.parent) throw new Error("Startdaten ohne „Lesen“.");

  const [current] = await db
    .select({ title: sections.title, parentId: sections.parentId })
    .from(sections)
    .where(eq(sections.slug, reading.slug));
  if (!current) {
    console.log("Bereich arabisch-lesen fehlt – `pnpm db:seed` legt alles an.");
    return;
  }
  console.log(
    `„${current.title}“ → „${reading.title}“ (Unterbereich von „Arabisch“)`,
  );
  console.log(
    "Neu, falls noch nicht da: „Arabisch“ (oben) und „Verstehen“ (leer)",
  );
  console.log("Reihenfolge der Bereiche wie in den Startdaten");
  if (!execute) {
    console.log("\nNur angezeigt. Ausführen mit: … --ausfuehren");
    return;
  }

  // Legt „Arabisch“ und „Verstehen“ an (bestehende Bereiche bleiben, wie sie sind).
  const result = await seedContent();

  await db.transaction(async (tx) => {
    const [parent] = await tx
      .select({ id: sections.id })
      .from(sections)
      .where(eq(sections.slug, reading.parent!));
    if (!parent) throw new Error("„Arabisch“ fehlt nach den Startdaten.");
    await tx
      .update(sections)
      .set({
        title: reading.title,
        titleAr: reading.titleAr,
        parentId: parent.id,
      })
      .where(eq(sections.slug, reading.slug));
    for (const [index, section] of seedSections.entries()) {
      await tx
        .update(sections)
        .set({ sortOrder: index })
        .where(eq(sections.slug, section.slug));
    }
  });
  console.log(
    `✓ Fertig (${result.created.sections} Bereich(e) neu angelegt, „Lesen“ untergeordnet).`,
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
