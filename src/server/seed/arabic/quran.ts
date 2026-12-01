import type { SeedLesson } from "@/server/seed/data";
import type { ExerciseInput } from "@/shared/schemas/exercises";

// Kurs 3 „Vom Wort zum Vers“: flüssig lesen, kurze Sätze und erste Suren.
// (Seit 28.11.2026 ohne „Die Schreibweise im Mushaf“ und „Ḥurūf muqaṭṭaʿa“.)
//
// WICHTIG: Die Qur'an-Lektionen sind ENTWÜRFE (published: false). Jeder Vers
// muss vor der Veröffentlichung von einem qualifizierten Lehrer Zeichen für
// Zeichen mit einem gedruckten Mushaf (Madina-Mushaf, Ḥafṣ ʿan ʿĀṣim)
// verglichen werden. Bekannte Vereinfachungen:
// - Tanwīn mit den üblichen Zeichen (ٌ ً ٍ) statt der Mushaf-Varianten für
//   Idghām/Iqlāb.
// - يَئُودُهُۥ statt يَـُٔودُهُۥ (Tatweel wird bei der Normalisierung entfernt).
// Die Übersetzungen sind sinngemäß und eigene Formulierungen.

const draftNote = `> **Entwurf:** Diese Lektion wird erst veröffentlicht, wenn ein Lehrer den Qur'an-Text Zeichen für Zeichen mit einem gedruckten Mushaf verglichen hat. Die Übersetzung ist sinngemäß.`;

type Word = [text: string, transliteration: string, meaning?: string];

/** Kurzschreibweise für eine Zeile: Wörter als [Text, Umschrift, Bedeutung]. */
function line(words: Word[], translation: string, verse: number | null) {
  return {
    words: words.map(([text, transliteration, meaning = ""]) => ({
      text,
      transliteration,
      meaning,
    })),
    translation,
    verse,
  };
}

function surah(
  title: string,
  reference: string,
  lines: ReturnType<typeof line>[],
): ExerciseInput {
  return {
    title,
    type: "TEXT_READING",
    data: { quran: true, reference, lines },
  };
}

