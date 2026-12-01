import type { SeedLesson } from "@/server/seed/data";
import { allahLesson } from "./reading-rules";
import { withSignsPractice } from "./signs-practice";

// Kurs 2 „Lesen mit allen Zeichen“: Tanwīn, lange Vokale, Madd, der Artikel,
// Hamzat al-waṣl, das Wort Allāh, kleines Alif und stumme Buchstaben.
// (Seit 28.11.2026 ohne Geschlossene Silben, Shadda-Vertiefung, Doppellaute,
// Hā als Pronomen und Tāʾ marbūṭa/Alif maqṣūra.)
// Umschrift wie in Kurs 1. Vor der Veröffentlichung fachlich prüfen lassen.

// Lesetafeln aus den Lese-Heften hängt `withSignsPractice` an (signs-practice.ts).
export const signsLessons: SeedLesson[] = withSignsPractice([
  {
    slug: "tanwin",
    title: "Tanwīn: -un, -in, -an",
    published: true,
    freePreview: true,
    content: `Am Ende vieler Wörter steht ein **doppeltes** Vokalzeichen. Es heißt **Tanwīn** („Nunation“): Man spricht den Vokal und hängt ein **n** an.

| Zeichen | Name | Laut | Beispiel |
|---|---|---|---|
| ـٌ | Ḍammatān | -un | قَلَمٌ *qalamun* „ein Stift“ |
| ـٍ | Kasratān | -in | قَلَمٍ *qalamin* |
| ـً | Fatḥatān | -an | قَلَمًا *qalaman* |

## Das Alif nach Fatḥatān

Beim Fatḥatān steht meist ein **Alif** dahinter: قَلَمًا. Dieses Alif wird **nicht** gelesen – es trägt nur das Zeichen. Ausnahme: Nach ة (Tāʾ marbūṭa) und nach ء kommt kein Alif: مَدْرَسَةً *madrasatan*.

## Tanwīn bedeutet „ein“

Ein Wort mit Tanwīn ist **unbestimmt**: وَلَدٌ *waladun* „ein Junge“. Mit dem Artikel ال („der/die/das“, kommt später) fällt der Tanwīn weg.

## Beim Anhalten

Hört man am Ende eines Satzes auf, fällt der Tanwīn weg: -un und -in werden stumm, -an wird zu einem langen ā:

- قَلَمٌ → *qalam*
- قَلَمًا → *qalamā*`,
    quiz: {
      title: "Quiz: Tanwīn",
      questions: [
        {
          id: "un",
          prompt: "Wie liest du ـٌ am Wortende?",
          options: [
            { id: "a", text: "-un" },
            { id: "b", text: "-an" },
            { id: "c", text: "-in" },
          ],
          correctOptionId: "a",
          explanation: "Zwei Ḍammas = Ḍammatān = -un.",
        },
        {
          id: "alif",
          prompt: "Was ist mit dem Alif in قَلَمًا ?",
          options: [
            {
              id: "a",
              text: "Es wird nicht gelesen – es trägt nur das Zeichen.",
            },
            { id: "b", text: "Es wird als langes ā gelesen." },
            { id: "c", text: "Es wird als Hamza gelesen." },
          ],
          correctOptionId: "a",
          explanation: "",
        },
        {
          id: "lesen",
          prompt: "Wie liest du وَلَدٍ ?",
          options: [
            { id: "a", text: "waladun" },
            { id: "b", text: "waladin" },
            { id: "c", text: "waladan" },
          ],
          correctOptionId: "b",
          explanation: "",
        },
      ],
    },
    exercises: [
      {
        title: "Tanwīn lesen",
        type: "HARAKAT_READING",
        data: {
          items: [
            { text: "بٌ", transliteration: "bun" },
            { text: "بٍ", transliteration: "bin" },
            { text: "بًا", transliteration: "ban" },
            { text: "دٌ", transliteration: "dun" },
            { text: "دٍ", transliteration: "din" },
            { text: "دًا", transliteration: "dan" },
            { text: "مٌ", transliteration: "mun" },
            { text: "مٍ", transliteration: "min" },
            { text: "مًا", transliteration: "man" },
            { text: "لٌ", transliteration: "lun" },
            { text: "لٍ", transliteration: "lin" },
            { text: "لًا", transliteration: "lan" },
          ],
        },
      },
      {
        title: "Wörter mit Tanwīn",
        type: "SYLLABLE_READING",
        data: {
          words: [
            {
              syllables: ["قَ", "لَ", "مٌ"],
              transliteration: "qalamun",
              meaning: "ein Stift",
            },
            {
              syllables: ["وَ", "لَ", "دٌ"],
              transliteration: "waladun",
              meaning: "ein Junge",
            },
            {
              syllables: ["رَ", "جُ", "لٌ"],
              transliteration: "radschulun",
              meaning: "ein Mann",
            },
            {
              syllables: ["أَ", "حَ", "دٌ"],
              transliteration: "aḥadun",
              meaning: "einer",
            },
            {
              syllables: ["جَ", "بَ", "لًا"],
              transliteration: "dschabalan",
              meaning: "einen Berg",
            },
            {
              syllables: ["مَ", "لِ", "كٍ"],
              transliteration: "malikin",
              meaning: "eines Königs",
            },
          ],
        },
      },
    ],
  },
  {
    slug: "lange-vokale",
    title: "Lange Vokale: ā, ī, ū",
    published: true,
    freePreview: false,
    content: `Die drei kurzen Vokale gibt es auch **lang**. Dafür folgt dem Vokalzeichen ein passender „Dehnungsbuchstabe“ (**Madd-Buchstabe**):

| kurz | lang | so geschrieben | Beispiel |
|---|---|---|---|
| بَ *ba* | بَا *bā* | Fatḥa + **Alif** | بَابٌ *bābun* „Tür“ |
| بِ *bi* | بِي *bī* | Kasra + **Yāʾ** | دِينٌ *dīnun* „Religion“ |
| بُ *bu* | بُو *bū* | Ḍamma + **Wāw** | نُورٌ *nūrun* „Licht“ |

Der Madd-Buchstabe selbst hat **kein** eigenes Vokalzeichen (manchmal steht ein Sukūn darauf). Er verlängert nur den Vokal davor.

## Wie lang ist „lang“?

Ein langer Vokal dauert etwa **doppelt so lang** wie ein kurzer – im Tajwīd sagt man: zwei Zählzeiten. Der Unterschied ändert die Bedeutung:

- قَالَ *qāla* „er sagte“ – قَلَّ *qalla* „es wurde wenig“
- كَتَبَ *kataba* „er schrieb“ – كَاتَبَ *kātaba* „er schrieb jemandem“

## Achtung

Wāw und Yāʾ **mit** eigenem Vokal sind wieder Konsonanten: وَ *wa*, يَ *ya*.`,
    quiz: {
      title: "Quiz: Lange Vokale",
      questions: [
        {
          id: "bi",
          prompt: "Wie liest du بِي ?",
          options: [
            { id: "a", text: "bi" },
            { id: "b", text: "bī" },
            { id: "c", text: "bai" },
          ],
          correctOptionId: "b",
          explanation: "Kasra + Yāʾ = langes ī.",
        },
        {
          id: "nur",
          prompt: "Welches Wort enthält ein langes ū?",
          options: [
            { id: "a", text: "نُورٌ" },
            { id: "b", text: "نَارٌ" },
            { id: "c", text: "دِينٌ" },
          ],
          correctOptionId: "a",
          explanation: "",
        },
        {
          id: "qala",
          prompt: "Wie liest du قَالَ ?",
          options: [
            { id: "a", text: "qala" },
            { id: "b", text: "qāla" },
            { id: "c", text: "qalla" },
          ],
          correctOptionId: "b",
          explanation: "",
        },
      ],
    },
    exercises: [
      {
        title: "Kurz oder lang?",
        type: "HARAKAT_READING",
        data: {
          items: [
            { text: "بَ", transliteration: "ba" },
            { text: "بَا", transliteration: "bā" },
            { text: "بِ", transliteration: "bi" },
            { text: "بِي", transliteration: "bī" },
            { text: "بُ", transliteration: "bu" },
            { text: "بُو", transliteration: "bū" },
          ],
        },
      },
      {
        title: "Lange Vokale lesen",
        type: "HARAKAT_READING",
        data: {
          items: [
            { text: "تَا", transliteration: "tā" },
            { text: "تِي", transliteration: "tī" },
            { text: "تُو", transliteration: "tū" },
            { text: "سَا", transliteration: "sā" },
            { text: "سِي", transliteration: "sī" },
            { text: "سُو", transliteration: "sū" },
            { text: "قَا", transliteration: "qā" },
            { text: "قِي", transliteration: "qī" },
            { text: "قُو", transliteration: "qū" },
            { text: "نَا", transliteration: "nā" },
            { text: "نِي", transliteration: "nī" },
            { text: "نُو", transliteration: "nū" },
          ],
        },
      },
      {
        title: "Wörter mit langen Vokalen",
        type: "SYLLABLE_READING",
        data: {
          words: [
            {
              syllables: ["قَا", "لَ"],
              transliteration: "qāla",
              meaning: "er sagte",
            },
            {
              syllables: ["كِ", "تَا", "بٌ"],
              transliteration: "kitābun",
              meaning: "ein Buch",
            },
            {
              syllables: ["بَا", "بٌ"],
              transliteration: "bābun",
              meaning: "eine Tür",
            },
            {
              syllables: ["نُو", "رٌ"],
              transliteration: "nūrun",
              meaning: "Licht",
            },
            {
              syllables: ["دِي", "نٌ"],
              transliteration: "dīnun",
              meaning: "Religion",
            },
            {
              syllables: ["يَ", "قُو", "لُ"],
              transliteration: "yaqūlu",
              meaning: "er sagt",
            },
            {
              syllables: ["رَ", "سُو", "لٌ"],
              transliteration: "rasūlun",
              meaning: "ein Gesandter",
            },
            {
              syllables: ["سَ", "مِي", "عٌ"],
              transliteration: "samīʿun",
              meaning: "allhörend",
            },
          ],
        },
      },
    ],
  },
  {
    slug: "madd-zeichen",
    title: "Das Madd-Zeichen und gedehnte Silben",
    published: true,
    freePreview: false,
    content: `## Alif mit Madda: آ

Treffen eine Hamza und ein langes ā zusammen (أَا), schreibt man **ein** Alif mit einer Welle darüber: **آ** – gesprochen *ʾā*:

- آمَنَ *āmana* „er glaubte“
- قُرْآنٌ *qurʾānun* „Qur'an“
- آيَةٌ *āyatun* „ein Zeichen, ein Vers“

## Die Madda über Madd-Buchstaben: ـٓ

Im Qur'an steht die Welle auch **über** einem langen Vokal. Sie zeigt: Hier wird **länger** gedehnt als die normalen zwei Zählzeiten – meist vier bis fünf, vor einer Shadda oder einem Sukūn sechs:

- جَآءَ *dschāʾa* „er kam“ – langes ā vor Hamza
- ٱلضَّآلِّينَ *aḍ-ḍāllīn* – langes ā vor Shadda (Ende der Fātiḥa)

Die genauen Regeln lernst du im Tajwīd. Fürs Lesen genügt: **Welle = deutlich länger dehnen.**`,
    quiz: {
      title: "Quiz: Madd",
      questions: [
        {
          id: "alif-madda",
          prompt: "Wie wird آ gesprochen?",
          options: [
            { id: "a", text: "ʾā (Hamza + langes a)" },
            { id: "b", text: "kurzes a" },
            { id: "c", text: "ai" },
          ],
          correctOptionId: "a",
          explanation: "",
        },
        {
          id: "welle",
          prompt:
            "Was bedeutet die Welle ـٓ über einem langen Vokal im Qur'an?",
          options: [
            { id: "a", text: "Länger dehnen als normal" },
            { id: "b", text: "Den Vokal weglassen" },
            { id: "c", text: "Den Buchstaben verdoppeln" },
          ],
          correctOptionId: "a",
          explanation: "",
        },
        {
          id: "quran",
          prompt: "Wie liest du قُرْآنٌ ?",
          options: [
            { id: "a", text: "qurʾānun" },
            { id: "b", text: "qurānun" },
            { id: "c", text: "qarʾanun" },
          ],
          correctOptionId: "a",
          explanation: "",
        },
      ],
    },
    exercises: [
      {
        title: "Hamza und langes Alif",
        type: "HARAKAT_READING",
        data: {
          items: [
            { text: "آ", transliteration: "ʾā" },
            { text: "أَ", transliteration: "ʾa" },
            { text: "إِي", transliteration: "ʾī" },
            { text: "أُو", transliteration: "ʾū" },
          ],
        },
      },
      {
        title: "Wörter mit Madd",
        type: "SYLLABLE_READING",
        data: {
          words: [
            {
              syllables: ["آ", "مَ", "نَ"],
              transliteration: "āmana",
              meaning: "er glaubte",
            },
            {
              syllables: ["قُرْ", "آ", "نٌ"],
              transliteration: "qurʾānun",
              meaning: "Qur'an",
            },
            {
              syllables: ["آ", "يَ", "ةٌ"],
              transliteration: "āyatun",
              meaning: "ein Zeichen, ein Vers",
            },
            {
              syllables: ["جَآ", "ءَ"],
              transliteration: "dschāʾa",
              meaning: "er kam",
            },
            {
              syllables: ["سَمَآ", "ءٌ"],
              transliteration: "samāʾun",
              meaning: "ein Himmel",
            },
          ],
        },
      },
    ],
  },
  {
    slug: "sonnen-und-mondbuchstaben",
    title: "Der Artikel: Sonnen- und Mondbuchstaben",
    published: true,
    freePreview: false,
    content: `Der bestimmte Artikel („der, die, das“) heißt im Arabischen **ال** (*al-*). Er wird vorne an das Wort geschrieben. Wie man ihn spricht, hängt vom **folgenden** Buchstaben ab.

## Mondbuchstaben – das Lām wird gesprochen

Vor 14 Buchstaben spricht man *al-* ganz normal; das Lām trägt ein Sukūn:

**ا ب ج ح خ ع غ ف ق ك م و ه ي**

- الْقَمَرُ *al-qamaru* „der Mond“ (daher der Name)
- الْكِتَابُ *al-kitābu* „das Buch“

## Sonnenbuchstaben – das Lām verschwindet

Vor den anderen 14 Buchstaben wird das Lām **nicht** gesprochen. Stattdessen wird der folgende Buchstabe verdoppelt (er trägt eine Shadda):

**ت ث د ذ ر ز س ش ص ض ط ظ ل ن**

- الشَّمْسُ *asch-schamsu* „die Sonne“ (daher der Name)
- النُّورُ *an-nūru* „das Licht“
- السَّلَامُ *as-salāmu* „der Frieden“

**Merke:** Steht nach dem Lām eine **Shadda**, ist es ein Sonnenbuchstabe – das Lām bleibt stumm.`,
    quiz: {
      title: "Quiz: Sonnen- und Mondbuchstaben",
      questions: [
        {
          id: "sonne",
          prompt: "Welches Wort beginnt mit einem Sonnenbuchstaben?",
          options: [
            { id: "a", text: "الشَّمْسُ" },
            { id: "b", text: "الْقَمَرُ" },
            { id: "c", text: "الْكِتَابُ" },
          ],
          correctOptionId: "a",
          explanation:
            "ش ist ein Sonnenbuchstabe – das Lām wird nicht gesprochen.",
        },
        {
          id: "nur",
          prompt: "Wie liest du النُّورُ ?",
          options: [
            { id: "a", text: "al-nūru" },
            { id: "b", text: "an-nūru" },
            { id: "c", text: "a-nuru" },
          ],
          correctOptionId: "b",
          explanation: "",
        },
        {
          id: "zeichen",
          prompt: "Woran erkennst du im Text einen Sonnenbuchstaben nach ال?",
          options: [
            { id: "a", text: "an der Shadda auf dem Buchstaben nach dem Lām" },
            { id: "b", text: "am Sukūn auf dem Lām" },
            { id: "c", text: "am Tanwīn" },
          ],
          correctOptionId: "a",
          explanation: "",
        },
      ],
    },
    exercises: [
      {
        title: "Mondbuchstaben: das Lām wird gesprochen",
        type: "SYLLABLE_READING",
        data: {
          words: [
            {
              syllables: ["الْ", "قَ", "مَ", "رُ"],
              transliteration: "al-qamaru",
              meaning: "der Mond",
            },
            {
              syllables: ["الْ", "كِ", "تَا", "بُ"],
              transliteration: "al-kitābu",
              meaning: "das Buch",
            },
            {
              syllables: ["الْ", "بَيْ", "تُ"],
              transliteration: "al-baitu",
              meaning: "das Haus",
            },
            {
              syllables: ["الْ", "حَمْ", "دُ"],
              transliteration: "al-ḥamdu",
              meaning: "das Lob",
            },
          ],
        },
      },
      {
        title: "Sonnenbuchstaben: das Lām ist stumm",
        type: "SYLLABLE_READING",
        data: {
          words: [
            {
              syllables: ["الشَّمْ", "سُ"],
              transliteration: "asch-schamsu",
              meaning: "die Sonne",
            },
            {
              syllables: ["النُّو", "رُ"],
              transliteration: "an-nūru",
              meaning: "das Licht",
            },
            {
              syllables: ["السَّ", "لَا", "مُ"],
              transliteration: "as-salāmu",
              meaning: "der Frieden",
            },
            {
              syllables: ["الدِّي", "نُ"],
              transliteration: "ad-dīnu",
              meaning: "die Religion",
            },
          ],
        },
      },
      {
        title: "Ein kleiner Satz",
        type: "TEXT_READING",
        data: {
          quran: false,
          reference: "",
          lines: [
            {
              words: [
                {
                  text: "الشَّمْسُ",
                  transliteration: "asch-schamsu",
                  meaning: "die Sonne",
                },
                {
                  text: "وَالْقَمَرُ",
                  transliteration: "wa-l-qamaru",
                  meaning: "und der Mond",
                },
              ],
              translation: "Die Sonne und der Mond",
              verse: null,
            },
          ],
        },
      },
    ],
  },
  {
    slug: "hamzat-al-wasl",
    title: "Hamzat al-waṣl: das verbindende Alif",
    published: true,
    freePreview: false,
    content: `Manche Wörter beginnen mit einem Alif, das nur **am Satzanfang** gesprochen wird. Im Lesefluss **verschwindet** es, und die Wörter werden **verbunden**. Es heißt **Hamzat al-waṣl** („Hamza der Verbindung“).

## So erkennst du es

- In normalen Texten steht ein **Alif ohne Hamza**: ا (z. B. im Artikel ال).
- Im Mushaf steht ein kleines Zeichen darüber: **ٱ** (Alif waṣla).

## Am Anfang – und mitten im Satz

| allein | im Satz | Lesung |
|---|---|---|
| الْبَيْتُ *al-baitu* | فِي الْبَيْتِ | *fi l-baiti* „im Haus“ |
| اللَّهُ *Allāhu* | بِسْمِ اللَّهِ | *bismi llāhi* „im Namen Allahs“ |

Achte auf zwei Dinge:

1. Ein **langer Vokal** vor dem verbindenden Alif wird **kurz**: فِي + الْ → *fi l-*.
2. Endet das Wort davor mit **Sukūn**, bekommt es einen **Hilfsvokal**: مِنْ + الْ → مِنَ الْ *mina l-*.

Das Alif selbst liest du im Satz **nie**.`,
    quiz: {
      title: "Quiz: Hamzat al-waṣl",
      questions: [
        {
          id: "basmala",
          prompt: "Wie liest du بِسْمِ اللَّهِ ?",
          options: [
            { id: "a", text: "bismi llāhi" },
            { id: "b", text: "bismi allāhi" },
            { id: "c", text: "bism allāh" },
          ],
          correctOptionId: "a",
          explanation: "Das Alif von اللَّهِ wird im Satz nicht gesprochen.",
        },
        {
          id: "wann",
          prompt: "Wann wird das verbindende Alif gesprochen?",
          options: [
            { id: "a", text: "nur am Satzanfang" },
            { id: "b", text: "immer" },
            { id: "c", text: "nie" },
          ],
          correctOptionId: "a",
          explanation: "",
        },
        {
          id: "fi",
          prompt: "Wie liest du فِي الْبَيْتِ ?",
          options: [
            { id: "a", text: "fī al-baiti" },
            { id: "b", text: "fi l-baiti" },
            { id: "c", text: "fil baitu" },
          ],
          correctOptionId: "b",
          explanation: "Der lange Vokal wird vor dem verbindenden Alif kurz.",
        },
      ],
    },
    exercises: [
      {
        title: "Verbunden lesen",
        type: "TEXT_READING",
        data: {
          quran: false,
          reference: "",
          lines: [
            {
              words: [
                {
                  text: "بِسْمِ",
                  transliteration: "bismi",
                  meaning: "im Namen",
                },
                {
                  text: "اللَّهِ",
                  transliteration: "llāhi",
                  meaning: "Allahs",
                },
              ],
              translation: "Im Namen Allahs",
              verse: null,
            },
            {
              words: [
                { text: "فِي", transliteration: "fi", meaning: "in" },
                {
                  text: "الْبَيْتِ",
                  transliteration: "l-baiti",
                  meaning: "dem Haus",
                },
              ],
              translation: "im Haus",
              verse: null,
            },
            {
              words: [
                { text: "مِنَ", transliteration: "mina", meaning: "aus" },
                {
                  text: "الْمَسْجِدِ",
                  transliteration: "l-masdschidi",
                  meaning: "der Moschee",
                },
              ],
              translation: "aus der Moschee",
              verse: null,
            },
            {
              words: [
                {
                  text: "الْحَمْدُ",
                  transliteration: "al-ḥamdu",
                  meaning: "das Lob",
                },
                {
                  text: "لِلَّهِ",
                  transliteration: "lillāhi",
                  meaning: "gebührt Allah",
                },
              ],
              translation: "Alles Lob gebührt Allah",
              verse: null,
            },
          ],
        },
      },
    ],
  },
  allahLesson,
  {
    slug: "kleines-alif-und-stumme-buchstaben",
    title: "Das kleine Alif und stumme Buchstaben",
    published: true,
    freePreview: false,
    content: `## Das kleine (hochgestellte) Alif ـٰ

In einigen häufigen Wörtern wird das lange ā nicht mit einem vollen Alif geschrieben, sondern mit einem **kleinen senkrechten Strich** über dem Buchstaben. Lies es wie ein langes **ā**:

- هَٰذَا *hādhā* „dies“
- ذَٰلِكَ *dhālika* „jenes“
- لَٰكِنْ *lākin* „aber“
- الرَّحْمَٰنُ *ar-Raḥmānu* „der Allerbarmer“

Im Qur'an kommt das kleine Alif sehr oft vor.

## Stumme Buchstaben

Manche Buchstaben stehen da, werden aber **nicht** gesprochen:

- Das **Alif nach dem Wāw** der Mehrzahl: قَالُوا *qālū* „sie sagten“, كَتَبُوا *katabū* „sie schrieben“.
- Das **Wāw** in أُولَٰئِكَ *ulāʾika* „jene“.
- Das **Alif** nach Fatḥatān (kennst du schon): كِتَابًا *kitāban*.

Im Mushaf tragen stumme Buchstaben **kein** Zeichen. Ein Buchstabe ganz ohne Zeichen zwischen anderen ist also ein Hinweis: nicht sprechen.`,
    quiz: {
      title: "Quiz: Kleines Alif und stumme Buchstaben",
      questions: [
        {
          id: "hadha",
          prompt: "Wie liest du هَٰذَا ?",
          options: [
            { id: "a", text: "hādhā" },
            { id: "b", text: "hadha" },
            { id: "c", text: "hādha" },
          ],
          correctOptionId: "a",
          explanation: "Das kleine Alif über dem ه ist ein langes ā.",
        },
        {
          id: "qalu",
          prompt: "Was ist mit dem Alif am Ende von قَالُوا ?",
          options: [
            { id: "a", text: "Es ist stumm." },
            { id: "b", text: "Es wird als ā gelesen." },
            { id: "c", text: "Es wird als Hamza gelesen." },
          ],
          correctOptionId: "a",
          explanation: "",
        },
        {
          id: "rahman",
          prompt: "Wie liest du الرَّحْمَٰنُ ?",
          options: [
            { id: "a", text: "ar-Raḥmānu" },
            { id: "b", text: "al-Raḥmanu" },
            { id: "c", text: "ar-Raḥmanu" },
          ],
          correctOptionId: "a",
          explanation: "",
        },
      ],
    },
    exercises: [
      {
        title: "Kleines Alif und stumme Buchstaben",
        type: "SYLLABLE_READING",
        data: {
          words: [
            {
              syllables: ["هَٰ", "ذَا"],
              transliteration: "hādhā",
              meaning: "dies",
            },
            {
              syllables: ["ذَٰ", "لِ", "كَ"],
              transliteration: "dhālika",
              meaning: "jenes",
            },
            {
              syllables: ["لَٰ", "كِنْ"],
              transliteration: "lākin",
              meaning: "aber",
            },
            {
              syllables: ["قَا", "لُوا"],
              transliteration: "qālū",
              meaning: "sie sagten",
            },
            {
              syllables: ["كَ", "تَ", "بُوا"],
              transliteration: "katabū",
              meaning: "sie schrieben",
            },
          ],
        },
      },
      {
        title: "Kurze Sätze",
        type: "TEXT_READING",
        data: {
          quran: false,
          reference: "",
          lines: [
            {
              words: [
                {
                  text: "هَٰذَا",
                  transliteration: "hādhā",
                  meaning: "dies (ist)",
                },
                {
                  text: "كِتَابٌ",
                  transliteration: "kitābun",
                  meaning: "ein Buch",
                },
              ],
              translation: "Das ist ein Buch.",
              verse: null,
            },
            {
              words: [
                {
                  text: "ذَٰلِكَ",
                  transliteration: "dhālika",
                  meaning: "jenes (ist)",
                },
                {
                  text: "الْمَسْجِدُ",
                  transliteration: "l-masdschidu",
                  meaning: "die Moschee",
                },
              ],
              translation: "Das dort ist die Moschee.",
              verse: null,
            },
          ],
        },
      },
    ],
  },
]);
