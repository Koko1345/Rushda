import type { SeedLesson } from "@/server/seed/data";
import { letterClusters, stripHarakat, vowelOf } from "@/shared/harakat";
import type { ExerciseInput } from "@/shared/schemas/exercises";

// Lesetafeln für Level 2 „Lesen mit allen Zeichen“ (Heft S. 16–24 und 28):
// Tanwīn, lange Vokale, Sukūn, Schadda, Madd. Eigene Wortlisten in
// Medina-Schreibweise; jede Tafel nur mit Zeichen, die bis zu ihrer Lektion
// eingeführt sind (reading-practice.test.ts). Was das Heft farbig druckt,
// markieren wir – die Nummern rechnen die Hilfen unten aus.
// Vor der Veröffentlichung von einem qualifizierten Lehrer prüfen lassen.

type Card = { text: string; transliteration: string; meaning: string };

/** Nummern der Buchstaben-Blöcke, für die `test` zutrifft. */
function marksWhere(
  text: string,
  test: (cluster: string, previous: string | undefined) => boolean,
): number[] {
  const clusters = letterClusters(text);
  return clusters.flatMap((cluster, index) =>
    test(cluster, clusters[index - 1]) ? [index] : [],
  );
}

const longVowelOf: Record<string, "a" | "i" | "u"> = {
  ا: "a",
  ى: "a",
  ي: "i",
  و: "u",
};

/**
 * Langvokal-Buchstaben: ا/ى nach a, ي nach i, و nach u – selbst ohne Vokal.
 * Lām-Alif („لَا“) ist ein Block: markiert, wenn sein Lām ein a trägt.
 */
export function longVowelMarks(text: string): number[] {
  return marksWhere(text, (cluster, previous) => {
    const base = stripHarakat(cluster);
    if (base === "لا") return vowelOf(cluster) === "a";
    const vowel = longVowelOf[base];
    return (
      vowel !== undefined &&
      cluster === base &&
      previous !== undefined &&
      vowelOf(previous) === vowel
    );
  });
}

/** Buchstaben, die eines der Zeichen tragen (Sukūn, Schadda, Madda). */
export function marksWithSign(text: string, signs: string): number[] {
  return marksWhere(text, (cluster) =>
    [...signs].some((sign) => cluster.includes(sign)),
  );
}

const madda = "ٓ";

function grid(
  title: string,
  cards: Card[],
  options: { marks?: (text: string) => number[]; colorVowels?: boolean } = {},
): ExerciseInput {
  return {
    title,
    type: "READING_GRID",
    data: {
      startShuffled: false,
      colorVowels: options.colorVowels ?? false,
      cards: cards.map((card) => ({
        ...card,
        marks: options.marks?.(card.text) ?? [],
      })),
    },
  };
}

const w = (text: string, transliteration: string, meaning: string): Card => ({
  text,
  transliteration,
  meaning,
});

// ── Tanwīn (Heft S. 22–24) ───────────────────────────────────────────────

const tanwinAn = grid(
  "Lesetafel: Tanwīn „an“",
  [
    w("وَلَدًا", "waladan", "ein Kind"),
    w("أَحَدًا", "aḥadan", "einen"),
    w("أَبَدًا", "abadan", "niemals"),
    w("عَدَدًا", "ʿadadan", "eine Anzahl"),
    w("حَسَنًا", "ḥasanan", "gut"),
    w("عَجَبًا", "ʿadschaban", "wunderbar"),
    w("عَمَلًا", "ʿamalan", "eine Tat"),
    w("رَجُلًا", "radschulan", "einen Mann"),
    w("سَبَبًا", "sababan", "einen Grund"),
    w("غَدًا", "ghadan", "morgen"),
    w("صَبْرًا", "ṣabran", "Geduld"),
    w("رِزْقًا", "rizqan", "Versorgung"),
    w("عَهْدًا", "ʿahdan", "ein Versprechen"),
    w("شَجَرَةً", "schadscharatan", "einen Baum"),
    w("رَحْمَةً", "raḥmatan", "Barmherzigkeit"),
    w("هُدًى", "hudan", "Rechtleitung"),
  ],
  { colorVowels: true },
);

const tanwinIn = grid(
  "Lesetafel: Tanwīn „in“",
  [
    w("وَلَدٍ", "waladin", "eines Kindes"),
    w("رَجُلٍ", "radschulin", "eines Mannes"),
    w("بَلَدٍ", "baladin", "eines Landes"),
    w("عَمَلٍ", "ʿamalin", "einer Tat"),
    w("قَمَرٍ", "qamarin", "eines Mondes"),
    w("جَبَلٍ", "dschabalin", "eines Berges"),
    w("حَجَرٍ", "ḥadscharin", "eines Steins"),
    w("أَجْرٍ", "adschrin", "eines Lohnes"),
    w("بَحْرٍ", "baḥrin", "eines Meeres"),
    w("قَلْبٍ", "qalbin", "eines Herzens"),
    w("مَلِكٍ", "malikin", "eines Königs"),
    w("عِلْمٍ", "ʿilmin", "des Wissens"),
    w("رَحْمَةٍ", "raḥmatin", "der Barmherzigkeit"),
    w("نِعْمَةٍ", "niʿmatin", "einer Gnade"),
  ],
  { colorVowels: true },
);

