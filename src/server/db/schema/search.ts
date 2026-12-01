// Volltextsuche (PostgreSQL): berechnete Spalten vom Typ `tsvector`.
// Die Datenbank hält sie selbst aktuell ("GENERATED ALWAYS AS … STORED"),
// sobald sich Titel oder Text ändern. Ein GIN-Index macht die Suche schnell.
// Doku: https://www.postgresql.org/docs/current/textsearch-tables.html
import { type SQL, sql } from "drizzle-orm";
import { customType } from "drizzle-orm/pg-core";
import { alifVariants, arabicMarksPattern, plainAlif } from "@/shared/search";

export const tsvector = customType<{ data: string }>({
  dataType() {
    return "tsvector";
  },
});

/**
 * SQL, das eine Spalte genauso vereinfacht wie `normalizeSearchText`:
 * Harakat/Tatweel weg, Alif-Formen vereinheitlicht. Nur unveränderliche
 * ("immutable") Funktionen – Pflicht für berechnete Spalten.
 */
export function normalizedColumn(column: string): string {
  return `translate(regexp_replace(coalesce("${column}", ''), '${arabicMarksPattern}', '', 'g'), '${alifVariants}', '${plainAlif}')`;
}

/**
 * Suchdokument aus mehreren Spalten mit Gewichtung: Treffer im Titel (A)
 * zählen mehr als im Text (B). Deutsche Wortstämme („Vokale“ → „vokal“).
 */
export function searchDocument(
  parts: readonly [column: string, weight: "A" | "B"][],
): SQL {
  return sql.raw(
    parts
      .map(
        ([column, weight]) =>
          `setweight(to_tsvector('german'::regconfig, ${normalizedColumn(column)}), '${weight}')`,
      )
      .join(" || "),
  );
}
