// Makhārij al-Ḥurūf – wo jeder Buchstabe entsteht (nach der klassischen
// Einteilung, wie im „Makhārij-Atlas“). Reine Daten: Website UND spätere App
// können sie nutzen; die Zeichnung dazu steht in
// src/components/alphabet/makharij-diagram.tsx. Von einem Lehrer prüfen lassen.

export const makharijRegions = {
  throat: { name: "Rachen", term: "al-Ḥalq" },
  tongue: { name: "Zunge", term: "al-Lisān" },
  lips: { name: "Lippen", term: "aš-Šafatān" },
  cavity: { name: "Mund- und Rachenraum", term: "al-Jawf" },
} as const;

export type MakharijRegion = keyof typeof makharijRegions;

/** Stellungen der Zeichnung (Zunge, Lippen, Nase, Ort des Lauts). */
export const makharijStances = [
  "ha",
  "ain",
  "hha",
  "ghain",
  "kha",
  "qaf",
  "kaf",
  "jim",
  "shin",
  "ya",
  "dad",
  "lam",
  "nun",
  "ra",
  "ta",
  "tta",
  "sin",
  "sad",
  "tha",
  "zza",
  "fa",
  "ba",
  "mim",
  "waw",
  "alif",
] as const;

export type MakharijStance = (typeof makharijStances)[number];

export type Makhraj = {
  region: MakharijRegion;
  /** Kurzer Name der Stelle, z. B. „Mitte des Rachens“. */
  place: string;
  /** Arabischer Fachbegriff in Umschrift, z. B. „Wasaṭ al-ḥalq“. */
  term: string;
  /** Was dabei passiert – Zunge, Lippen, Luft (ein bis zwei Sätze). */
  description: string;
  /** Hinweis, wenn die Zeichnung etwas nicht zeigen kann (z. B. ض). */
  note?: string;
  stance: MakharijStance;
};