export const quranLessons: SeedLesson[] = [
  {
    slug: "woerter-fluessig-lesen",
    title: "Lange Wörter flüssig lesen",
    published: true,
    freePreview: true,
    content: `Jetzt kennst du alle Zeichen. Der nächste Schritt ist **Flüssigkeit**: lange Wörter ohne Stocken lesen.

## So gehst du vor

1. **Silben finden:** Jede Silbe beginnt mit einem Konsonanten. Ein Buchstabe mit Sukūn oder der erste Teil einer Shadda schließt die Silbe davor.
2. **Erst langsam, dann schneller:** Lies die Silben einzeln, dann zwei zusammen, dann das ganze Wort.
3. **Vorsilben erkennen:** Viele Wörter beginnen mit den gleichen Bausteinen – يَ *ya-*, تَ *ta-*, مُ *mu-*, مُسْ *mus-*, اِسْ *is-*, الْ *al-*.

## Häufige Endungen

| Endung | Bedeutung | Beispiel |
|---|---|---|
| ـُونَ *-ūna* | Mehrzahl (männlich) | مُسْلِمُونَ *muslimūna* |
| ـَاتٌ *-ātun* | Mehrzahl (weiblich) | مُسْلِمَاتٌ *muslimātun* |
| ـنَا *-nā* | unser / uns | مَدْرَسَتُنَا *madrasatunā* |

Wenn du diese Bausteine siehst, liest du sie als Einheit.`,
    quiz: {
      title: "Quiz: Lange Wörter",
      questions: [
        {
          id: "muslimuna",
          prompt: "Wie liest du مُسْلِمُونَ ?",
          options: [
            { id: "a", text: "muslimūna" },
            { id: "b", text: "musalimūna" },
            { id: "c", text: "muslimuna" },
          ],
          correctOptionId: "a",
          explanation: "مُسْ-لِ-مُو-نَ – das Wāw nach Ḍamma ist ein langes ū.",
        },
        {
          id: "silben",
          prompt: "Wie viele Silben hat يَتَعَلَّمُونَ ?",
          options: [
            { id: "a", text: "4" },
            { id: "b", text: "5" },
            { id: "c", text: "6" },
          ],
          correctOptionId: "c",
          explanation:
            "يَ-تَ-عَلْ-لَ-مُو-نَ: die Shadda teilt sich auf zwei Silben auf.",
        },
        {
          id: "na",
          prompt: "Was bedeutet die Endung ـنَا ?",
          options: [
            { id: "a", text: "unser / uns" },
            { id: "b", text: "Mehrzahl" },
            { id: "c", text: "Verneinung" },
          ],
          correctOptionId: "a",
          explanation: "",
        },
      ],
    },
    exercises: [
      {
        title: "Lange Wörter Silbe für Silbe",
        type: "SYLLABLE_READING",
        data: {
          words: [
            {
              syllables: ["مُسْ", "لِ", "مُو", "نَ"],
              transliteration: "muslimūna",
              meaning: "Muslime",
            },
            {
              syllables: ["الْ", "مُسْ", "لِ", "مَا", "تُ"],
              transliteration: "al-muslimātu",
              meaning: "die Musliminnen",
            },
            {
              syllables: ["يَ", "تَ", "عَلَّ", "مُو", "نَ"],
              transliteration: "yataʿallamūna",
              meaning: "sie lernen",
            },
            {
              syllables: ["مَدْ", "رَ", "سَ", "تُ", "نَا"],
              transliteration: "madrasatunā",
              meaning: "unsere Schule",
            },
            {
              syllables: ["مُسْ", "تَ", "قِي", "مٌ"],
              transliteration: "mustaqīmun",
              meaning: "gerade",
            },
            {
              syllables: ["يَسْ", "تَغْ", "فِ", "رُو", "نَ"],
              transliteration: "yastaghfirūna",
              meaning: "sie bitten um Vergebung",
            },
          ],
        },
      },
      {
        title: "Wortpaare",
        type: "TEXT_READING",
        data: {
          quran: false,
          reference: "",
          lines: [
            line(
              [
                ["كِتَابٌ", "kitābun", "ein Buch"],
                ["جَدِيدٌ", "dschadīdun", "neu"],
              ],
              "ein neues Buch",
              null,
            ),
            line(
              [
                ["الْبَيْتُ", "al-baitu", "das Haus"],
                ["الْكَبِيرُ", "l-kabīru", "das große"],
              ],
              "das große Haus",
              null,
            ),
            line(
              [
                ["رَسُولُ", "rasūlu", "der Gesandte"],
                ["اللَّهِ", "llāhi", "Allahs"],
              ],
              "der Gesandte Allahs",
              null,
            ),
          ],
        },
      },
    ],
  },
  {
    slug: "kurze-saetze",
    title: "Kurze Sätze und Ausdrücke aus dem Alltag",
    published: true,
    freePreview: false,
    content: `Diese Sätze hörst und sagst du jeden Tag. Lies sie zuerst Wort für Wort, dann als Ganzes – achte auf das **verbindende Alif** und die **Sonnenbuchstaben**.

## Worauf du achten solltest

- **السَّلَامُ عَلَيْكُمْ** – das Lām von ال ist stumm (Sonnenbuchstabe س).
- **وَعَلَيْكُمُ السَّلَامُ** – vor dem verbindenden Alif bekommt عَلَيْكُمْ den Hilfsvokal *u*: *ʿalaikumu s-salām*.
- **لَا إِلَٰهَ إِلَّا اللَّهُ** – das lange *ā* von إِلَّا wird vor اللَّه kurz: *illa llāh*.
- Am **Satzende** hältst du an: Der letzte Vokal fällt weg (*bismi llāh*).`,
    quiz: {
      title: "Quiz: Kurze Sätze",
      questions: [
        {
          id: "gruss",
          prompt: "Wie antwortet man auf السَّلَامُ عَلَيْكُمْ ?",
          options: [
            { id: "a", text: "وَعَلَيْكُمُ السَّلَامُ" },
            { id: "b", text: "الْحَمْدُ لِلَّهِ" },
            { id: "c", text: "إِنْ شَاءَ اللَّهُ" },
          ],
          correctOptionId: "a",
          explanation: "",
        },
        {
          id: "alaikumu",
          prompt: "Wie liest du وَعَلَيْكُمُ السَّلَامُ ?",
          options: [
            { id: "a", text: "wa-ʿalaikum as-salām" },
            { id: "b", text: "wa-ʿalaikumu s-salām" },
            { id: "c", text: "wa-ʿalaikumu l-salām" },
          ],
          correctOptionId: "b",
          explanation:
            "Hilfsvokal u vor dem verbindenden Alif, und das Lām ist stumm.",
        },
        {
          id: "bedeutung",
          prompt: "Was bedeutet إِنْ شَاءَ اللَّهُ ?",
          options: [
            { id: "a", text: "So Allah will" },
            { id: "b", text: "Gepriesen sei Allah" },
            { id: "c", text: "Allah ist größer" },
          ],
          correctOptionId: "a",
          explanation: "",
        },
      ],
    },
    exercises: [
      {
        title: "Ausdrücke aus dem Alltag",
        type: "TEXT_READING",
        data: {
          quran: false,
          reference: "",
          lines: [
            line(
              [
                ["السَّلَامُ", "as-salāmu", "der Frieden"],
                ["عَلَيْكُمْ", "ʿalaikum", "auf euch"],
              ],
              "Friede sei mit euch.",
              null,
            ),
            line(
              [
                ["وَعَلَيْكُمُ", "wa-ʿalaikumu", "und auf euch"],
                ["السَّلَامُ", "s-salām", "der Frieden"],
              ],
              "Und mit euch sei Friede.",
              null,
            ),
            line(
              [
                ["بِسْمِ", "bismi", "im Namen"],
                ["اللَّهِ", "llāh", "Allahs"],
              ],
              "Im Namen Allahs.",
              null,
            ),
            line(
              [
                ["الْحَمْدُ", "al-ḥamdu", "das Lob"],
                ["لِلَّهِ", "lillāh", "gebührt Allah"],
              ],
              "Alles Lob gebührt Allah.",
              null,
            ),
            line(
              [
                ["سُبْحَانَ", "subḥāna", "gepriesen sei"],
                ["اللَّهِ", "llāh", "Allah"],
              ],
              "Gepriesen sei Allah.",
              null,
            ),
            line(
              [
                ["اللَّهُ", "allāhu", "Allah"],
                ["أَكْبَرُ", "akbar", "ist größer"],
              ],
              "Allah ist größer.",
              null,
            ),
            line(
              [
                ["لَا", "lā", "kein"],
                ["إِلَٰهَ", "ilāha", "Gott"],
                ["إِلَّا", "illa", "außer"],
                ["اللَّهُ", "llāh", "Allah"],
              ],
              "Es gibt keinen Gott außer Allah.",
              null,
            ),
            line(
              [
                ["إِنْ", "in", "wenn"],
                ["شَاءَ", "schāʾa", "will"],
                ["اللَّهُ", "llāh", "Allah"],
              ],
              "So Allah will.",
              null,
            ),
            line(
              [
                ["جَزَاكَ", "dschazāka", "er belohne dich"],
                ["اللَّهُ", "llāhu", "Allah"],
                ["خَيْرًا", "chairā", "mit Gutem"],
              ],
              "Möge Allah dich mit Gutem belohnen.",
              null,
            ),
          ],
        },
      },
    ],
  },

  // ── Ab hier Qur'an-Text: Entwürfe bis zur Prüfung ────────────────────────
  {
    slug: "al-fatiha",
    title: "Sūrat al-Fātiḥa",
    published: false,
    freePreview: false,
    content: `${draftNote}

Die **Fātiḥa** („die Eröffnende“) ist die erste Sure des Qur'an. Sie wird in jeder Gebetseinheit rezitiert – deshalb lernt man sie als Erstes.

## Lesetipps

- **Vers 1:** ٱللَّهِ, ٱلرَّحۡمَٰنِ, ٱلرَّحِيمِ – jedes Alif ist verbindend und stumm: *bismi llāhi r-raḥmāni r-raḥīm*. ر ist ein Sonnenbuchstabe.
- **Vers 2:** لِلَّهِ *lillāhi* – hier ist das Alif ganz weggefallen.
- **Vers 4:** مَٰلِكِ *māliki* – das kleine Alif ist ein langes ā.
- **Vers 5:** إِيَّاكَ *iyyāka* – Shadda auf dem Yāʾ, danach langes ā.
- **Vers 7:** ٱلضَّآلِّينَ – die Madda zeigt: das ā lange dehnen (sechs Zählzeiten).

Am Versende hältst du an: Der letzte Vokal fällt weg (*r-raḥīm*, *l-ʿālamīn*).`,
    quiz: {
      title: "Quiz: Al-Fātiḥa",
      questions: [
        {
          id: "verse",
          prompt: "Wie viele Verse hat die Fātiḥa?",
          options: [
            { id: "a", text: "5" },
            { id: "b", text: "7" },
            { id: "c", text: "10" },
          ],
          correctOptionId: "b",
          explanation: "",
        },
        {
          id: "maliki",
          prompt: "Wie liest du مَٰلِكِ ?",
          options: [
            { id: "a", text: "māliki" },
            { id: "b", text: "maliki" },
            { id: "c", text: "malaki" },
          ],
          correctOptionId: "a",
          explanation: "Das kleine Alif über dem م ist ein langes ā.",
        },
        {
          id: "dallin",
          prompt: "Was zeigt die Welle in ٱلضَّآلِّينَ ?",
          options: [
            { id: "a", text: "Das ā wird lange gedehnt." },
            { id: "b", text: "Das ā wird weggelassen." },
            { id: "c", text: "Hier muss man anhalten." },
          ],
          correctOptionId: "a",
          explanation: "",
        },
      ],
    },
    exercises: [
      surah("Sūrat al-Fātiḥa", "Sūrat al-Fātiḥa (1:1–7)", [
        line(
          [
            ["بِسۡمِ", "bismi", "im Namen"],
            ["ٱللَّهِ", "llāhi", "Allahs"],
            ["ٱلرَّحۡمَٰنِ", "r-raḥmāni", "des Allerbarmers"],
            ["ٱلرَّحِيمِ", "r-raḥīm", "des Barmherzigen"],
          ],
          "Im Namen Allahs, des Allerbarmers, des Barmherzigen.",
          1,
        ),
        line(
          [
            ["ٱلۡحَمۡدُ", "al-ḥamdu", "das Lob"],
            ["لِلَّهِ", "lillāhi", "gebührt Allah"],
            ["رَبِّ", "rabbi", "dem Herrn"],
            ["ٱلۡعَٰلَمِينَ", "l-ʿālamīn", "der Welten"],
          ],
          "Alles Lob gebührt Allah, dem Herrn der Welten,",
          2,
        ),
        line(
          [
            ["ٱلرَّحۡمَٰنِ", "ar-raḥmāni", "dem Allerbarmer"],
            ["ٱلرَّحِيمِ", "r-raḥīm", "dem Barmherzigen"],
          ],
          "dem Allerbarmer, dem Barmherzigen,",
          3,
        ),
        line(
          [
            ["مَٰلِكِ", "māliki", "dem Herrscher"],
            ["يَوۡمِ", "yaumi", "des Tages"],
            ["ٱلدِّينِ", "d-dīn", "des Gerichts"],
          ],
          "dem Herrscher am Tag des Gerichts.",
          4,
        ),
        line(
          [
            ["إِيَّاكَ", "iyyāka", "Dir allein"],
            ["نَعۡبُدُ", "naʿbudu", "dienen wir"],
            ["وَإِيَّاكَ", "wa-iyyāka", "und Dich allein"],
            ["نَسۡتَعِينُ", "nastaʿīn", "bitten wir um Hilfe"],
          ],
          "Dir allein dienen wir, und Dich allein bitten wir um Hilfe.",
          5,
        ),
        line(
          [
            ["ٱهۡدِنَا", "ihdinā", "leite uns"],
            ["ٱلصِّرَٰطَ", "ṣ-ṣirāṭa", "den Weg"],
            ["ٱلۡمُسۡتَقِيمَ", "l-mustaqīm", "den geraden"],
          ],
          "Leite uns den geraden Weg,",
          6,
        ),
        line(
          [
            ["صِرَٰطَ", "ṣirāṭa", "den Weg"],
            ["ٱلَّذِينَ", "lladhīna", "derer, die"],
            ["أَنۡعَمۡتَ", "anʿamta", "Du begünstigt hast"],
            ["عَلَيۡهِمۡ", "ʿalaihim", "(auf sie)"],
            ["غَيۡرِ", "ghairi", "nicht"],
            ["ٱلۡمَغۡضُوبِ", "l-maghḍūbi", "derer, die Zorn erregt haben"],
            ["عَلَيۡهِمۡ", "ʿalaihim", "(auf sie)"],
            ["وَلَا", "wa-la", "und nicht"],
            ["ٱلضَّآلِّينَ", "ḍ-ḍāllīn", "der Irregehenden"],
          ],
          "den Weg derer, denen Du Gunst erwiesen hast, nicht derer, die Zorn erregt haben, und nicht der Irregehenden.",
          7,
        ),
      ]),
    ],
  },
  {
    slug: "al-ikhlas-al-falaq-an-nas",
    title: "Al-Ikhlāṣ, Al-Falaq und An-Nās",
    published: false,
    freePreview: false,
    content: `${draftNote}

Die drei letzten Suren des Qur'an sind kurz und werden sehr oft rezitiert – zum Beispiel morgens, abends und vor dem Schlafen.

## Lesetipps

- **قُلۡ** *qul* „sag!“ – ein geschlossenes Wort mit Sukūn am Anfang jeder dieser Suren.
- **وَلَمۡ يَكُن لَّهُۥ** – das ن von يَكُن wird ins ل eingeschmolzen (die Shadda auf dem ل zeigt es): *yakul-lahū*. Die Umschrift unten zeigt die Wörter einzeln.
- **مِن شَرِّ** – vor ش wird das ن leicht genäselt (ohne Sukūn geschrieben).
- **ٱلنَّفَّٰثَٰتِ** – zwei kleine Alifs: *n-naffāthāti*.`,
    quiz: {
      title: "Quiz: Die drei Schutzsuren",
      questions: [
        {
          id: "ikhlas",
          prompt: "Worum geht es in Sūrat al-Ikhlāṣ?",
          options: [
            { id: "a", text: "um die Einzigkeit Allahs" },
            { id: "b", text: "um den Gebetsruf" },
            { id: "c", text: "um die Geschichte eines Propheten" },
          ],
          correctOptionId: "a",
          explanation: "",
        },
        {
          id: "qul",
          prompt: "Wie liest du قُلۡ ?",
          options: [
            { id: "a", text: "qul" },
            { id: "b", text: "qulu" },
            { id: "c", text: "qāl" },
          ],
          correctOptionId: "a",
          explanation: "",
        },
        {
          id: "nas-verse",
          prompt: "Wie viele Verse hat Sūrat an-Nās?",
          options: [
            { id: "a", text: "4" },
            { id: "b", text: "5" },
            { id: "c", text: "6" },
          ],
          correctOptionId: "c",
          explanation: "",
        },
      ],
    },
    exercises: [
      surah("Sūrat al-Ikhlāṣ", "Sūrat al-Ikhlāṣ (112:1–4)", [
        line(
          [
            ["قُلۡ", "qul", "sag"],
            ["هُوَ", "huwa", "Er ist"],
            ["ٱللَّهُ", "llāhu", "Allah"],
            ["أَحَدٌ", "aḥad", "Einer"],
          ],
          "Sag: Er ist Allah, der Eine,",
          1,
        ),
        line(
          [
            ["ٱللَّهُ", "allāhu", "Allah"],
            ["ٱلصَّمَدُ", "ṣ-ṣamad", "der Absolute"],
          ],
          "Allah, der Absolute, auf den alle angewiesen sind.",
          2,
        ),
        line(
          [
            ["لَمۡ", "lam", "nicht"],
            ["يَلِدۡ", "yalid", "hat Er gezeugt"],
            ["وَلَمۡ", "wa-lam", "und nicht"],
            ["يُولَدۡ", "yūlad", "wurde Er gezeugt"],
          ],
          "Er hat nicht gezeugt und ist nicht gezeugt worden,",
          3,
        ),
        line(
          [
            ["وَلَمۡ", "wa-lam", "und nicht"],
            ["يَكُن", "yakun", "ist"],
            ["لَّهُۥ", "lahū", "Ihm"],
            ["كُفُوًا", "kufuwan", "gleich"],
            ["أَحَدٌ", "aḥad", "irgendeiner"],
          ],
          "und niemand ist Ihm gleich.",
          4,
        ),
      ]),
      surah("Sūrat al-Falaq", "Sūrat al-Falaq (113:1–5)", [
        line(
          [
            ["قُلۡ", "qul", "sag"],
            ["أَعُوذُ", "aʿūdhu", "ich suche Zuflucht"],
            ["بِرَبِّ", "birabbi", "beim Herrn"],
            ["ٱلۡفَلَقِ", "l-falaq", "des Tagesanbruchs"],
          ],
          "Sag: Ich suche Zuflucht beim Herrn des Tagesanbruchs",
          1,
        ),
        line(
          [
            ["مِن", "min", "vor"],
            ["شَرِّ", "scharri", "dem Übel"],
            ["مَا", "mā", "dessen, was"],
            ["خَلَقَ", "chalaq", "Er erschaffen hat"],
          ],
          "vor dem Übel dessen, was Er erschaffen hat,",
          2,
        ),
        line(
          [
            ["وَمِن", "wa-min", "und vor"],
            ["شَرِّ", "scharri", "dem Übel"],
            ["غَاسِقٍ", "ghāsiqin", "der Finsternis"],
            ["إِذَا", "idhā", "wenn"],
            ["وَقَبَ", "waqab", "sie hereinbricht"],
          ],
          "und vor dem Übel der Finsternis, wenn sie hereinbricht,",
          3,
        ),
        line(
          [
            ["وَمِن", "wa-min", "und vor"],
            ["شَرِّ", "scharri", "dem Übel"],
            ["ٱلنَّفَّٰثَٰتِ", "n-naffāthāti", "derer, die blasen"],
            ["فِي", "fi", "auf"],
            ["ٱلۡعُقَدِ", "l-ʿuqad", "die Knoten"],
          ],
          "und vor dem Übel derer, die auf Knoten blasen,",
          4,
        ),
        line(
          [
            ["وَمِن", "wa-min", "und vor"],
            ["شَرِّ", "scharri", "dem Übel"],
            ["حَاسِدٍ", "ḥāsidin", "eines Neiders"],
            ["إِذَا", "idhā", "wenn"],
            ["حَسَدَ", "ḥasad", "er neidet"],
          ],
          "und vor dem Übel eines Neiders, wenn er neidet.",
          5,
        ),
      ]),
      surah("Sūrat an-Nās", "Sūrat an-Nās (114:1–6)", [
        line(
          [
            ["قُلۡ", "qul", "sag"],
            ["أَعُوذُ", "aʿūdhu", "ich suche Zuflucht"],
            ["بِرَبِّ", "birabbi", "beim Herrn"],
            ["ٱلنَّاسِ", "n-nās", "der Menschen"],
          ],
          "Sag: Ich suche Zuflucht beim Herrn der Menschen,",
          1,
        ),
        line(
          [
            ["مَلِكِ", "maliki", "dem König"],
            ["ٱلنَّاسِ", "n-nās", "der Menschen"],
          ],
          "dem König der Menschen,",
          2,
        ),
        line(
          [
            ["إِلَٰهِ", "ilāhi", "dem Gott"],
            ["ٱلنَّاسِ", "n-nās", "der Menschen"],
          ],
          "dem Gott der Menschen,",
          3,
        ),
        line(
          [
            ["مِن", "min", "vor"],
            ["شَرِّ", "scharri", "dem Übel"],
            ["ٱلۡوَسۡوَاسِ", "l-waswāsi", "des Einflüsterers"],
            ["ٱلۡخَنَّاسِ", "l-channās", "der sich zurückzieht"],
          ],
          "vor dem Übel des Einflüsterers, der sich zurückzieht,",
          4,
        ),
        line(
          [
            ["ٱلَّذِي", "alladhī", "der"],
            ["يُوَسۡوِسُ", "yuwaswisu", "einflüstert"],
            ["فِي", "fī", "in"],
            ["صُدُورِ", "ṣudūri", "die Brüste"],
            ["ٱلنَّاسِ", "n-nās", "der Menschen"],
          ],
          "der in die Herzen der Menschen einflüstert,",
          5,
        ),
        line(
          [
            ["مِنَ", "mina", "von"],
            ["ٱلۡجِنَّةِ", "l-dschinnati", "den Dschinn"],
            ["وَٱلنَّاسِ", "wa-n-nās", "und den Menschen"],
          ],
          "von den Dschinn und den Menschen.",
          6,
        ),
      ]),
    ],
  },
  {
    slug: "al-kauthar-al-asr-an-nasr",
    title: "Al-Kauthar, Al-ʿAṣr und An-Naṣr",
    published: false,
    freePreview: false,
    content: `${draftNote}

Drei weitere kurze Suren mit neuen Lese-Herausforderungen.

## Lesetipps

- **إِنَّآ** – Shadda und Madda: *innā*, das ā lang dehnen.
- **أَعۡطَيۡنَٰكَ** – Doppellaut *ai* und kleines Alif: *aʿṭaināka*.
- **ءَامَنُوا۟** – im Mushaf steht die Hamza am Wortanfang oft allein (ء). Das Alif am Ende mit dem kleinen Kreis ist stumm: *āmanū*.
- **بِٱلۡحَقِّ** – بِ + verbindendes Alif: *bil-ḥaqqi*.
- **أَفۡوَاجًا** am Versende: Fatḥatān wird beim Anhalten zu langem ā: *afwādschā*.`,
    quiz: {
      title: "Quiz: Al-Kauthar, Al-ʿAṣr, An-Naṣr",
      questions: [
        {
          id: "amanu",
          prompt: "Wie liest du ءَامَنُوا۟ ?",
          options: [
            { id: "a", text: "āmanū" },
            { id: "b", text: "āmanūā" },
            { id: "c", text: "amanu" },
          ],
          correctOptionId: "a",
          explanation: "Das Alif mit dem kleinen Kreis ist stumm.",
        },
        {
          id: "bil-haqq",
          prompt: "Wie liest du بِٱلۡحَقِّ ?",
          options: [
            { id: "a", text: "bil-ḥaqqi" },
            { id: "b", text: "bi-al-ḥaqqi" },
            { id: "c", text: "bal-ḥaqq" },
          ],
          correctOptionId: "a",
          explanation: "",
        },
        {
          id: "afwaja",
          prompt: "Wie endet أَفۡوَاجًا, wenn man am Versende anhält?",
          options: [
            { id: "a", text: "afwādschā" },
            { id: "b", text: "afwādschan" },
            { id: "c", text: "afwādsch" },
          ],
          correctOptionId: "a",
          explanation: "Beim Anhalten wird Fatḥatān zu langem ā.",
        },
      ],
    },
    exercises: [
      surah("Sūrat al-Kauthar", "Sūrat al-Kauthar (108:1–3)", [
        line(
          [
            ["إِنَّآ", "innā", "wahrlich, Wir"],
            ["أَعۡطَيۡنَٰكَ", "aʿṭaināka", "haben dir gegeben"],
            ["ٱلۡكَوۡثَرَ", "l-kauthar", "die Fülle"],
          ],
          "Wir haben dir die Fülle (al-Kauthar) gegeben.",
          1,
        ),
        line(
          [
            ["فَصَلِّ", "fa-ṣalli", "so bete"],
            ["لِرَبِّكَ", "lirabbika", "zu deinem Herrn"],
            ["وَٱنۡحَرۡ", "wa-nḥar", "und opfere"],
          ],
          "So bete zu deinem Herrn und opfere.",
          2,
        ),
        line(
          [
            ["إِنَّ", "inna", "wahrlich"],
            ["شَانِئَكَ", "schāniʾaka", "der dich hasst"],
            ["هُوَ", "huwa", "er ist"],
            ["ٱلۡأَبۡتَرُ", "l-abtar", "der Abgeschnittene"],
          ],
          "Wahrlich, wer dich hasst, der ist der Abgeschnittene.",
          3,
        ),
      ]),
      surah("Sūrat al-ʿAṣr", "Sūrat al-ʿAṣr (103:1–3)", [
        line(
          [["وَٱلۡعَصۡرِ", "wa-l-ʿaṣr", "bei der Zeit"]],
          "Bei der Zeit!",
          1,
        ),
        line(
          [
            ["إِنَّ", "inna", "wahrlich"],
            ["ٱلۡإِنسَٰنَ", "l-insāna", "der Mensch"],
            ["لَفِي", "lafī", "ist gewiss in"],
            ["خُسۡرٍ", "chusr", "Verlust"],
          ],
          "Der Mensch ist wahrlich im Verlust,",
          2,
        ),
        line(
          [
            ["إِلَّا", "illā", "außer"],
            ["ٱلَّذِينَ", "lladhīna", "denen, die"],
            ["ءَامَنُوا۟", "āmanū", "glauben"],
            ["وَعَمِلُوا۟", "wa-ʿamilu", "und tun"],
            ["ٱلصَّٰلِحَٰتِ", "ṣ-ṣāliḥāti", "die guten Werke"],
            ["وَتَوَاصَوۡا۟", "wa-tawāṣau", "und einander ans Herz legen"],
            ["بِٱلۡحَقِّ", "bil-ḥaqqi", "die Wahrheit"],
            ["وَتَوَاصَوۡا۟", "wa-tawāṣau", "und einander ans Herz legen"],
            ["بِٱلصَّبۡرِ", "biṣ-ṣabr", "die Geduld"],
          ],
          "außer denen, die glauben und gute Werke tun und einander die Wahrheit und die Geduld ans Herz legen.",
          3,
        ),
      ]),
      surah("Sūrat an-Naṣr", "Sūrat an-Naṣr (110:1–3)", [
        line(
          [
            ["إِذَا", "idhā", "wenn"],
            ["جَآءَ", "dschāʾa", "kommt"],
            ["نَصۡرُ", "naṣru", "die Hilfe"],
            ["ٱللَّهِ", "llāhi", "Allahs"],
            ["وَٱلۡفَتۡحُ", "wa-l-fatḥ", "und der Sieg"],
          ],
          "Wenn die Hilfe Allahs kommt und der Sieg,",
          1,
        ),
        line(
          [
            ["وَرَأَيۡتَ", "wa-raʾaita", "und du siehst"],
            ["ٱلنَّاسَ", "n-nāsa", "die Menschen"],
            ["يَدۡخُلُونَ", "yadchulūna", "eintreten"],
            ["فِي", "fī", "in"],
            ["دِينِ", "dīni", "die Religion"],
            ["ٱللَّهِ", "llāhi", "Allahs"],
            ["أَفۡوَاجًا", "afwādschā", "in Scharen"],
          ],
          "und du die Menschen in Scharen in die Religion Allahs eintreten siehst,",
          2,
        ),
        line(
          [
            ["فَسَبِّحۡ", "fa-sabbiḥ", "so lobpreise"],
            ["بِحَمۡدِ", "biḥamdi", "mit dem Lob"],
            ["رَبِّكَ", "rabbika", "deines Herrn"],
            ["وَٱسۡتَغۡفِرۡهُۚ", "wa-staghfirh", "und bitte Ihn um Vergebung"],
            ["إِنَّهُۥ", "innahū", "wahrlich, Er"],
            ["كَانَ", "kāna", "ist"],
            ["تَوَّابًا", "tawwābā", "Reue annehmend"],
          ],
          "dann lobpreise deinen Herrn und bitte Ihn um Vergebung. Er nimmt die Reue stets an.",
          3,
        ),
      ]),
    ],
  },
  {
    slug: "ayat-al-kursi",
    title: "Abschluss: Āyat al-Kursī",
    published: false,
    freePreview: false,
    content: `${draftNote}

**Āyat al-Kursī** („der Thronvers“) ist Vers 255 der zweiten Sure (al-Baqara). Er ist lang und enthält fast alles, was du in diesem Kurs gelernt hast – ein schöner Abschluss.

Der Vers ist hier an den **Pausenzeichen** in Abschnitte geteilt. Lies jeden Abschnitt zuerst langsam Wort für Wort, dann im Zusammenhang.

## Lesetipps

- **لَآ إِلَٰهَ إِلَّا هُوَ** – Madda auf لَآ: lange dehnen.
- **ٱلۡحَيُّ ٱلۡقَيُّومُ** – zwei Mondbuchstaben, zwei Shaddas: *l-ḥayyu l-qayyūm*.
- **تَأۡخُذُهُۥ** – Hamza mit Sukūn mitten im Wort, am Ende kleines Wāw: *taʾchudhuhū*.
- **عِندَهُۥٓ** – kleines Wāw mit Madda: lang dehnen.
- **مِّنۡ** – die Shadda auf dem م zeigt: das ن von بِشَيۡءٍ verschmilzt.

Glückwunsch: Wenn du diesen Vers lesen kannst, kannst du Arabisch mit allen Zeichen lesen. Der nächste Schritt ist der **Tajwīd** – die Regeln der schönen Rezitation.`,
    quiz: {
      title: "Quiz: Āyat al-Kursī",
      questions: [
        {
          id: "wo",
          prompt: "Wo steht Āyat al-Kursī?",
          options: [
            { id: "a", text: "Sure 2 (al-Baqara), Vers 255" },
            { id: "b", text: "Sure 1, Vers 7" },
            { id: "c", text: "Sure 112, Vers 1" },
          ],
          correctOptionId: "a",
          explanation: "",
        },
        {
          id: "hayy",
          prompt: "Wie liest du ٱلۡحَيُّ ٱلۡقَيُّومُ (im Zusammenhang)?",
          options: [
            { id: "a", text: "l-ḥayyu l-qayyūm" },
            { id: "b", text: "al-ḥayu al-qayum" },
            { id: "c", text: "l-ḥayyi l-qayyim" },
          ],
          correctOptionId: "a",
          explanation: "",
        },
        {
          id: "naechster-schritt",
          prompt: "Wie heißt die Lehre von der schönen Rezitation des Qur'an?",
          options: [
            { id: "a", text: "Tajwīd" },
            { id: "b", text: "Fiqh" },
            { id: "c", text: "Sīra" },
          ],
          correctOptionId: "a",
          explanation: "",
        },
      ],
    },
    exercises: [
      surah("Āyat al-Kursī", "Sūrat al-Baqara (2:255)", [
        line(
          [
            ["ٱللَّهُ", "allāhu", "Allah"],
            ["لَآ", "lā", "kein"],
            ["إِلَٰهَ", "ilāha", "Gott"],
            ["إِلَّا", "illā", "außer"],
            ["هُوَ", "huwa", "Ihm"],
            ["ٱلۡحَيُّ", "l-ḥayyu", "dem Lebendigen"],
            ["ٱلۡقَيُّومُۚ", "l-qayyūm", "dem Beständigen"],
          ],
          "Allah – es gibt keinen Gott außer Ihm, dem Lebendigen, dem Beständigen.",
          null,
        ),
        line(
          [
            ["لَا", "lā", "nicht"],
            ["تَأۡخُذُهُۥ", "taʾchudhuhū", "überkommt Ihn"],
            ["سِنَةٌ", "sinatun", "Schlummer"],
            ["وَلَا", "wa-lā", "und nicht"],
            ["نَوۡمٌۚ", "naum", "Schlaf"],
          ],
          "Weder Schlummer noch Schlaf überkommen Ihn.",
          null,
        ),
        line(
          [
            ["لَّهُۥ", "lahū", "Ihm gehört"],
            ["مَا", "mā", "was"],
            ["فِي", "fi", "in"],
            ["ٱلسَّمَٰوَٰتِ", "s-samāwāti", "den Himmeln"],
            ["وَمَا", "wa-mā", "und was"],
            ["فِي", "fi", "auf"],
            ["ٱلۡأَرۡضِۗ", "l-arḍ", "der Erde"],
          ],
          "Ihm gehört, was in den Himmeln und was auf der Erde ist.",
          null,
        ),
        line(
          [
            ["مَن", "man", "wer"],
            ["ذَا", "dha", "ist es"],
            ["ٱلَّذِي", "lladhī", "der"],
            ["يَشۡفَعُ", "yaschfaʿu", "Fürsprache einlegt"],
            ["عِندَهُۥٓ", "ʿindahū", "bei Ihm"],
            ["إِلَّا", "illā", "außer"],
            ["بِإِذۡنِهِۦۚ", "bi-idhnih", "mit Seiner Erlaubnis"],
          ],
          "Wer könnte bei Ihm Fürsprache einlegen – außer mit Seiner Erlaubnis?",
          null,
        ),
        line(
          [
            ["يَعۡلَمُ", "yaʿlamu", "Er weiß"],
            ["مَا", "mā", "was"],
            ["بَيۡنَ", "baina", "vor"],
            ["أَيۡدِيهِمۡ", "aidīhim", "ihnen"],
            ["وَمَا", "wa-mā", "und was"],
            ["خَلۡفَهُمۡۖ", "chalfahum", "hinter ihnen ist"],
          ],
          "Er weiß, was vor ihnen und was hinter ihnen liegt,",
          null,
        ),
        line(
          [
            ["وَلَا", "wa-lā", "und nicht"],
            ["يُحِيطُونَ", "yuḥīṭūna", "erfassen sie"],
            ["بِشَيۡءٍ", "bischaiʾin", "etwas"],
            ["مِّنۡ", "min", "von"],
            ["عِلۡمِهِۦٓ", "ʿilmihī", "Seinem Wissen"],
            ["إِلَّا", "illā", "außer"],
            ["بِمَا", "bimā", "was"],
            ["شَآءَۚ", "schāʾ", "Er will"],
          ],
          "und sie erfassen nichts von Seinem Wissen, außer was Er will.",
          null,
        ),
        line(
          [
            ["وَسِعَ", "wasiʿa", "umfasst"],
            ["كُرۡسِيُّهُ", "kursiyyuhu", "Sein Thron"],
            ["ٱلسَّمَٰوَٰتِ", "s-samāwāti", "die Himmel"],
            ["وَٱلۡأَرۡضَۖ", "wa-l-arḍ", "und die Erde"],
          ],
          "Sein Thron (Kursī) umfasst die Himmel und die Erde,",
          null,
        ),
        line(
          [
            ["وَلَا", "wa-lā", "und nicht"],
            ["يَئُودُهُۥ", "yaʾūduhū", "fällt Ihm schwer"],
            ["حِفۡظُهُمَاۚ", "ḥifẓuhumā", "ihre Bewahrung"],
          ],
          "und ihre Bewahrung fällt Ihm nicht schwer.",
          null,
        ),
        line(
          [
            ["وَهُوَ", "wa-huwa", "und Er ist"],
            ["ٱلۡعَلِيُّ", "l-ʿaliyyu", "der Erhabene"],
            ["ٱلۡعَظِيمُ", "l-ʿaẓīm", "der Gewaltige"],
          ],
          "Er ist der Erhabene, der Gewaltige.",
          255,
        ),
      ]),
    ],
  },
];
