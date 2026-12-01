import { arabicLetters, isHeavyLetter } from "@/shared/arabic-letters";
import type { ExerciseInput } from "@/shared/schemas/exercises";

// Lesetafeln nach den Lese-Heften des Nutzers (Elif-Bā-Tradition), aber mit
// EIGENEN Wortlisten und in Medina-Schreibweise. Jede Tafel nutzt nur Zeichen,
// die bis zu ihrer Lektion eingeführt sind (geprüft in reading-practice.test.ts).
// Vor der Veröffentlichung von einem qualifizierten Lehrer prüfen lassen.

/**
 * Alle 28 Buchstaben (Heft S. 7–8), Lektion „Alphabet gemischt“: beginnt
 * gemischt, vorne nur der Buchstabe – Antippen dreht die Karte (Name + Ton).
 * Die sieben „stark betonten“ Buchstaben sind markiert – wie im Heft farbig.
 */
export const alphabetGrid: ExerciseInput = {
  title: "Alphabet gemischt",
  type: "READING_GRID",
  data: {
    startShuffled: true,
    flipCards: true,
    colorVowels: false,
    cards: arabicLetters.map((letter) => ({
      text: letter.char,
      transliteration: letter.name,
      meaning: isHeavyLetter(letter) ? "stark betont" : "",
      marks: isHeavyLetter(letter) ? [0] : [],
    })),
  },
};

const word = (text: string, transliteration: string, meaning: string) => ({
  text,
  transliteration,
  meaning,
});

/**
 * Wort-Tafeln für „Die kurzen Vokale (Harakat)“ (Heft S. 10–14): getrennt →
 * zusammen, dann Wörter mit Fatha, mit Kasra, mit Ḍamma – nur der Reihe nach.
 * Standen bis 28.11.2026 in der eigenen Lektion „Lesetraining: kurze Vokale“.
 */
