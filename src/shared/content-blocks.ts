import { arabicLetters } from "./arabic-letters";
import { basicSyllables, basicSyllableTransliterations } from "./harakat";

// Besondere Blöcke im Lektionstext (Markdown): ```kennung``` + ``` fügt an der
// Stelle eine Komponente ein (Darstellung in src/components/markdown/).
// Hier nur, was Server UND Browser wissen müssen – z. B. welche Aufnahmen ein
// Block braucht (der Server signiert sie mit der Lektion).

/** Alle 28 Buchstaben in Anfangs-, Mittel- und Endform (Karten). */
export const letterFormsBlock = "buchstaben-formen";
/** Tabelle der kurzen Vokale mit Beispielen zum Anhören. */
export const harakatTableBlock = "harakat-tabelle";
/** Ähnliche Laute paarweise zum Anhören und Vergleichen (سَ – صَ …). */
export const soundPairsBlock = "laute-vergleich";
/**
 * Wörter zum Anhören: im Block je Zeile „Arabisch | Umschrift | Bedeutung“,
 * z. B. ```woerter + „مِنْ | min | von“ + ```.
 */
export const wordTableBlock = "woerter";

/** Beispiel-Buchstaben der Harakat-Tabelle: Bā, Wāw, Yā. */
const harakatExampleLetterIds = ["ba", "waw", "ya"] as const;

export type HarakatExample = { text: string; transliteration: string };

/**
 * Beispiele je Ḥaraka (Reihenfolge: Fatḥa, Kasra, Ḍamma), z. B. für Fatḥa
 * بَ ba · وَ wa · يَ ya. Dieselben Silben wie in der Buchstaben-Übersicht –
 * dafür gibt es schon Aufnahmen.
 */
export function harakatTableExamples(): HarakatExample[][] {
  const letters = harakatExampleLetterIds.map((id) => {
    const letter = arabicLetters.find((l) => l.id === id);
    if (!letter) throw new Error(`Buchstabe ${id} fehlt.`);
    return {
      texts: basicSyllables(letter.char),
      translits: basicSyllableTransliterations(letter),
    };
  });
  return [0, 1, 2].map((vowel) =>
    letters.map((letter) => ({
      text: letter.texts[vowel]!,
      transliteration: letter.translits[vowel]!,
    })),
  );
}

/**
 * Paare ähnlicher Laute: leicht – schwer/tief (bzw. zwei leicht verwechselbare).
 * Angehört wird jeweils die Silbe mit Fatḥa (سَ sa – صَ ṣa): Einen Mitlaut
 * allein kann man nicht sprechen, und die Namen („Sīn“ – „Ṣād“) klingen zu
 * verschieden. Dieselben Silben wie in der Buchstaben-Übersicht.
 */
const soundPairDefinitions = [
  ["sin", "sad", "ص mit zurückgezogener Zunge, dunkel"],
  ["ta", "tta", "ط dunkel und voll"],
  ["dal", "dad", "ض dunkel und voll"],
  ["dhal", "zza", "ظ dunkel und voll"],
  ["kaf", "qaf", "ق ganz hinten am Zäpfchen"],
  ["ha", "hha", "ح kräftig gehaucht aus der Rachenmitte"],
  ["hha", "kha", "ح ist gehaucht, خ ist gerieben wie in „Bach“"],
  ["dhal", "zay", "ذ wie im englischen „this“, ز wie in „Sonne“"],
] as const;

export type SoundPairSide = {
  char: string;
  text: string;
  transliteration: string;
};
export type SoundPair = {
  first: SoundPairSide;
  second: SoundPairSide;
  difference: string;
};

function pairSide(id: string): SoundPairSide {
  const letter = arabicLetters.find((l) => l.id === id);
  if (!letter) throw new Error(`Buchstabe ${id} fehlt.`);
  return {
    char: letter.char,
    text: basicSyllables(letter.char)[0]!,
    transliteration: basicSyllableTransliterations(letter)[0]!,
  };
}

export function soundPairs(): SoundPair[] {
  return soundPairDefinitions.map(([first, second, difference]) => ({
    first: pairSide(first),
    second: pairSide(second),
    difference,
  }));
}

export type WordTableRow = {
  text: string;
  transliteration: string;
  meaning: string;
};

/** Zeilen eines Wörter-Blocks; Zeilen ohne arabischen Text fallen weg. */
export function wordTableRows(body: string): WordTableRow[] {
  return body
    .split("\n")
    .map((line) => line.split("|").map((part) => part.trim()))
    .filter(([text]) => Boolean(text))
    .map(([text, transliteration = "", meaning = ""]) => ({
      text: text!.normalize("NFC"),
      transliteration,
      meaning,
    }));
}

/** Inhalte aller Wörter-Blöcke im Text (für die Aufnahmen). */
function wordTableBodies(markdown: string): string[] {
  const bodies: string[] = [];
  // Kennung wie `wordTableBlock` („woerter“).
  const pattern = /^```woerter[ \t]*\n([\s\S]*?)^```/gm;
  for (const match of markdown.matchAll(pattern)) bodies.push(match[1]!);
  return bodies;
}

/** Kennungen der Blöcke, die im Markdown-Text vorkommen. */
export function contentBlocksIn(markdown: string): Set<string> {
  const found = new Set<string>();
  for (const match of markdown.matchAll(/^```([\w-]+)[ \t]*$/gm)) {
    found.add(match[1]!);
  }
  return found;
}

/** Texte, für die die Blöcke eines Lektionstextes Aufnahmen brauchen. */
export function contentBlockAudioTexts(markdown: string): string[] {
  const blocks = contentBlocksIn(markdown);
  const texts: string[] = [];
  if (blocks.has(harakatTableBlock)) {
    texts.push(
      ...harakatTableExamples().flatMap((row) => row.map((e) => e.text)),
    );
  }
  if (blocks.has(soundPairsBlock)) {
    for (const pair of soundPairs()) {
      for (const side of [pair.first, pair.second]) {
        if (!texts.includes(side.text)) texts.push(side.text);
      }
    }
  }
  for (const body of wordTableBodies(markdown)) {
    for (const row of wordTableRows(body)) {
      if (!texts.includes(row.text)) texts.push(row.text);
    }
  }
  return texts;
}
