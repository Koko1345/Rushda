import type { SeedLesson } from "@/server/seed/data";
import { letterClusters, stripHarakat } from "@/shared/harakat";
import type { ExerciseInput } from "@/shared/schemas/exercises";

// Leseregel aus den Lese-Heften (S. 29) als eigene Lektion in Level 2 nach
// „Hamzat al-waṣl“: das Wort „Allāh“. (Die Lektion „Das Hā als Pronomen“ wurde
// am 28.11.2026 gestrichen.)
// Beispiele aus Gebet und Alltag (kein Qur'an-Text) → veröffentlicht wie die
// übrigen Lektionen von Level 2. Eigene Wortlisten, Medina-Schreibweise.
// Vor der Veröffentlichung von einem qualifizierten Lehrer prüfen lassen.

type Card = { text: string; transliteration: string; meaning: string };

const w = (text: string, transliteration: string, meaning: string): Card => ({
  text,
  transliteration,
  meaning,
});

const baseOf = (cluster: string) => stripHarakat(cluster.replace(/‍/g, ""));

/**
 * Das Wort „Allāh“: der Block ا/ٱ + ل + ل + ه (siehe letterClusters) – bzw.
 * in لِلَّهِ (ohne Alif) das Lām mit Schadda vor dem Hā.
 */
export function allahMarks(text: string): number[] {
  const clusters = letterClusters(text);
  return clusters.flatMap((cluster, index) => {
    const base = baseOf(cluster);
    if (base === "الله" || base === "ٱلله") return [index];
    if (
      base === "ل" &&
      cluster.includes("ّ") &&
      baseOf(clusters[index + 1] ?? "") === "ه"
    ) {
      return [index];
    }
    return [];
  });
}

function grid(
  title: string,
  cards: Card[],
  marks: (text: string) => number[],
): ExerciseInput {
  return {
    title,
    type: "READING_GRID",
    data: {
      startShuffled: false,
      colorVowels: false,
      cards: cards.map((card) => ({ ...card, marks: marks(card.text) })),
    },
  };
}

// ── Das Wort Allāh ───────────────────────────────────────────────────────

export const allahLesson: SeedLesson = {
  slug: "das-wort-allah",
  title: "Das Wort Allāh: dunkles und helles Lām",
  published: true,
  freePreview: false,
  content: `Im Wort **اللَّهُ** (*Allāh*) wird das doppelte Lām **dunkel** oder **hell** gesprochen – je nachdem, welcher Vokal **davor** steht.

## Die Regel

| davor steht … | das Lām klingt … | Beispiele |
|---|---|---|
| **a** (Fatha) oder **u** (Ḍamma) – oder es steht am Anfang | **dunkel und voll** (wie in „Wolle“, mit gehobener Zungenwurzel) | اللَّهُ أَكْبَرُ *Allāhu akbar*, عَبْدُ اللَّهِ *ʿabdu llāhi* |
| **i** (Kasra) | **hell** (wie das l in „Licht“) | بِسْمِ اللَّهِ *bismi llāhi*, لِلَّهِ *lillāhi* |

Das Alif am Anfang von اللَّهُ ist ein **verbindendes Alif** (Hamzat al-waṣl, vorige Lektion): Im Satz verschwindet es, und das Lām schließt direkt an das Wort davor an.

## So übst du

Lies die Tafeln laut und achte nur auf das **Lām**: In der ersten Tafel dunkel, in der zweiten hell. Im Fachbegriff heißt das *Tafchīm* (dunkel) und *Tarqīq* (hell) – mehr dazu im Tajwīd.`,
  quiz: {
    title: "Quiz: Das Wort Allāh",
    questions: [
      {
        id: "bismi",
        prompt: "Wie klingt das Lām in بِسْمِ اللَّهِ ?",
        options: [
          { id: "a", text: "hell – davor steht ein i" },
          { id: "b", text: "dunkel – davor steht ein a" },
          { id: "c", text: "es wird nicht gesprochen" },
        ],
        correctOptionId: "a",
        explanation: "بِسْمِ endet auf Kasra (مِ) → helles Lām.",
      },
      {
        id: "abdu",
        prompt: "Wie klingt das Lām in عَبْدُ اللَّهِ ?",
        options: [
          { id: "a", text: "hell" },
          { id: "b", text: "dunkel" },
        ],
        correctOptionId: "b",
        explanation: "عَبْدُ endet auf Ḍamma (دُ) → dunkles Lām.",
      },
      {
        id: "anfang",
        prompt: "Wie klingt das Lām am Anfang: اللَّهُ أَكْبَرُ ?",
        options: [
          { id: "a", text: "dunkel" },
          { id: "b", text: "hell" },
        ],
        correctOptionId: "a",
        explanation:
          "Am Anfang liest man ʾA-llāhu – davor steht ein a → dunkel.",
      },
      {
        id: "lillahi",
        prompt: "Und in الْحَمْدُ لِلَّهِ ?",
        options: [
          { id: "a", text: "dunkel" },
          { id: "b", text: "hell" },
        ],
        correctOptionId: "b",
        explanation: "Davor steht لِ mit Kasra → helles Lām.",
      },
    ],
  },
  exercises: [
    grid(
      "Lesetafel: dunkles Lām (nach a oder u)",
      [
        w("اللَّهُ", "Allāhu", "Allah"),
        w("اللَّهُ أَكْبَرُ", "Allāhu akbaru", "Allah ist größer"),
        w("عَبْدُ اللَّهِ", "ʿabdu llāhi", "Diener Allahs"),
        w("رَسُولُ اللَّهِ", "rasūlu llāhi", "der Gesandte Allahs"),
        w("نَصْرُ اللَّهِ", "naṣru llāhi", "die Hilfe Allahs"),
        w("قَالَ اللَّهُ", "qāla llāhu", "Allah sagte"),
        w("إِنَّ اللَّهَ", "inna llāha", "wahrlich, Allah"),
        w("وَاللَّهِ", "wa-llāhi", "bei Allah"),
        w("سُبْحَانَ اللَّهِ", "subḥāna llāhi", "gepriesen sei Allah"),
        w("إِنْ شَاءَ اللَّهُ", "in schāʾa llāhu", "so Allah will"),
        w("عِنْدَ اللَّهِ", "ʿinda llāhi", "bei Allah"),
      ],
      allahMarks,
    ),
    grid(
      "Lesetafel: helles Lām (nach i)",
      [
        w("بِسْمِ اللَّهِ", "bismi llāhi", "im Namen Allahs"),
        w("لِلَّهِ", "lillāhi", "für Allah"),
        w("بِاللَّهِ", "billāhi", "an Allah, mit Allah"),
        w("الْحَمْدُ لِلَّهِ", "al-ḥamdu lillāhi", "alles Lob gebührt Allah"),
        w(
          "أَعُوذُ بِاللَّهِ",
          "aʿūdhu billāhi",
          "ich suche Zuflucht bei Allah",
        ),
        w("رَسُولِ اللَّهِ", "rasūli llāhi", "des Gesandten Allahs"),
        w("عِبَادِ اللَّهِ", "ʿibādi llāhi", "der Diener Allahs"),
        w("دِينِ اللَّهِ", "dīni llāhi", "der Religion Allahs"),
        w("فِي سَبِيلِ اللَّهِ", "fī sabīli llāhi", "auf dem Weg Allahs"),
        w("رَحْمَةِ اللَّهِ", "raḥmati llāhi", "der Barmherzigkeit Allahs"),
      ],
      allahMarks,
    ),
  ],
};