export const shortVowelWordGrids: ExerciseInput[] = [
  {
    title: "Lesetafel: getrennt und zusammen",
    type: "READING_GRID",
    data: {
      startShuffled: false,
      // Wortlisten bauen aufeinander auf: kein „Gemischt“.
      fixedOrder: true,
      cards: [
        {
          text: "كَتَبَ",
          transliteration: "kataba",
          meaning: "er schrieb",
          parts: ["كَ", "تَ", "بَ"],
        },
        {
          text: "دَرَسَ",
          transliteration: "darasa",
          meaning: "er lernte",
          parts: ["دَ", "رَ", "سَ"],
        },
        {
          text: "نَزَلَ",
          transliteration: "nazala",
          meaning: "er kam herab",
          parts: ["نَ", "زَ", "لَ"],
        },
        {
          text: "رَجَعَ",
          transliteration: "radschaʿa",
          meaning: "er kehrte zurück",
          parts: ["رَ", "جَ", "عَ"],
        },
        // Seit 01.12.2026 nur vier Wörter (eine Reihe; vorher auch وَجَدَ, عَدَلَ).
      ],
    },
  },
  {
    title: "Lesetafel: Wörter mit Fatha",
    type: "READING_GRID",
    data: {
      startShuffled: false,
      // Wortlisten bauen aufeinander auf: kein „Gemischt“.
      fixedOrder: true,
      colorVowels: true,
      cards: [
        { text: "ذَهَبَ", transliteration: "dhahaba", meaning: "er ging" },
        { text: "جَلَسَ", transliteration: "dschalasa", meaning: "er saß" },
        {
          text: "فَتَحَ",
          transliteration: "fataḥa",
          meaning: "er öffnete",
        },
        {
          text: "خَرَجَ",
          transliteration: "charadscha",
          meaning: "er ging hinaus",
        },
        { text: "نَصَرَ", transliteration: "naṣara", meaning: "er half" },
        {
          text: "صَبَرَ",
          transliteration: "ṣabara",
          meaning: "er war geduldig",
        },
        {
          text: "خَلَقَ",
          transliteration: "chalaqa",
          meaning: "er erschuf",
        },
        {
          text: "وَعَدَ",
          transliteration: "waʿada",
          meaning: "er versprach",
        },
        {
          text: "رَزَقَ",
          transliteration: "razaqa",
          meaning: "er versorgte",
        },
        { text: "كَسَبَ", transliteration: "kasaba", meaning: "er erwarb" },
        {
          text: "سَجَدَ",
          transliteration: "sadschada",
          meaning: "er warf sich nieder",
        },
        {
          text: "شَكَرَ",
          transliteration: "schakara",
          meaning: "er dankte",
        },
        {
          text: "صَدَقَ",
          transliteration: "ṣadaqa",
          meaning: "er sprach die Wahrheit",
        },
        {
          text: "نَظَرَ",
          transliteration: "naẓara",
          meaning: "er schaute",
        },
        {
          text: "غَفَرَ",
          transliteration: "ghafara",
          meaning: "er vergab",
        },
        { text: "طَلَبَ", transliteration: "ṭalaba", meaning: "er suchte" },
      ],
    },
  },
  {
    title: "Lesetafel: Wörter mit Kasra",
    type: "READING_GRID",
    data: {
      startShuffled: false,
      // Wortlisten bauen aufeinander auf: kein „Gemischt“.
      fixedOrder: true,
      colorVowels: true,
      cards: [
        word("فَرِحَ", "fariḥa", "er freute sich"),
        word("سَمِعَ", "samiʿa", "er hörte"),
        word("عَلِمَ", "ʿalima", "er wusste"),
        word("شَرِبَ", "schariba", "er trank"),
        word("رَكِبَ", "rakiba", "er ritt"),
        word("لَعِبَ", "laʿiba", "er spielte"),
        word("عَمِلَ", "ʿamila", "er arbeitete"),
        word("رَحِمَ", "raḥima", "er erbarmte sich"),
        word("حَزِنَ", "ḥazina", "er war traurig"),
        word("غَضِبَ", "ghaḍiba", "er wurde zornig"),
        word("شَهِدَ", "schahida", "er bezeugte"),
        word("حَمِدَ", "ḥamida", "er lobte"),
        word("حَفِظَ", "ḥafiẓa", "er bewahrte"),
        word("ضَحِكَ", "ḍaḥika", "er lachte"),
        word("فَهِمَ", "fahima", "er verstand"),
        word("خَسِرَ", "chasira", "er verlor"),
        // Seit 01.12.2026 16 Wörter (volle Reihen; vorher auch قَبِلَ, نَدِمَ).
      ],
    },
  },
  {
    title: "Lesetafel: Wörter mit Ḍamma",
    type: "READING_GRID",
    data: {
      startShuffled: false,
      // Wortlisten bauen aufeinander auf: kein „Gemischt“.
      fixedOrder: true,
      colorVowels: true,
      cards: [
        word("كُتِبَ", "kutiba", "es wurde geschrieben"),
        word("خُلِقَ", "chuliqa", "er wurde erschaffen"),
        word("فُتِحَ", "futiḥa", "es wurde geöffnet"),
        word("ذُكِرَ", "dhukira", "es wurde erwähnt"),
        word("جُعِلَ", "dschuʿila", "es wurde gemacht"),
        word("نُصِرَ", "nuṣira", "ihm wurde geholfen"),
        word("بُعِثَ", "buʿitha", "er wurde gesandt"),
        word("عُلِمَ", "ʿulima", "es wurde bekannt"),
        word("حَسُنَ", "ḥasuna", "er war gut"),
        word("كَبُرَ", "kabura", "er wurde groß"),
        word("كَرُمَ", "karuma", "er war edel"),
        word("صَغُرَ", "ṣaghura", "er war klein"),
        word("قَرُبَ", "qaruba", "er war nah"),
        word("بَعُدَ", "baʿuda", "er war fern"),
        word("ثَقُلَ", "thaqula", "es war schwer"),
        word("شَرُفَ", "scharufa", "er war vornehm"),
      ],
    },
  },
];
