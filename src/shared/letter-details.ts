// Mehr Infos für die Buchstabenseiten (/buchstaben/<buchstabe>): wie man den
// Laut bildet, womit man ihn nicht verwechseln sollte, und was gut zu wissen
// ist. Feste Daten wie in arabic-letters.ts – über /api/v1/alphabet auch für die
// spätere App. Entwurf in docs/buchstaben-infos-entwurf.md.
// BEISPIELINHALTE: vor einer Veröffentlichung von einem Lehrer prüfen lassen.
// Arabisch steht direkt im Text; die Oberfläche markiert es (MixedText).

export type LetterDetails = {
  /** So sprichst du ihn – wo und wie der Laut entsteht (vereinfacht). */
  articulation: string;
  /** Nicht verwechseln mit – je ein Eintrag: Buchstabe(n) und Unterschied. */
  confusions: string[];
  /** Gut zu wissen – Verbinden, Besonderheiten (darf leer sein). */
  notes: string[];
};

export const letterDetails: Record<string, LetterDetails> = {
  alif: {
    articulation:
      "Allein ist Alif kein Laut. Er trägt die Hamza (أ – ein kurzer Stopp wie in „be-achten“) oder macht ein Fatha davor zum langen ā.",
    confusions: ["ل Lām – hat unten einen Bogen nach links."],
    notes: ["Verbindet sich nie mit dem Buchstaben danach."],
  },
  ba: {
    articulation: "b wie in „Ball“ – beide Lippen schließen.",
    confusions: [
      "ت ث – gleiche Form, aber Punkte oben (zwei bzw. drei).",
      "ن – Punkt oben, tiefere Schale.",
      "ي – zwei Punkte unten.",
    ],
    notes: [],
  },
  ta: {
    articulation: "t, Zungenspitze an den oberen Schneidezähnen – ohne Hauch.",
    confusions: [
      "ب ث – gleiche Form, andere Punkte.",
      "ط – das „schwere“ t.",
      "ة – Tāʾ marbūṭa am Wortende.",
    ],
    notes: [],
  },
  tha: {
    articulation:
      "Zungenspitze leicht zwischen die Zähne, Luft ausblasen – stimmlos wie im englischen „think“.",
    confusions: [
      "ت – zwei Punkte.",
      "س – s ohne Zunge zwischen den Zähnen.",
      "ذ – das stimmhafte th.",
    ],
    notes: [],
  },
  jim: {
    articulation: "dsch wie in „Dschungel“ – Zungenmitte am Gaumen.",
    confusions: ["ح – kein Punkt.", "خ – Punkt oben."],
    notes: [],
  },
  hha: {
    articulation:
      "Aus der Mitte des Rachens – wie wenn man auf eine Brille haucht, um sie zu putzen.",
    confusions: ["ه – leichtes h wie in „Haus“.", "خ – Punkt oben, kratzig."],
    notes: [],
  },
  kha: {
    articulation: "ch wie in „Bach“ – hinten am Gaumen reiben, stimmlos.",
    confusions: ["ح – kein Punkt.", "غ – das stimmhafte Gegenstück."],
    notes: [],
  },
  dal: {
    articulation: "d wie in „Dach“.",
    confusions: ["ذ – mit Punkt.", "ر – rutscht unter die Linie."],
    notes: ["Verbindet sich nie mit dem Buchstaben danach."],
  },
  dhal: {
    articulation:
      "Zungenspitze zwischen die Zähne, stimmhaft (die Kehle summt) – wie im englischen „this“.",
    confusions: [
      "د – ohne Punkt.",
      "ز – z ohne Zunge zwischen den Zähnen.",
      "ظ – das „schwere“ dh.",
    ],
    notes: ["Verbindet sich nie mit dem Buchstaben danach."],
  },
  ra: {
    articulation: "Gerolltes Zungenspitzen-r, wie im Italienischen.",
    confusions: [
      "ز – mit Punkt.",
      "د – bleibt auf der Linie.",
      "و – hat einen Kopf.",
    ],
    notes: [
      "Verbindet sich nie mit dem Buchstaben danach.",
      "Mit a oder u klingt das r voller, mit i heller (Tajwīd).",
    ],
  },
  zay: {
    articulation: "Stimmhaftes s wie in „Rose“.",
    confusions: [
      "ر – ohne Punkt.",
      "ذ – mit Zunge zwischen den Zähnen.",
      "س – stimmlos.",
    ],
    notes: ["Verbindet sich nie mit dem Buchstaben danach."],
  },
  sin: {
    articulation: "Scharfes, stimmloses s wie in „Haus“.",
    confusions: [
      "ش – drei Punkte.",
      "ص – das „schwere“ s mit Schlaufe.",
      "ز – stimmhaft.",
    ],
    notes: [],
  },
  shin: {
    articulation: "sch wie in „Schule“.",
    confusions: ["س – ohne Punkte.", "ث – drei Punkte, aber andere Form."],
    notes: [],
  },
  sad: {
    articulation: "s mit angehobener Zungenwurzel – klingt dumpf.",
    confusions: ["س – helles s.", "ض – mit Punkt."],
    notes: ["Ein a danach klingt dunkel, fast wie „o“."],
  },
  dad: {
    articulation:
      "Ein „schweres“ d: Zungenrand an die oberen Backenzähne, Zungenwurzel angehoben.",
    confusions: [
      "د – helles d.",
      "ظ – klingt ähnlich, wird aber anders gebildet.",
    ],
    notes: [
      "Diesen Laut gibt es fast nur im Arabischen – deshalb heißt Arabisch auch „Sprache des Ḍād“: لُغَةُ الضَّادِ.",
    ],
  },
  tta: {
    articulation: "t mit angehobener Zungenwurzel – klingt dumpf.",
    confusions: ["ت – helles t.", "ظ – mit Punkt."],
    notes: [],
  },
  zza: {
    articulation:
      "Wie ذ (Zunge zwischen den Zähnen, stimmhaft), aber mit angehobener Zungenwurzel – dumpf.",
    confusions: ["ذ – helles dh.", "ض – klingt ähnlich.", "ط – ohne Punkt."],
    notes: [],
  },
  ain: {
    articulation:
      "Tief aus der Kehle: die Kehle zusammendrücken und dabei einen Vokal sprechen. Im Deutschen gibt es diesen Laut nicht – gut anhören und nachsprechen.",
    confusions: ["ء / أ Hamza – nur ein kurzer Stopp.", "غ – mit Punkt."],
    notes: ["ʿAin heißt „Auge“."],
  },
  ghain: {
    articulation:
      "Wie ein geriebenes Zäpfchen-r in „Rabe“ – hinten am Gaumen, stimmhaft.",
    confusions: ["ع – ohne Punkt.", "خ – stimmlos.", "ر – vorne gerollt."],
    notes: [],
  },
  fa: {
    articulation: "f wie in „Fisch“ – obere Zähne auf die Unterlippe.",
    confusions: ["ق – zwei Punkte, tiefer Bauch."],
    notes: [],
  },
  qaf: {
    articulation: "k ganz hinten am Zäpfchen, ohne Hauch.",
    confusions: [
      "ك – wird vorne gesprochen! قَلْبٌ qalbun „Herz“, aber كَلْبٌ kalbun „Hund“.",
      "ف – ein Punkt.",
    ],
    notes: [],
  },
  kaf: {
    articulation: "k wie in „Kind“ – vorne am Gaumen.",
    confusions: ["ق – wird hinten gesprochen.", "ل – ohne Zeichen innen."],
    notes: [],
  },
  lam: {
    articulation: "l wie in „Licht“.",
    confusions: ["ا – ohne Bogen.", "ك – mit Zeichen innen."],
    notes: [
      "Mit Alif bildet Lām eine eigene Form: لا (Lām-Alif).",
      "Im Wort اللَّه Allāh klingt es dunkel oder hell (Level 2).",
    ],
  },
  mim: {
    articulation: "m wie in „Mond“ – Lippen schließen.",
    confusions: ["ه – in der Wortmitte ähnlich rund.", "ة – Tāʾ marbūṭa."],
    notes: [],
  },
  nun: {
    articulation: "n wie in „Nase“.",
    confusions: ["ب – Punkt unten, flacher.", "ت – zwei Punkte."],
    notes: ["Sūrat al-Qalam beginnt mit dem einzelnen Buchstaben نٓ."],
  },
  ha: {
    articulation: "Leichtes h wie in „Haus“ – auch am Wortende hörbar.",
    confusions: [
      "ح – kommt aus dem Rachen.",
      "ة – Tāʾ marbūṭa: mit zwei Punkten.",
    ],
    notes: [
      "Am Wortende oft „sein“: كِتَابُهُ kitābuhū „sein Buch“ (Level 2).",
    ],
  },
  waw: {
    articulation:
      "w wie im englischen „water“ – Lippen rund. Als Dehnungsbuchstabe: langes ū.",
    confusions: ["ر – ohne Kopf.", "ؤ – mit Hamza."],
    notes: [
      "وَ allein heißt „und“.",
      "Verbindet sich nie mit dem Buchstaben danach.",
    ],
  },
  ya: {
    articulation: "j wie in „Jahr“. Als Dehnungsbuchstabe: langes ī.",
    confusions: [
      "ى – Alif maqṣūra: ohne Punkte, gelesen als ā.",
      "ب ت ث ن – in der Wortmitte gleiche Form, nur die Punkte unterscheiden.",
    ],
    notes: [],
  },
};