export const makharij: Record<string, Makhraj> = {
  alif: {
    region: "cavity",
    place: "Hohlraum von Mund und Rachen",
    term: "al-Jawf",
    description:
      "Als langes ā gibt es keine feste Stelle: Die Zunge liegt flach und tief, die Luft strömt frei durch den ganzen Hohlraum.",
    stance: "alif",
  },
  ba: {
    region: "lips",
    place: "Beide Lippen",
    term: "aš-Šafatān",
    description:
      "Die Lippen schließen sich fest, die Luft staut sich dahinter und springt auf.",
    stance: "ba",
  },
  ta: {
    region: "tongue",
    place: "Zungenspitze an der Zahnwurzel",
    term: "Ṭaraf al-lisān",
    description:
      "Die Zungenspitze drückt an die Wurzel der oberen Schneidezähne, die Luft staut sich kurz und wird gelöst.",
    stance: "ta",
  },
  tha: {
    region: "tongue",
    place: "Zwischen den Zähnen",
    term: "Ṭaraf al-lisān",
    description:
      "Die Zungenspitze berührt die Kanten der oberen Schneidezähne und schaut ein wenig hervor – die Luft reibt hindurch wie beim englischen „th“.",
    stance: "tha",
  },
  jim: {
    region: "tongue",
    place: "Zungenmitte",
    term: "Wasaṭ al-lisān",
    description:
      "Die Mitte der Zunge legt sich an den harten Gaumen, die Luft staut sich kurz.",
    stance: "jim",
  },
  hha: {
    region: "throat",
    place: "Mitte des Rachens",
    term: "Wasaṭ al-ḥalq",
    description:
      "Die Zungenwurzel zieht nach hinten und macht den Rachen eng – die Luft reibt rau hindurch, ohne Stimme.",
    stance: "hha",
  },
  kha: {
    region: "throat",
    place: "Oberer Rachen",
    term: "Adnā l-ḥalq",
    description:
      "Der hintere Zungenrücken hebt sich fast bis ans Zäpfchen, die Luft reibt durch den Spalt – wie „ach“.",
    stance: "kha",
  },
  dal: {
    region: "tongue",
    place: "Zungenspitze an der Zahnwurzel",
    term: "Ṭaraf al-lisān",
    description:
      "Wie bei ت drückt die Zungenspitze an die Wurzel der oberen Schneidezähne – mit Stimme.",
    stance: "ta",
  },
  dhal: {
    region: "tongue",
    place: "Zwischen den Zähnen",
    term: "Ṭaraf al-lisān",
    description:
      "Wie bei ث liegt die Zungenspitze an den Kanten der oberen Schneidezähne – mit Stimme, wie im englischen „this“.",
    stance: "tha",
  },
  ra: {
    region: "tongue",
    place: "Zungenspitze, etwas zurück",
    term: "Ṭaraf al-lisān",
    description:
      "Die Zungenspitze tippt einmal kurz hinter dem Zahndamm an – nicht rollen.",
    stance: "ra",
  },
  zay: {
    region: "tongue",
    place: "Pfeiflaut an den Schneidezähnen",
    term: "Ḥurūf aṣ-ṣafīr",
    description:
      "Die Zungenspitze liegt knapp hinter den unteren Schneidezähnen, die Luft pfeift durch den engen Spalt – mit Stimme.",
    stance: "sin",
  },
  sin: {
    region: "tongue",
    place: "Pfeiflaut an den Schneidezähnen",
    term: "Ḥurūf aṣ-ṣafīr",
    description:
      "Die Zungenspitze liegt knapp hinter den unteren Schneidezähnen, die Luft pfeift scharf durch den engen Spalt.",
    stance: "sin",
  },
  shin: {
    region: "tongue",
    place: "Zungenmitte",
    term: "Wasaṭ al-lisān",
    description:
      "Die Zungenmitte hebt sich zum harten Gaumen, die Luft zischt breit hindurch.",
    stance: "shin",
  },
  sad: {
    region: "tongue",
    place: "Pfeiflaut, voll",
    term: "Ḥurūf aṣ-ṣafīr",
    description:
      "Wie س, aber der Zungenrücken hebt sich zum Gaumen – der Mundraum wird hohl, der Laut dunkel.",
    stance: "sad",
  },
  dad: {
    region: "tongue",
    place: "Zungenrand an den Backenzähnen",
    term: "Ḥāffat al-lisān",
    description:
      "Ein Seitenrand der Zunge liegt an den oberen Backenzähnen, der Zungenrücken ist angehoben – ein voller Laut.",
    note: "Der Zungenrand an den Backenzähnen liegt seitlich – im Querschnitt sieht man nur die angehobene Zunge.",
    stance: "dad",
  },
  tta: {
    region: "tongue",
    place: "Zungenspitze an der Zahnwurzel, voll",
    term: "Ṭaraf al-lisān",
    description:
      "Wie ت an der Wurzel der oberen Schneidezähne, dazu hebt sich der Zungenrücken – der Laut wird voll.",
    stance: "tta",
  },
  zza: {
    region: "tongue",
    place: "Zwischen den Zähnen, voll",
    term: "Ṭaraf al-lisān",
    description:
      "Wie ذ zwischen den Zähnen, dazu hebt sich der Zungenrücken – der Laut wird voll.",
    stance: "zza",
  },
  ain: {
    region: "throat",
    place: "Mitte des Rachens",
    term: "Wasaṭ al-ḥalq",
    description:
      "Die Zungenwurzel zieht nach hinten und macht den Rachen eng – die Stimme schwingt gepresst mit.",
    stance: "ain",
  },
  ghain: {
    region: "throat",
    place: "Oberer Rachen",
    term: "Adnā l-ḥalq",
    description:
      "Der hintere Zungenrücken hebt sich fast bis ans Zäpfchen – die Luft reibt durch den Spalt, mit Stimme (gurgelnd).",
    stance: "ghain",
  },
  fa: {
    region: "lips",
    place: "Unterlippe und Schneidezähne",
    term: "Baṭn aš-šafa as-suflā",
    description:
      "Die Innenseite der Unterlippe berührt die Spitzen der oberen Schneidezähne, die Luft reibt hindurch.",
    stance: "fa",
  },
  qaf: {
    region: "tongue",
    place: "Hinterster Zungenteil",
    term: "Aqṣā l-lisān",
    description:
      "Der hinterste Teil der Zunge drückt gegen den weichen Gaumen am Zäpfchen – tiefer als ك.",
    stance: "qaf",
  },
  kaf: {
    region: "tongue",
    place: "Hinterer Zungenrücken",
    term: "Aqṣā l-lisān",
    description:
      "Der hintere Zungenrücken liegt am Übergang vom harten zum weichen Gaumen – ein Stück vor ق.",
    stance: "kaf",
  },
  lam: {
    region: "tongue",
    place: "Vorderer Zungenrand",
    term: "Ḥāffat al-lisān",
    description:
      "Zungenspitze und vordere Ränder liegen am Zahndamm, die Luft fließt seitlich an der Zunge vorbei.",
    stance: "lam",
  },
  mim: {
    region: "lips",
    place: "Beide Lippen, mit Nase",
    term: "aš-Šafatān",
    description:
      "Die Lippen sind geschlossen, das Gaumensegel ist gesenkt – die Luft geht durch die Nase.",
    stance: "mim",
  },
  nun: {
    region: "tongue",
    place: "Zungenspitze, mit Nase",
    term: "Ṭaraf al-lisān",
    description:
      "Die Zungenspitze liegt am Zahndamm, das Gaumensegel ist gesenkt – die Luft geht durch die Nase.",
    stance: "nun",
  },
  ha: {
    region: "throat",
    place: "Tiefster Rachen",
    term: "Aqṣā l-ḥalq",
    description:
      "Ganz unten an der Stimmritze: Sie bleibt offen, und die Luft strömt hauchend hindurch.",
    stance: "ha",
  },
  waw: {
    region: "lips",
    place: "Gerundete Lippen",
    term: "aš-Šafatān",
    description:
      "Die Lippen sind gerundet und vorgeschoben, aber nicht geschlossen – die Luft strömt durch die runde Öffnung.",
    stance: "waw",
  },
  ya: {
    region: "tongue",
    place: "Zungenmitte",
    term: "Wasaṭ al-lisān",
    description:
      "Die Zungenmitte hebt sich zum harten Gaumen, berührt ihn aber nicht ganz – die Luft gleitet hindurch.",
    stance: "ya",
  },
};
