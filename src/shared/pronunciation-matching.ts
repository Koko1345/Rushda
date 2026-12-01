// Mehrere Aufnahmen auf einmal hochladen: Welche Datei gehört zu welchem Text?
// Reine Funktionen (ohne Browser und Datenbank) – getestet in
// pronunciation-matching.test.ts.
//
// Regeln, in dieser Reihenfolge:
// 1. Dateiname = arabischer Text („كَتَبَ.mp3“) → eindeutig.
// 2. Dateiname = Umschrift („kataba.mp3“). Verglichen wird „gefaltet“: klein,
//    ohne Leer-/Bindestriche und Sonderzeichen. Zuerst streng (ā = „aa“, damit
//    „baa.mp3“ der Buchstabe Bā ist und „ba.mp3“ die Silbe بَ; „ṣi“ ≠ „si“),
//    dann locker (ā = „a“, ṣ = s, damit „kitab.mp3“ auch كِتَاب findet).
// 3. Sonst: mehrdeutig oder kein Treffer – dann wählt der Mensch.

import { containsArabic } from "@/shared/arabic";
import { pronunciationKey } from "@/shared/harakat";

export type PronunciationTarget = {
  text: string;
  transliterations: string[];
};

export type FileMatch =
  | { kind: "matched"; text: string; by: "arabic" | "transliteration" }
  | { kind: "ambiguous"; candidates: string[] }
  | { kind: "none" };

/** „kataba.mp3“ → „kataba“, „Aufnahme 1.m4a“ → „Aufnahme 1“. */
export function baseName(filename: string): string {
  return filename.replace(/\.[^./\\]+$/, "").trim();
}

/**
 * Umschrift zum Vergleichen vereinfachen.
 * `strict`: lange Vokale doppelt („ā“ → „aa“), Punkte der emphatischen
 * Laute bleiben („ṣi“ ≠ „si“, sonst wären صِ und سِ nicht zu unterscheiden).
 * Locker: alle Zeichen weg („ṣ“ → „s“, „ʿ“ fällt weg) und „aa“ → „a“.
 */
export function foldTransliteration(value: string, strict: boolean): string {
  const decomposed = value
    .normalize("NFD")
    .toLowerCase()
    // Makron (U+0304) = langer Vokal → doppelt schreiben.
    .replace(/([aiu])̄/g, "$1$1");
  if (strict) {
    // Buchstaben, Ziffern und den Punkt darunter (U+0323) behalten;
    // ʿ (U+02BF) und ʾ (U+02BE) fallen weg.
    return decomposed
      .replace(/[^\p{L}\p{N}̣]/gu, "")
      .replace(/[ʿʾ]/g, "")
      .normalize("NFC");
  }
  return decomposed
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]/g, "")
    .replace(/aa/g, "a")
    .replace(/ii/g, "i")
    .replace(/uu/g, "u");
}

/** Ordnet einen Dateinamen einem Text zu (siehe Regeln oben). */
export function matchFile(
  filename: string,
  targets: readonly PronunciationTarget[],
): FileMatch {
  const name = baseName(filename);
  if (containsArabic(name)) {
    const key = pronunciationKey(name);
    const hit = targets.find((target) => target.text === key);
    return hit
      ? { kind: "matched", text: hit.text, by: "arabic" }
      : { kind: "none" };
  }
  for (const strict of [true, false]) {
    const key = foldTransliteration(name, strict);
    if (key === "") {
      return { kind: "none" };
    }
    const hits = targets.filter((target) =>
      target.transliterations.some(
        (translit) => foldTransliteration(translit, strict) === key,
      ),
    );
    if (hits.length === 1) {
      return { kind: "matched", text: hits[0]!.text, by: "transliteration" };
    }
    if (hits.length > 1) {
      return { kind: "ambiguous", candidates: hits.map((hit) => hit.text) };
    }
  }
  return { kind: "none" };
}

/** Texte, denen mehr als eine Datei zugeordnet ist (dann nicht hochladen). */
export function duplicateTexts(
  assigned: readonly (string | null)[],
): Set<string> {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const text of assigned) {
    if (!text) continue;
    if (seen.has(text)) duplicates.add(text);
    seen.add(text);
  }
  return duplicates;
}

/**
 * Führt `tasks` aus, höchstens `limit` gleichzeitig („Warteschlange mit
 * Arbeitern“): Jeder Arbeiter holt sich die nächste Aufgabe, sobald er frei
 * ist. Ein Fehler stoppt die anderen nicht – jede Aufgabe meldet ihr Ergebnis
 * selbst. Doku: https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Promise/all
 */
export async function runLimited<T>(
  tasks: readonly (() => Promise<T>)[],
  limit: number,
): Promise<T[]> {
  const results: T[] = new Array(tasks.length);
  let next = 0;
  async function worker() {
    while (next < tasks.length) {
      const index = next++;
      results[index] = await tasks[index]!();
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(limit, tasks.length) }, worker),
  );
  return results;
}