const tanwinUn = grid(
  "Lesetafel: Tanwīn „un“",
  [
    w("وَلَدٌ", "waladun", "ein Kind"),
    w("رَجُلٌ", "radschulun", "ein Mann"),
    w("قَمَرٌ", "qamarun", "ein Mond"),
    w("قَلَمٌ", "qalamun", "ein Stift"),
    w("جَبَلٌ", "dschabalun", "ein Berg"),
    w("مَلِكٌ", "malikun", "ein König"),
    w("بَحْرٌ", "baḥrun", "ein Meer"),
    w("نَجْمٌ", "nadschmun", "ein Stern"),
    w("بَدْرٌ", "badrun", "ein Vollmond"),
    w("عِلْمٌ", "ʿilmun", "Wissen"),
    w("قَلْبٌ", "qalbun", "ein Herz"),
    w("حَقٌّ", "ḥaqqun", "Wahrheit"),
    w("شَجَرَةٌ", "schadscharatun", "ein Baum"),
    w("أُمَّةٌ", "ummatun", "eine Gemeinschaft"),
  ],
  { colorVowels: true },
);

// ── Lange Vokale (Heft S. 16–18): der Langvokal-Buchstabe ist markiert ──

const longA = grid(
  "Lesetafel: langes ā",
  [
    w("قَالَ", "qāla", "er sagte"),
    w("كَانَ", "kāna", "er war"),
    w("نَامَ", "nāma", "er schlief"),
    w("صَامَ", "ṣāma", "er fastete"),
    w("بَابٌ", "bābun", "eine Tür"),
    w("نَارٌ", "nārun", "Feuer"),
    w("مَالٌ", "mālun", "Besitz"),
    w("عَالِمٌ", "ʿālimun", "ein Gelehrter"),
    w("كِتَابٌ", "kitābun", "ein Buch"),
    w("طَعَامٌ", "ṭaʿāmun", "Essen"),
    w("صِرَاطٌ", "ṣirāṭun", "ein Weg"),
    w("سَلَامٌ", "salāmun", "Frieden"),
  ],
  { marks: longVowelMarks },
);

const longI = grid(
  "Lesetafel: langes ī",
  [
    w("دِينٌ", "dīnun", "Religion"),
    w("فِيلٌ", "fīlun", "ein Elefant"),
    w("قِيلَ", "qīla", "es wurde gesagt"),
    w("كَبِيرٌ", "kabīrun", "groß"),
    w("كَثِيرٌ", "kathīrun", "viel"),
    w("قَلِيلٌ", "qalīlun", "wenig"),
    w("جَمِيلٌ", "dschamīlun", "schön"),
    w("رَحِيمٌ", "raḥīmun", "barmherzig"),
    w("عَلِيمٌ", "ʿalīmun", "allwissend"),
    w("كَرِيمٌ", "karīmun", "großzügig"),
    w("بَصِيرٌ", "baṣīrun", "sehend"),
    w("سَبِيلٌ", "sabīlun", "ein Weg"),
    w("مَرِيضٌ", "marīḍun", "krank"),
    w("بَعِيدٌ", "baʿīdun", "fern"),
  ],
  { marks: longVowelMarks },
);

const longU = grid(
  "Lesetafel: langes ū",
  [
    w("نُورٌ", "nūrun", "Licht"),
    w("سُورَةٌ", "sūratun", "eine Sure"),
    w("رَسُولٌ", "rasūlun", "ein Gesandter"),
    w("قُلُوبٌ", "qulūbun", "Herzen"),
    w("دُرُوسٌ", "durūsun", "Lektionen"),
    w("عُلُومٌ", "ʿulūmun", "Wissenschaften"),
    w("غَفُورٌ", "ghafūrun", "vergebend"),
    w("شَكُورٌ", "schakūrun", "dankbar"),
    w("صَبُورٌ", "ṣabūrun", "geduldig"),
    w("يَقُولُ", "yaqūlu", "er sagt"),
    w("يَكُونُ", "yakūnu", "er ist"),
    w("يَعُودُ", "yaʿūdu", "er kehrt zurück"),
    w("مَكْتُوبٌ", "maktūbun", "geschrieben"),
  ],
  { marks: longVowelMarks },
);

const maddGrid = grid(
  "Lesetafel: Madda",
  [
    w("آمَنَ", "āmana", "er glaubte"),
    w("آدَمُ", "ādamu", "Adam"),
    w("آيَةٌ", "āyatun", "ein Zeichen, ein Vers"),
    w("آخِرٌ", "āchirun", "letzter"),
    w("قُرْآنٌ", "qurʾānun", "der Qurʾān"),
    w("مَآبٌ", "maʾābun", "Rückkehr"),
    w("جَآءَ", "dschāʾa", "er kam"),
    w("شَآءَ", "schāʾa", "er wollte"),
    w("يَشَآءُ", "yaschāʾu", "er will"),
    w("سُوٓءٌ", "sūʾun", "Übel"),
    w("جِيٓءَ", "dschīʾa", "es wurde gebracht"),
  ],
  { marks: (text) => marksWithSign(text, `${madda}آ`) },
);

/** Zusätzliche Tafeln je Lektion (Slug) von Level 2. */
export const signsPractice: Record<string, ExerciseInput[]> = {
  tanwin: [tanwinAn, tanwinIn, tanwinUn],
  "lange-vokale": [longA, longI, longU],
  "madd-zeichen": [maddGrid],
};

/** Hängt die Tafeln an die Übungen der passenden Lektionen. */
export function withSignsPractice(lessons: SeedLesson[]): SeedLesson[] {
  return lessons.map((lesson) => {
    const extra = signsPractice[lesson.slug];
    return extra
      ? { ...lesson, exercises: [...(lesson.exercises ?? []), ...extra] }
      : lesson;
  });
}
