import type { SeedLesson } from "@/server/seed/data";
import { arabicLetters } from "@/shared/arabic-letters";
import {
  basicSyllables,
  basicSyllableTransliterations,
} from "@/shared/harakat";
import type { ExerciseInput } from "@/shared/schemas/exercises";
import { alphabetGrid, shortVowelWordGrids } from "./reading-practice";

/** Früherer Text von „Aufgaben zu den Buchstaben“ (vor den vier 7er-Aufgaben). */
const aufgabenBisher = `Jetzt prüfst du, ob du die Buchstaben sicher erkennst – **am Aussehen** und **am Klang**. Die Aufgaben gehen in der Reihenfolge des Alphabets vor; die letzte mischt alle 28.

Unsicher bei einem Buchstaben? In der Buchstaben-Übersicht findest du über das ⓘ seine Formen, die Aussprache und womit man ihn leicht verwechselt.`;

/** Früherer Text von „Alphabet gemischt“ (Knopf hieß „Selbst prüfen“). */
const alphabetGemischtBisher = `Alle 28 Buchstaben – diesmal **durcheinander** und **ohne Hilfe**: Auf den Karten steht nur der Buchstabe.

1. Sag den Namen des Buchstabens laut.
2. Tippe die Karte an: Sie dreht sich um, hinten stehen der Name und ein Knopf zum Anhören.
3. Stimmt es? Dann weiter zur nächsten Karte.

Mit „Gemischt“ bekommst du jederzeit eine neue Reihenfolge, mit „Selbst prüfen“ gehst du alle Karten nacheinander durch.`;

// Kurs 1 „Das arabische Alphabet“: alle 28 Buchstaben, ihre Formen, ähnliche
// Laute, die kurzen Vokale, Sukun und Shadda und die besonderen Buchstaben.
// Umschrift wie in src/shared/arabic-letters.ts (deutschfreundlich: dsch, ch,
// sch, dh, th, gh; Punkte für die „schweren“ Laute ṣ ḍ ṭ ẓ ḥ; ʿ für ʿAin).
// Vor der Veröffentlichung von einem qualifizierten Lehrer prüfen lassen.

// Frühere Fassungen aus den Startdaten: Steht in der Datenbank noch genau
// dieser Text (also unverändert), darf der Seed ihn durch die neue Fassung
// ersetzen. Von Lehrern geänderte Texte bleiben unangetastet.
const legacyKurzeVokale = `# Die kurzen Vokale

Kurze Vokale werden als kleine Zeichen über oder unter den Buchstaben geschrieben:

- **Fatha** – ein Strich darüber, gesprochen „a“: بَ
- **Kasra** – ein Strich darunter, gesprochen „i“: بِ
- **Damma** – ein kleines Wāw darüber, gesprochen „u“: بُ`;
const legacySukunUndShadda = `# Sukun und Shadda

*Entwurf – diese Lektion ist noch nicht veröffentlicht.*

Das Sukun ْ zeigt, dass ein Buchstabe keinen Vokal hat. Die Shadda ّ verdoppelt einen Buchstaben.`;

const legacySchrift = `# Schrift und Leserichtung

Arabisch wird **von rechts nach links** geschrieben und gelesen. Das Alphabet hat 28 Buchstaben, die meisten davon werden innerhalb eines Wortes miteinander verbunden.

Ein Beispiel ist das Wort كِتَاب (*kitāb*, „Buch“).

## Was du in diesem Kurs lernst

- die Formen der Buchstaben
- die kurzen Vokalzeichen (Harakat)
- erste Silben und Wörter`;
const schriftWithLettersAbove = `# Schrift und Leserichtung

Arabisch wird **von rechts nach links** geschrieben und gelesen. Das Alphabet hat 28 Buchstaben, die meisten davon werden innerhalb eines Wortes miteinander verbunden.

Ein Beispiel ist das Wort كِتَاب (*kitāb*, „Buch“).

## Was du in diesem Kurs lernst

- alle 28 Buchstaben (in der Buchstaben-Übersicht oben)
- die Formen der Buchstaben
- die kurzen Vokalzeichen (Harakat)
- erste Silben und Wörter`;
/** Fassung bis 01.12.2026 (ohne Hinweis auf die Buchstabenseiten). */
const schriftOhneInfoHinweis = `# Schrift und Leserichtung

Arabisch wird **von rechts nach links** geschrieben und gelesen. Das Alphabet hat 28 Buchstaben, die meisten davon werden innerhalb eines Wortes miteinander verbunden.

Ein Beispiel ist das Wort كِتَاب (*kitāb*, „Buch“).

## Was du in diesem Kurs lernst

- alle 28 Buchstaben – antippen und anhören in der Buchstaben-Übersicht
- die Formen der Buchstaben
- die kurzen Vokalzeichen (Harakat)
- erste Silben und Wörter`;
const schriftContent = `# Schrift und Leserichtung

Arabisch wird **von rechts nach links** geschrieben und gelesen. Das Alphabet hat 28 Buchstaben, die meisten davon werden innerhalb eines Wortes miteinander verbunden.

Ein Beispiel ist das Wort كِتَاب (*kitāb*, „Buch“).

> **Tipp:** In der [Buchstaben-Übersicht](#buchstaben) weiter unten hat jeder Buchstabe ein **ⓘ**. Tippe darauf, und du bekommst Infos zu diesem Buchstaben – zum Beispiel, wo im Mund oder Rachen sein Laut entsteht (**Makhārij al-Ḥurūf**), wie du ihn sprichst und womit man ihn leicht verwechselt.

## Was du in diesem Kurs lernst

- alle 28 Buchstaben – antippen und anhören in der Buchstaben-Übersicht
- die Formen der Buchstaben
- die kurzen Vokalzeichen (Harakat)
- erste Silben und Wörter`;
/** Früherer Text von „Buchstaben an verschiedenen Stellen“ (vor der Formen-Tabelle). */
const verbindenBisher = `Arabisch wird – auch gedruckt – fast immer **verbunden** geschrieben. Jeder Buchstabe kann deshalb bis zu **vier Formen** haben:

| Form | wann? | Beispiel ب |
|---|---|---|
| allein | steht für sich | ب |
| am Anfang | nur nach links verbunden | بـ |
| in der Mitte | nach beiden Seiten verbunden | ـبـ |
| am Ende | nur nach rechts verbunden | ـب |

## Die Grundregel

- Die meisten Buchstaben verlieren am Anfang und in der Mitte ihren „Schwanz“ oder Bogen: ن → نـ, ي → يـ, ع → عـ.
- Die Punkte bleiben immer erhalten – sie sind das wichtigste Erkennungszeichen.

## Die sechs Einzelgänger

**ا د ذ ر ز و** verbinden sich nie nach links. Nach ihnen beginnt das Wort neu – der nächste Buchstabe steht in seiner **Anfangsform**:

- دَرَسَ = د + ر + سَ → die ersten beiden stehen frei.
- وَلَد (*walad*, „Junge“): و steht frei, dann لَد verbunden.

## Lesetipp

Suche im Wort zuerst die **Punkte**, dann die **Grundform**. So erkennst du auch verbundene Buchstaben schnell:

- بَيْت (*bait*, „Haus“) – ب am Anfang, ي in der Mitte, ت am Ende.
- قَلَم (*qalam*, „Stift“) – ق, ل, م.`;

// ```buchstaben-formen``` = Karten aller 28 Buchstaben in ihren Stellungen
// (LetterFormsGrid, eingefügt von der Markdown-Komponente).
const verbindenContent = `## Alle Buchstaben in ihren Stellungen

Hier siehst du jeden Buchstaben so, wie er **am Anfang**, **in der Mitte** und **am Ende** eines Wortes aussieht. Der Strich ـ zeigt, wo der Buchstabe mit seinem Nachbarn verbunden ist.

\`\`\`buchstaben-formen
\`\`\`

${verbindenBisher}`;

const kurzeVokaleBisher = `Bisher hast du nur Buchstaben gesehen – fast alle sind **Konsonanten**. Die kurzen Vokale a, i, u werden als kleine Zeichen (**Harakat**, Einzahl Ḥaraka) über oder unter den Buchstaben geschrieben:

| Zeichen | Name | Lage | Laut | Beispiel |
|---|---|---|---|---|
| ـَ | **Fatḥa** | ein Strich darüber | a | بَ *ba* |
| ـِ | **Kasra** | ein Strich darunter | i | بِ *bi* |
| ـُ | **Ḍamma** | ein kleines Wāw darüber | u | بُ *bu* |

## So liest du eine Silbe

Erst den Buchstaben, dann sofort den Vokal – ohne Pause: ب + ـَ = **ba**.

- دَ *da* · دِ *di* · دُ *du*
- عَ *ʿa* · عِ *ʿi* · عُ *ʿu*
- قَ *qa* · قِ *qi* · قُ *qu*

## Bei den schweren Lauten

Nach ص ض ط ظ (und meist auch nach خ غ ق) klingt das Fatḥa dunkler, fast wie ein „o“: صَ, طَ, قَ. Bleib trotzdem beim Vokal **a** – nur die Färbung ändert sich.

## Ganze Wörter

Mit Vokalen kannst du schon Wörter lesen. Lies Silbe für Silbe:

- كَ-تَ-بَ → كَتَبَ *kataba* „er schrieb“
- دَ-خَ-لَ → دَخَلَ *dachala* „er trat ein“
- سَ-مِ-عَ → سَمِعَ *samiʿa* „er hörte“`;

/** Früherer Text von „Die kurzen Vokale: Einführung“ (Tabelle nur mit ب, ohne Ton). */
const kurzeVokaleEinfuehrungBisher = `Bisher hast du nur Buchstaben gesehen – fast alle sind **Konsonanten**. Die kurzen Vokale a, i, u werden als kleine Zeichen (**Harakat**, Einzahl Ḥaraka) über oder unter den Buchstaben geschrieben:

| Zeichen | Name | Lage | Laut | Beispiel |
|---|---|---|---|---|
| ـَ | **Fatḥa** | ein Strich darüber | a | بَ *ba* |
| ـِ | **Kasra** | ein Strich darunter | i | بِ *bi* |
| ـُ | **Ḍamma** | ein kleines Wāw darüber | u | بُ *bu* |

Merke dir: **Fatḥa oben = a**, **Kasra unten = i**, **Ḍamma (kleines Wāw) oben = u**.

In der nächsten Lektion setzt du die Harakat an alle Buchstaben.`;

// ```harakat-tabelle``` = Tabelle der kurzen Vokale mit Beispielen (Bā, Wāw,
// Yā) zum Anhören (HarakatTable, eingefügt von der Markdown-Komponente).
const kurzeVokaleEinfuehrung = `Bisher hast du nur Buchstaben gesehen – fast alle sind **Konsonanten**. Die kurzen Vokale a, i, u werden als kleine Zeichen (**Harakat**, Einzahl Ḥaraka) über oder unter den Buchstaben geschrieben. Tippe die Beispiele an, um sie zu hören:

\`\`\`harakat-tabelle
\`\`\`

Merke dir: **Fatḥa oben = a**, **Kasra unten = i**, **Ḍamma (kleines Wāw) oben = u**.

In der nächsten Lektion setzt du die Harakat an alle Buchstaben.`;

// Seit 25.11.2026: „Die Harakat an den Buchstaben“ (frühere Lektion 6) ist in
// diese Lektion eingegangen – Silben lesen und erste Wörter.
const kurzeVokaleContent = `Bisher hast du nur Buchstaben gesehen – fast alle sind **Konsonanten**. Die kurzen Vokale a, i, u werden als kleine Zeichen (**Harakat**, Einzahl Ḥaraka) über oder unter den Buchstaben geschrieben. Tippe die Beispiele an, um sie zu hören:

\`\`\`harakat-tabelle
\`\`\`

Merke dir: **Fatḥa oben = a**, **Kasra unten = i**, **Ḍamma (kleines Wāw) oben = u**.

## So liest du eine Silbe

Erst den Buchstaben, dann sofort den Vokal – ohne Pause: ب + ـَ = **ba**.

- دَ *da* · دِ *di* · دُ *du*
- عَ *ʿa* · عِ *ʿi* · عُ *ʿu*
- قَ *qa* · قِ *qi* · قُ *qu*

## Ganze Wörter

Mit Vokalen kannst du schon Wörter lesen. Lies Silbe für Silbe:

- كَ-تَ-بَ → كَتَبَ *kataba* „er schrieb“
- دَ-خَ-لَ → دَخَلَ *dachala* „er trat ein“
- سَ-مِ-عَ → سَمِعَ *samiʿa* „er hörte“`;

// Seit 28.11.2026 mit den Wort-Tafeln der früheren Lektion „Lesetraining:
// kurze Vokale“ – und deren Hinweisen zum Üben mit einer Lesetafel.
const kurzeVokaleContentMitTafeln = `${kurzeVokaleContent}

## So übst du mit einer Lesetafel

1. Lies jede Karte **laut** – erst danach antippen und mit der Aufnahme vergleichen.
2. Mit **„Quiz“** gehst du Karte für Karte durch und merkst dir, was du noch üben willst.

Farben auf den Tafeln: **rot = a** (Fatḥa), **grün = i** (Kasra), **blau = u** (Ḍamma).`;

// Lektion „Ähnliche Laute unterscheiden“: seit 25.11.2026 mit Paaren zum
// Anhören (Block laute-vergleich) statt einer reinen Text-Tabelle.
const aehnlicheLauteBisher = `Einige Laute klingen für deutsche Ohren fast gleich – im Arabischen ändern sie aber die Bedeutung eines Wortes. Höre genau hin und sprich laut nach.

| leicht | schwer / tief | Unterschied |
|---|---|---|
| س s | ص ṣ | ص mit zurückgezogener Zunge, dunkel |
| ت t | ط ṭ | ط dunkel und voll |
| د d | ض ḍ | ض dunkel und voll |
| ذ dh | ظ ẓ | ظ dunkel und voll |
| ك k | ق q | ق ganz hinten am Zäpfchen |
| ه h | ح ḥ | ح kräftig gehaucht aus der Rachenmitte |

Außerdem:

- **ح ḥ – خ ch:** ح ist gehaucht, خ ist gerieben wie in „Bach“.
- **ذ dh – ز z:** ذ wie im englischen „this“, ز wie in „Sonne“.
- **ع ʿ:** ein eigener, gepresster Kehllaut – nicht einfach weglassen!

## Übungstipp

Sprich die Paare abwechselnd: s – ṣ, s – ṣ … Lege dabei eine Hand an den Hals: Bei den schweren Lauten spürst du, wie die Zungenwurzel nach hinten geht.`;
// Fassung bis 26.11.2026 (ohne Hinweis auf die Makhārij in Lektion 1).
const aehnlicheLauteMitPaarenBisher = `Einige Laute klingen für deutsche Ohren fast gleich – im Arabischen ändern sie aber die Bedeutung eines Wortes. Höre genau hin und sprich laut nach.

Tippe die Silben an und vergleiche sie paarweise:

\`\`\`laute-vergleich
\`\`\`

Außerdem: **ع ʿ** ist ein eigener, gepresster Kehllaut – nicht einfach weglassen!

## Übungstipp

Sprich die Paare abwechselnd: s – ṣ, s – ṣ … Lege dabei eine Hand an den Hals: Bei den schweren Lauten spürst du, wie die Zungenwurzel nach hinten geht.`;
// Fassung bis 01.12.2026 (mit dem Satz zum ع).
const aehnlicheLauteMitAinHinweis = `Einige Laute klingen für deutsche Ohren fast gleich – im Arabischen ändern sie aber die Bedeutung eines Wortes. Höre genau hin und sprich laut nach.

Tippe die Silben an und vergleiche sie paarweise:

\`\`\`laute-vergleich
\`\`\`

> **Unsicher, wie man sie unterschiedlich ausspricht?** In [Lektion 1](/bereiche/arabisch-lesen/das-arabische-alphabet/schrift-und-leserichtung#buchstaben) kannst du bei jedem Buchstaben auf ⓘ tippen. Die Zeichnung „Wo entsteht der Laut?“ (*Makhārij al-Ḥurūf*) zeigt dort, wo im Mund oder Rachen er gebildet wird.

Außerdem: **ع ʿ** ist ein eigener, gepresster Kehllaut – nicht einfach weglassen!

## Übungstipp

Sprich die Paare abwechselnd: s – ṣ, s – ṣ … Lege dabei eine Hand an den Hals: Bei den schweren Lauten spürst du, wie die Zungenwurzel nach hinten geht.`;
const aehnlicheLauteContent = `Einige Laute klingen für deutsche Ohren fast gleich – im Arabischen ändern sie aber die Bedeutung eines Wortes. Höre genau hin und sprich laut nach.

Tippe die Silben an und vergleiche sie paarweise:

\`\`\`laute-vergleich
\`\`\`

> **Unsicher, wie man sie unterschiedlich ausspricht?** In [Lektion 1](/bereiche/arabisch-lesen/das-arabische-alphabet/schrift-und-leserichtung#buchstaben) kannst du bei jedem Buchstaben auf ⓘ tippen. Die Zeichnung „Wo entsteht der Laut?“ (*Makhārij al-Ḥurūf*) zeigt dort, wo im Mund oder Rachen er gebildet wird.

## Übungstipp

Sprich die Paare abwechselnd: s – ṣ, s – ṣ … Lege dabei eine Hand an den Hals: Bei den schweren Lauten spürst du, wie die Zungenwurzel nach hinten geht.`;

// „Das Sukūn“ bis 28.11.2026 (Beispiele als Liste, ohne Ton).
const sukunContentBisher = `Mit Fatḥa, Kasra und Ḍamma kennst du die kurzen Vokale. Jetzt kommt ein Zeichen dazu, das zeigt, wo **kein** Vokal folgt.

## Das Sukūn ـْ – „kein Vokal“

Ein kleiner Kreis über dem Buchstaben zeigt: Hier folgt **kein** Vokal. Der Buchstabe schließt die vorige Silbe ab.

- مِنْ *min* „von“ – م mit i, dann ن ohne Vokal
- قُلْ *qul* „sag!“
- لَمْ *lam* „nicht“ (in der Vergangenheit)
- بَلْ *bal* „vielmehr“`;

// Fassung mit Wörter-Tabelle (Block „woerter“), nur am 28.11.2026.
const sukunContentMitTabelle = `Mit Fatḥa, Kasra und Ḍamma kennst du die kurzen Vokale. Jetzt kommt ein Zeichen dazu, das zeigt, wo **kein** Vokal folgt.

## Das Sukūn ـْ – „kein Vokal“

Ein kleiner Kreis über dem Buchstaben zeigt: Hier folgt **kein** Vokal. Der Buchstabe schließt die vorige Silbe ab. In مِنْ *min* hat م ein i, danach folgt ن ohne Vokal.

## Wörter zum Anhören

Tippe die Wörter an und sprich sie nach – danach kommt die Übung.

\`\`\`woerter
مِنْ | min | von
عَنْ | ʿan | über, von … weg
لَمْ | lam | nicht (in der Vergangenheit)
قُلْ | qul | sag!
هَلْ | hal | Fragewort (ob …?)
بَلْ | bal | vielmehr
كَمْ | kam | wie viel?
قَدْ | qad | schon, bereits
\`\`\``;

// „Die Shadda“ bis 28.11.2026 (Beispiele als Liste, ohne Ton).
const shaddaContentBisher = `Mit dem Sukūn kennst du Buchstaben ohne Vokal. Die Shadda baut darauf auf – mit ihr kannst du fast jedes Wort lesen.

## Die Shadda ـّ – „doppelt“

Die Shadda sieht aus wie ein kleines „w“. Der Buchstabe wird **doppelt** gesprochen: einmal ohne Vokal am Ende der vorigen Silbe, einmal mit Vokal am Anfang der nächsten.

- رَبَّ *rabba* = رَبْ + بَ
- إِنَّ *inna* „wahrlich“ = إِنْ + نَ
- ثُمَّ *thumma* „dann“ = ثُمْ + مَ

Der Vokal steht **über** der Shadda (Fatḥa, Ḍamma) oder **unter** dem Buchstaben (Kasra): بَّ · بُّ · بِّ.

## Lesetipp

Halte den doppelten Buchstaben einen Moment länger – wie in „Ballon“ im Vergleich zu „Ball“.`;

// Fassung mit Wörter-Tabelle (Block „woerter“), nur am 28.11.2026.
const shaddaContentMitTabelle = `Mit dem Sukūn kennst du Buchstaben ohne Vokal. Die Shadda baut darauf auf – mit ihr kannst du fast jedes Wort lesen.

## Die Shadda ـّ – „doppelt“

Die Shadda sieht aus wie ein kleines „w“. Der Buchstabe wird **doppelt** gesprochen: einmal ohne Vokal am Ende der vorigen Silbe, einmal mit Vokal am Anfang der nächsten.

- رَبَّ *rabba* = رَبْ + بَ
- إِنَّ *inna* = إِنْ + نَ
- ثُمَّ *thumma* = ثُمْ + مَ

Der Vokal steht **über** der Shadda (Fatḥa, Ḍamma) oder **unter** dem Buchstaben (Kasra): بَّ · بُّ · بِّ.

## Wörter zum Anhören

Tippe die Wörter an und sprich sie nach – achte darauf, den doppelten Buchstaben zu halten.

\`\`\`woerter
رَبَّ | rabba | Herr (Rabb)
ثُمَّ | thumma | dann
إِنَّ | inna | wahrlich
عَلَّمَ | ʿallama | er lehrte
كَسَّرَ | kassara | er zerbrach
قَدَّمَ | qaddama | er stellte vor
\`\`\`

## Lesetipp

Halte den doppelten Buchstaben einen Moment länger – wie in „Ballon“ im Vergleich zu „Ball“.`;

/** Karte einer Sukūn-Lesetafel: erst getrennt (Teile), dann das ganze Wort. */
function sukunCard(
  text: string,
  transliteration: string,
  meaning: string,
  parts: string[],
) {
  return { text, transliteration, meaning, parts };
}

// Seit 28.11.2026: Die Wörter stehen als Lesetafel (getrennt → zusammen) in
// der ersten Übung – hier nur der Hinweis darauf.
const sukunContent = `Mit Fatḥa, Kasra und Ḍamma kennst du die kurzen Vokale. Jetzt kommt ein Zeichen dazu, das zeigt, wo **kein** Vokal folgt.

## Das Sukūn ـْ – „kein Vokal“

Ein kleiner Kreis über dem Buchstaben zeigt: Hier folgt **kein** Vokal. Der Buchstabe schließt die vorige Silbe ab. In مِنْ *min* hat م ein i, danach folgt ن ohne Vokal.

In der ersten Lesetafel unten siehst du jedes Wort erst getrennt, dann zusammen. Tippe die Karten an und sprich nach – danach kommt die Übung.`;

const shaddaContent = `Mit dem Sukūn kennst du Buchstaben ohne Vokal. Die Shadda baut darauf auf – mit ihr kannst du fast jedes Wort lesen.

## Die Shadda ـّ – „doppelt“

Die Shadda sieht aus wie ein kleines „w“. Der Buchstabe wird **doppelt** gesprochen: einmal ohne Vokal am Ende der vorigen Silbe, einmal mit Vokal am Anfang der nächsten.

- رَبَّ *rabba* = رَبْ + بَ
- إِنَّ *inna* = إِنْ + نَ
- ثُمَّ *thumma* = ثُمْ + مَ

Der Vokal steht **über** der Shadda (Fatḥa, Ḍamma) oder **unter** dem Buchstaben (Kasra): بَّ · بُّ · بِّ.

In der ersten Lesetafel unten kannst du Wörter mit Shadda anhören und nachsprechen – danach kommt die Übung.

## Lesetipp

Halte den doppelten Buchstaben einen Moment länger – wie in „Ballon“ im Vergleich zu „Ball“.`;

// Gemeinsamer Text von „Sukun und Shadda“ (bis 25.11.2026, seitdem zwei Lektionen).
const sukunUndShaddaBisher = `Zwei weitere Zeichen brauchst du, um fast jedes Wort lesen zu können.

## Das Sukūn ـْ – „kein Vokal“

Ein kleiner Kreis über dem Buchstaben zeigt: Hier folgt **kein** Vokal. Der Buchstabe schließt die vorige Silbe ab.

- مِنْ *min* „von“ – م mit i, dann ن ohne Vokal
- قُلْ *qul* „sag!“
- لَمْ *lam* „nicht“ (in der Vergangenheit)
- بَلْ *bal* „vielmehr“

## Die Shadda ـّ – „doppelt“

Die Shadda sieht aus wie ein kleines „w“. Der Buchstabe wird **doppelt** gesprochen: einmal ohne Vokal am Ende der vorigen Silbe, einmal mit Vokal am Anfang der nächsten.

- رَبَّ *rabba* = رَبْ + بَ
- إِنَّ *inna* „wahrlich“ = إِنْ + نَ
- ثُمَّ *thumma* „dann“ = ثُمْ + مَ

Der Vokal steht **über** der Shadda (Fatḥa, Ḍamma) oder **unter** dem Buchstaben (Kasra): بَّ · بُّ · بِّ.

## Lesetipp

Halte den doppelten Buchstaben einen Moment länger – wie in „Ballon“ im Vergleich zu „Ball“.`;

/**
 * Aufgaben der Lektion „Aufgaben zu den Buchstaben“: vier Aufgaben mit je
 * sieben Buchstaben in der Reihenfolge des Alphabets (sehen und hören
 * gemischt, jeder Buchstabe zweimal), zum Schluss alle 28 gemischt. Falsch
 * Beantwortetes wiederholt der Spieler am Ende, bis alles sitzt.
 */
const letterTaskExercises: ExerciseInput[] = [
  ...[0, 1, 2, 3].map((group): ExerciseInput => {
    const letters = arabicLetters.slice(group * 7, group * 7 + 7);
    return {
      title: `Buchstaben ${group * 7 + 1}–${group * 7 + 7}: ${letters
        .map((letter) => letter.char)
        .join(" ")}`,
      type: "LETTER_RECOGNITION",
      data: {
        letters: letters.map((letter) => letter.id),
        mode: "MIXED",
        allForms: false,
        questionCount: 14,
      },
    };
  }),
  {
    title: "Alle 28 Buchstaben",
    type: "LETTER_RECOGNITION",
    data: {
      letters: arabicLetters.map((letter) => letter.id),
      mode: "FORM_TO_NAME",
      allForms: false,
      questionCount: 20,
    },
  },
];

// Die früheren Buchstaben-Lektionen (je 3–5 Buchstaben). Seit die Buchstaben
// in der Übersicht oben gelernt werden, sind sie keine eigenen Lektionen mehr:
// Ihre Übungen und Quizfragen sammelt „Aufgaben zu den Buchstaben“.
const letterGroupLessons: SeedLesson[] = [
  {
    slug: "alif-ba-ta-tha",
    title: "Die ersten Buchstaben: Alif, Bā, Tā, Thā",
    published: true,
    freePreview: false,
    content: `# Alif, Bā, Tā, Thā

Die Buchstaben ب, ت und ث haben dieselbe Grundform. Sie unterscheiden sich nur durch ihre Punkte:

| Buchstabe | Name | Punkte |
|---|---|---|
| ب | Bā | ein Punkt unten |
| ت | Tā | zwei Punkte oben |
| ث | Thā | drei Punkte oben |

Das Alif ا ist ein senkrechter Strich und wird nicht mit dem folgenden Buchstaben verbunden.`,
    quiz: {
      title: "Quiz: Alif, Bā, Tā, Thā",
      questions: [
        {
          id: "punkt-unten",
          prompt: "Welcher Buchstabe hat einen Punkt unten?",
          options: [
            { id: "a", text: "ب" },
            { id: "b", text: "ت" },
            { id: "c", text: "ث" },
          ],
          correctOptionId: "a",
          explanation:
            "Bā ب hat einen Punkt unten, Tā ت zwei Punkte oben, Thā ث drei Punkte oben.",
        },
        {
          id: "tha-punkte",
          prompt: "Wie viele Punkte hat ث?",
          options: [
            { id: "a", text: "einen" },
            { id: "b", text: "zwei" },
            { id: "c", text: "drei" },
          ],
          correctOptionId: "c",
          explanation: "",
        },
        {
          id: "alif",
          prompt: "Womit verbindet sich das Alif ا nach links?",
          options: [
            { id: "a", text: "mit keinem Buchstaben" },
            { id: "b", text: "mit jedem Buchstaben" },
            { id: "c", text: "nur mit ب" },
          ],
          correctOptionId: "a",
          explanation:
            "Alif gehört zu den sechs Buchstaben, die sich nie mit dem folgenden verbinden.",
        },
      ],
    },
    exercises: [
      {
        title: "Alif, Bā, Tā, Thā erkennen",
        type: "LETTER_RECOGNITION",
        data: {
          letters: ["alif", "ba", "ta", "tha"],
          mode: "FORM_TO_NAME",
          allForms: false,
          questionCount: 8,
        },
      },
      {
        title: "Hören: Bā, Tā, Thā",
        type: "LETTER_RECOGNITION",
        data: {
          letters: ["ba", "ta", "tha"],
          mode: "SOUND_TO_LETTER",
          allForms: false,
          questionCount: 6,
        },
      },
    ],
  },

  // ── Neue Buchstaben ────────────────────────────────────────────────────
  {
    slug: "dschim-ha-cha",
    title: "Dschīm, Ḥā, Chā",
    published: true,
    freePreview: false,
    content: `Diese drei Buchstaben haben dieselbe Grundform – einen „Haken“ mit einem Bogen darunter. Wieder entscheiden die **Punkte**:

| Buchstabe | Name | Punkt | Aussprache |
|---|---|---|---|
| ج | Dschīm | ein Punkt **im** Bogen | dsch wie in „Dschungel“ |
| ح | Ḥā | kein Punkt | kräftiges, gehauchtes h aus der Rachenmitte |
| خ | Chā | ein Punkt **über** dem Haken | ch wie in „Bach“ |

## Das Ḥā richtig sprechen

Das ح gibt es im Deutschen nicht. Hauche kräftig, als wolltest du eine Brille anhauchen, und spanne dabei die Kehle leicht an. Es ist **nicht** das weiche h aus „Haus“ – das kommt später als ه.

## Die Formen

Alle drei verbinden sich nach beiden Seiten. Am Wortanfang und in der Mitte fällt der Bogen weg:

| allein | am Anfang | in der Mitte | am Ende |
|---|---|---|---|
| ج | جـ | ـجـ | ـج |
| ح | حـ | ـحـ | ـح |
| خ | خـ | ـخـ | ـخ |

**Merke:** Punkt im Bauch → Dschīm, kein Punkt → Ḥā, Punkt auf dem Kopf → Chā.`,
    quiz: {
      title: "Quiz: Dschīm, Ḥā, Chā",
      questions: [
        {
          id: "punkt-oben",
          prompt: "Welcher Buchstabe hat einen Punkt oben?",
          options: [
            { id: "a", text: "ج" },
            { id: "b", text: "ح" },
            { id: "c", text: "خ" },
          ],
          correctOptionId: "c",
          explanation: "Chā خ hat den Punkt oben, Dschīm ج unten im Bogen.",
        },
        {
          id: "ohne-punkt",
          prompt: "Welcher dieser Buchstaben hat gar keinen Punkt?",
          options: [
            { id: "a", text: "ج" },
            { id: "b", text: "ح" },
            { id: "c", text: "خ" },
          ],
          correctOptionId: "b",
          explanation: "",
        },
        {
          id: "bach",
          prompt: "Welcher Buchstabe klingt wie „ch“ in „Bach“?",
          options: [
            { id: "a", text: "Dschīm ج" },
            { id: "b", text: "Ḥā ح" },
            { id: "c", text: "Chā خ" },
          ],
          correctOptionId: "c",
          explanation: "",
        },
      ],
    },
    exercises: [
      {
        title: "Dschīm, Ḥā, Chā erkennen",
        type: "LETTER_RECOGNITION",
        data: {
          letters: ["jim", "hha", "kha"],
          mode: "FORM_TO_NAME",
          allForms: false,
          questionCount: 6,
        },
      },
      {
        title: "Hören: Dschīm, Ḥā, Chā",
        type: "LETTER_RECOGNITION",
        data: {
          letters: ["jim", "hha", "kha"],
          mode: "SOUND_TO_LETTER",
          allForms: false,
          questionCount: 6,
        },
      },
      {
        title: "Wiederholung: die ersten sieben Buchstaben",
        type: "LETTER_RECOGNITION",
        data: {
          letters: ["alif", "ba", "ta", "tha", "jim", "hha", "kha"],
          mode: "FORM_TO_NAME",
          allForms: false,
          questionCount: 10,
        },
      },
    ],
  },
  {
    slug: "dal-dhal-ra-zay",
    title: "Dāl, Dhāl, Rā, Zāy",
    published: true,
    freePreview: false,
    content: `Hier lernst du zwei Buchstaben-**Paare**. Innerhalb eines Paares unterscheidet nur ein Punkt:

| Buchstabe | Name | Aussprache |
|---|---|---|
| د | Dāl | d wie in „Dach“ |
| ذ | Dhāl | stimmhaftes th wie im englischen „this“ |
| ر | Rā | gerolltes Zungenspitzen-r |
| ز | Zāy | stimmhaftes s wie in „Sonne“ |

- د und ذ sind ein kleiner **Winkel** – ذ hat einen Punkt darüber.
- ر und ز sind ein **Bogen nach unten** – ز hat einen Punkt darüber.

## Wichtig: Diese vier verbinden sich nicht nach links

Wie das Alif ا verbinden sich د ذ ر ز **nur mit dem Buchstaben davor** (rechts), aber **nie mit dem danach** (links). Deshalb entstehen in Wörtern kleine Lücken:

- دَرَسَ (*darasa*, „er lernte“): د und ر stehen frei, erst س ist wieder verbunden.

Bisher kennst du damit **fünf** dieser „Einzelgänger“: ا د ذ ر ز. Der sechste, و, kommt später.

| allein | am Ende (verbunden) |
|---|---|
| د | ـد |
| ذ | ـذ |
| ر | ـر |
| ز | ـز |`,
    quiz: {
      title: "Quiz: Dāl, Dhāl, Rā, Zāy",
      questions: [
        {
          id: "paar",
          prompt: "Welcher Buchstabe ist ein Rā mit Punkt?",
          options: [
            { id: "a", text: "ز" },
            { id: "b", text: "ذ" },
            { id: "c", text: "د" },
          ],
          correctOptionId: "a",
          explanation: "ز (Zāy) ist ein ر mit einem Punkt darüber.",
        },
        {
          id: "this",
          prompt: "Welcher Buchstabe klingt wie „th“ im englischen „this“?",
          options: [
            { id: "a", text: "د" },
            { id: "b", text: "ذ" },
            { id: "c", text: "ث" },
          ],
          correctOptionId: "b",
          explanation:
            "ذ (Dhāl) ist stimmhaft wie in „this“. ث (Thā) ist stimmlos wie in „think“.",
        },
        {
          id: "verbinden",
          prompt: "Was gilt für د ذ ر ز?",
          options: [
            {
              id: "a",
              text: "Sie verbinden sich nie mit dem folgenden Buchstaben.",
            },
            { id: "b", text: "Sie verbinden sich nach beiden Seiten." },
            { id: "c", text: "Sie stehen immer am Wortende." },
          ],
          correctOptionId: "a",
          explanation: "",
        },
      ],
    },
    exercises: [
      {
        title: "Dāl, Dhāl, Rā, Zāy erkennen",
        type: "LETTER_RECOGNITION",
        data: {
          letters: ["dal", "dhal", "ra", "zay"],
          mode: "FORM_TO_NAME",
          allForms: false,
          questionCount: 8,
        },
      },
      {
        title: "Hören: Dāl, Dhāl, Rā, Zāy",
        type: "LETTER_RECOGNITION",
        data: {
          letters: ["dal", "dhal", "ra", "zay"],
          mode: "SOUND_TO_LETTER",
          allForms: false,
          questionCount: 8,
        },
      },
    ],
  },
  {
    slug: "sin-schin-sad-dad",
    title: "Sīn, Schīn, Ṣād, Ḍād",
    published: true,
    freePreview: false,
    content: `Wieder zwei Paare:

| Buchstabe | Name | Aussprache |
|---|---|---|
| س | Sīn | stimmloses s wie in „Haus“ |
| ش | Schīn | sch wie in „Schule“ |
| ص | Ṣād | dumpfes, „schweres“ s |
| ض | Ḍād | dumpfes, „schweres“ d |

- س hat drei kleine **Zacken**, ش zusätzlich **drei Punkte** darüber.
- ص und ض haben eine **Schlaufe** – ض mit einem Punkt darüber.

## „Schwere“ Laute

ص und ض gehören zu den **emphatischen** (schweren) Lauten. Die Zungenwurzel wird dabei nach hinten gezogen, der Mund wird runder – der Laut klingt dunkler und voller. Vergleiche:

- س – leicht, hell: **s**
- ص – schwer, dunkel: **ṣ**

Ḍād ض gilt als typischster Laut des Arabischen – Arabisch heißt deshalb auch „die Sprache des Ḍād“.

| allein | am Anfang | in der Mitte | am Ende |
|---|---|---|---|
| س | سـ | ـسـ | ـس |
| ش | شـ | ـشـ | ـش |
| ص | صـ | ـصـ | ـص |
| ض | ضـ | ـضـ | ـض |`,
    quiz: {
      title: "Quiz: Sīn, Schīn, Ṣād, Ḍād",
      questions: [
        {
          id: "drei-punkte",
          prompt: "Welcher Buchstabe hat drei Punkte?",
          options: [
            { id: "a", text: "س" },
            { id: "b", text: "ش" },
            { id: "c", text: "ص" },
          ],
          correctOptionId: "b",
          explanation: "ش (Schīn) = س mit drei Punkten.",
        },
        {
          id: "schwer",
          prompt: "Welcher Buchstabe ist das „schwere“ s?",
          options: [
            { id: "a", text: "س" },
            { id: "b", text: "ص" },
            { id: "c", text: "ز" },
          ],
          correctOptionId: "b",
          explanation: "",
        },
        {
          id: "dad",
          prompt: "Wie unterscheidet sich ض von ص?",
          options: [
            { id: "a", text: "durch einen Punkt darüber" },
            { id: "b", text: "durch drei Punkte darunter" },
            { id: "c", text: "gar nicht" },
          ],
          correctOptionId: "a",
          explanation: "",
        },
      ],
    },
    exercises: [
      {
        title: "Sīn, Schīn, Ṣād, Ḍād erkennen",
        type: "LETTER_RECOGNITION",
        data: {
          letters: ["sin", "shin", "sad", "dad"],
          mode: "FORM_TO_NAME",
          allForms: false,
          questionCount: 8,
        },
      },
      {
        title: "Hören: Sīn, Schīn, Ṣād, Ḍād",
        type: "LETTER_RECOGNITION",
        data: {
          letters: ["sin", "shin", "sad", "dad"],
          mode: "SOUND_TO_LETTER",
          allForms: false,
          questionCount: 8,
        },
      },
    ],
  },
  {
    slug: "ta-za-ain-ghain",
    title: "Ṭā, Ẓā, ʿAin, Ghain",
    published: true,
    freePreview: false,
    content: `| Buchstabe | Name | Aussprache |
|---|---|---|
| ط | Ṭā | dumpfes, „schweres“ t |
| ظ | Ẓā | dumpfes, „schweres“ stimmhaftes th |
| ع | ʿAin | gepresster Laut aus der Kehle |
| غ | Ghain | geriebenes Zäpfchen-r wie in „Rabe“ |

- ط und ظ haben eine Schlaufe mit einem **senkrechten Strich** – ظ mit Punkt.
- ع und غ sehen aus wie ein offenes „c“ mit Schwanz – غ mit Punkt.

## Das ʿAin

Für ع gibt es im Deutschen keinen Laut. Presse die Kehle zusammen, als würdest du etwas Schweres heben, und lass dabei einen Vokal klingen. In der Umschrift steht dafür ein kleines ʿ.

## Formen von ʿAin und Ghain

Diese beiden verändern sich in der Wortmitte am stärksten:

| allein | am Anfang | in der Mitte | am Ende |
|---|---|---|---|
| ع | عـ | ـعـ | ـع |
| غ | غـ | ـغـ | ـغ |
| ط | طـ | ـطـ | ـط |
| ظ | ظـ | ـظـ | ـظ |

Damit kennst du alle **emphatischen** Laute: ص ض ط ظ.`,
    quiz: {
      title: "Quiz: Ṭā, Ẓā, ʿAin, Ghain",
      questions: [
        {
          id: "schweres-t",
          prompt: "Welcher Buchstabe ist das „schwere“ t?",
          options: [
            { id: "a", text: "ت" },
            { id: "b", text: "ط" },
            { id: "c", text: "ث" },
          ],
          correctOptionId: "b",
          explanation: "ط (Ṭā) ist emphatisch, ت (Tā) ist das leichte t.",
        },
        {
          id: "ghain",
          prompt: "Welcher Buchstabe klingt wie ein geriebenes r?",
          options: [
            { id: "a", text: "ع" },
            { id: "b", text: "غ" },
            { id: "c", text: "ر" },
          ],
          correctOptionId: "b",
          explanation: "",
        },
        {
          id: "emphatisch",
          prompt: "Welche Gruppe enthält nur „schwere“ Laute?",
          options: [
            { id: "a", text: "ص ض ط ظ" },
            { id: "b", text: "س ز ت ذ" },
            { id: "c", text: "ع غ ح خ" },
          ],
          correctOptionId: "a",
          explanation: "",
        },
      ],
    },
    exercises: [
      {
        title: "Ṭā, Ẓā, ʿAin, Ghain erkennen",
        type: "LETTER_RECOGNITION",
        data: {
          letters: ["tta", "zza", "ain", "ghain"],
          mode: "FORM_TO_NAME",
          allForms: false,
          questionCount: 8,
        },
      },
      {
        title: "Hören: Ṭā, Ẓā, ʿAin, Ghain",
        type: "LETTER_RECOGNITION",
        data: {
          letters: ["tta", "zza", "ain", "ghain"],
          mode: "SOUND_TO_LETTER",
          allForms: false,
          questionCount: 8,
        },
      },
    ],
  },
  {
    slug: "fa-qaf-kaf-lam",
    title: "Fā, Qāf, Kāf, Lām",
    published: true,
    freePreview: false,
    content: `| Buchstabe | Name | Aussprache |
|---|---|---|
| ف | Fā | f wie in „Fisch“ |
| ق | Qāf | k ganz hinten am Gaumen (beim Zäpfchen) |
| ك | Kāf | k wie in „Kind“ |
| ل | Lām | l wie in „Licht“ |

- ف und ق haben einen runden **Kopf**: ف mit **einem** Punkt, ق mit **zwei** Punkten. Am Ende ist ق tiefer und runder.
- ك hat am Ende und allein ein kleines Zeichen (wie ein ء) in sich.
- ل ist ein hoher Strich mit Bogen – wie ein Alif mit Haken.

## Qāf und Kāf unterscheiden

Sprich „k“ und „q“ abwechselnd: Beim ك liegt die Zunge vorne am Gaumen, beim ق ganz hinten am Zäpfchen – es klingt tiefer, fast wie ein kurzes Schlucken.

| allein | am Anfang | in der Mitte | am Ende |
|---|---|---|---|
| ف | فـ | ـفـ | ـف |
| ق | قـ | ـقـ | ـق |
| ك | كـ | ـكـ | ـك |
| ل | لـ | ـلـ | ـل |`,
    quiz: {
      title: "Quiz: Fā, Qāf, Kāf, Lām",
      questions: [
        {
          id: "zwei-punkte",
          prompt: "Welcher Buchstabe hat zwei Punkte über dem runden Kopf?",
          options: [
            { id: "a", text: "ف" },
            { id: "b", text: "ق" },
            { id: "c", text: "ت" },
          ],
          correctOptionId: "b",
          explanation: "ق (Qāf) hat zwei Punkte, ف (Fā) einen.",
        },
        {
          id: "hinten",
          prompt: "Welches k wird ganz hinten am Zäpfchen gesprochen?",
          options: [
            { id: "a", text: "ك" },
            { id: "b", text: "ق" },
          ],
          correctOptionId: "b",
          explanation: "",
        },
        {
          id: "lam",
          prompt: "Welcher Buchstabe ist das Lām?",
          options: [
            { id: "a", text: "ا" },
            { id: "b", text: "ل" },
            { id: "c", text: "ك" },
          ],
          correctOptionId: "b",
          explanation: "",
        },
      ],
    },
    exercises: [
      {
        title: "Fā, Qāf, Kāf, Lām erkennen",
        type: "LETTER_RECOGNITION",
        data: {
          letters: ["fa", "qaf", "kaf", "lam"],
          mode: "FORM_TO_NAME",
          allForms: false,
          questionCount: 8,
        },
      },
      {
        title: "Hören: Fā, Qāf, Kāf, Lām",
        type: "LETTER_RECOGNITION",
        data: {
          letters: ["fa", "qaf", "kaf", "lam"],
          mode: "SOUND_TO_LETTER",
          allForms: false,
          questionCount: 8,
        },
      },
    ],
  },
  {
    slug: "mim-nun-ha-waw-ya",
    title: "Mīm, Nūn, Hā, Wāw, Yā",
    published: true,
    freePreview: false,
    content: `Die letzten fünf Buchstaben – danach kennst du alle 28!

| Buchstabe | Name | Aussprache |
|---|---|---|
| م | Mīm | m wie in „Mond“ |
| ن | Nūn | n wie in „Nase“ |
| ه | Hā | h wie in „Haus“ – auch am Wortende hörbar |
| و | Wāw | w wie im englischen „water“; auch langes ū |
| ي | Yā | j wie in „Jahr“; auch langes ī |

## Hā hat viele Gesichter

Das ه sieht in jeder Stellung anders aus:

| allein | am Anfang | in der Mitte | am Ende |
|---|---|---|---|
| ه | هـ | ـهـ | ـه |
| م | مـ | ـمـ | ـم |
| ن | نـ | ـنـ | ـن |
| ي | يـ | ـيـ | ـي |

## Der sechste Einzelgänger

Das Wāw و verbindet sich – wie ا د ذ ر ز – **nicht** mit dem folgenden Buchstaben. Damit kennst du alle sechs: **ا د ذ ر ز و**.

## ه oder ح?

ه ist das weiche, leichte h. ح ist das kräftige, gehauchte ḥ aus der Rachenmitte. Achte bei Wörtern genau darauf – sie verändern die Bedeutung.`,
    quiz: {
      title: "Quiz: Mīm, Nūn, Hā, Wāw, Yā",
      questions: [
        {
          id: "einzelgaenger",
          prompt:
            "Welche Buchstaben verbinden sich nie mit dem folgenden Buchstaben?",
          options: [
            { id: "a", text: "ا د ذ ر ز و" },
            { id: "b", text: "ب ت ث ن ي" },
            { id: "c", text: "ج ح خ ع غ" },
          ],
          correctOptionId: "a",
          explanation: "Diese sechs „Einzelgänger“ solltest du dir gut merken.",
        },
        {
          id: "zwei-punkte-unten",
          prompt: "Welcher Buchstabe hat am Ende zwei Punkte darunter?",
          options: [
            { id: "a", text: "ي" },
            { id: "b", text: "ن" },
            { id: "c", text: "ت" },
          ],
          correctOptionId: "a",
          explanation: "",
        },
        {
          id: "weiches-h",
          prompt: "Welches ist das weiche h wie in „Haus“?",
          options: [
            { id: "a", text: "ح" },
            { id: "b", text: "ه" },
            { id: "c", text: "خ" },
          ],
          correctOptionId: "b",
          explanation: "",
        },
        {
          id: "anzahl",
          prompt: "Wie viele Buchstaben hat das arabische Alphabet?",
          options: [
            { id: "a", text: "26" },
            { id: "b", text: "28" },
            { id: "c", text: "29" },
          ],
          correctOptionId: "b",
          explanation: "Glückwunsch – du kennst jetzt alle 28!",
        },
      ],
    },
    exercises: [
      {
        title: "Mīm, Nūn, Hā, Wāw, Yā erkennen",
        type: "LETTER_RECOGNITION",
        data: {
          letters: ["mim", "nun", "ha", "waw", "ya"],
          mode: "FORM_TO_NAME",
          allForms: false,
          questionCount: 10,
        },
      },
      {
        title: "Hören: Mīm, Nūn, Hā, Wāw, Yā",
        type: "LETTER_RECOGNITION",
        data: {
          letters: ["mim", "nun", "ha", "waw", "ya"],
          mode: "SOUND_TO_LETTER",
          allForms: false,
          questionCount: 10,
        },
      },
      {
        title: "Alle 28 Buchstaben",
        type: "LETTER_RECOGNITION",
        data: {
          letters: [
            "alif",
            "ba",
            "ta",
            "tha",
            "jim",
            "hha",
            "kha",
            "dal",
            "dhal",
            "ra",
            "zay",
            "sin",
            "shin",
            "sad",
            "dad",
            "tta",
            "zza",
            "ain",
            "ghain",
            "fa",
            "qaf",
            "kaf",
            "lam",
            "mim",
            "nun",
            "ha",
            "waw",
            "ya",
          ],
          mode: "FORM_TO_NAME",
          allForms: false,
          questionCount: 20,
        },
      },
    ],
  },
];

/**
 * Lektion „Die kurzen Vokale (Harakat)“ (erste Übung, nach dem Text): je
 * Buchstabe eine Karte mit drei Silben (بَ بِ بُ), jede einzeln mit ihrer
 * Aufnahme aus der Übersicht.
 */
const harakatGrid: ExerciseInput = {
  title: "Lesetafel: Fatḥa, Kasra, Ḍamma an allen Buchstaben",
  type: "READING_GRID",
  data: {
    splitWords: true,
    colorVowels: true,
    // Nur zum Anhören – Abfragen kommen in den Übungen danach.
    hideQuiz: true,
    cards: arabicLetters.map((letter) => ({
      text: basicSyllables(letter.char).join(" "),
      transliteration: basicSyllableTransliterations(letter).join(" "),
    })),
  },
};

export const alphabetLessons: SeedLesson[] = [
  {
    slug: "schrift-und-leserichtung",
    title: "Das Alphabet: Schrift und Leserichtung",
    previousContent: [
      legacySchrift,
      schriftWithLettersAbove,
      schriftOhneInfoHinweis,
    ],
    published: true,
    freePreview: true,
    content: schriftContent,
    quiz: {
      title: "Kurzer Check: Schrift und Leserichtung",
      questions: [
        {
          id: "richtung",
          prompt: "In welche Richtung wird Arabisch gelesen?",
          options: [
            { id: "a", text: "von rechts nach links" },
            { id: "b", text: "von links nach rechts" },
          ],
          correctOptionId: "a",
          explanation:
            "Arabisch wird von rechts nach links geschrieben und gelesen.",
        },
        {
          id: "anzahl",
          prompt: "Wie viele Buchstaben hat das arabische Alphabet?",
          options: [
            { id: "a", text: "26" },
            { id: "b", text: "28" },
            { id: "c", text: "30" },
          ],
          correctOptionId: "b",
          explanation: "",
        },
      ],
    },
    // Übung „Dein erstes Wort: كِتَاب“ am 26.11.2026 auf Wunsch entfernt.
  },
  {
    slug: "alphabet-gemischt",
    title: "Alphabet gemischt",
    published: true,
    freePreview: false,
    content: `Alle 28 Buchstaben – diesmal **durcheinander** und **ohne Hilfe**: Auf den Karten steht nur der Buchstabe.

1. Sag den Namen des Buchstabens laut.
2. Tippe die Karte an: Sie dreht sich um, hinten stehen der Name und ein Knopf zum Anhören.
3. Stimmt es? Dann weiter zur nächsten Karte.

Mit „Gemischt“ bekommst du jederzeit eine neue Reihenfolge, mit „Quiz“ gehst du alle Karten nacheinander durch.`,
    previousContent: [alphabetGemischtBisher],
    exercises: [alphabetGrid],
  },
  {
    slug: "aufgaben-zu-den-buchstaben",
    title: "Aufgaben zu den Buchstaben",
    previousContent: [aufgabenBisher],
    published: true,
    freePreview: false,
    content: `Jetzt prüfst du, ob du die Buchstaben sicher erkennst – **am Aussehen** und **am Klang**. Vier Aufgaben mit je sieben Buchstaben gehen in der Reihenfolge des Alphabets vor, die letzte mischt alle 28. Was du falsch beantwortest, kommt am Ende noch einmal – bis alles sitzt.

Unsicher bei einem Buchstaben? In der Buchstaben-Übersicht findest du über das ⓘ seine Formen, die Aussprache und womit man ihn leicht verwechselt.`,
    quiz: {
      title: "Quiz: Die Buchstaben",
      questions: letterGroupLessons.flatMap((lesson) =>
        (lesson.quiz?.questions ?? []).map((question) => ({
          ...question,
          // Eindeutige Kennung über alle Gruppen hinweg.
          id: `${lesson.slug}-${question.id}`,
        })),
      ),
    },
    exercises: letterTaskExercises,
  },
  {
    slug: "buchstaben-verbinden",
    title: "Buchstaben an verschiedenen Stellen",
    previousContent: [verbindenBisher],
    published: true,
    freePreview: false,
    content: verbindenContent,
    quiz: {
      title: "Quiz: Buchstaben verbinden",
      questions: [
        {
          id: "formen",
          prompt: "Wie viele Formen kann ein Buchstabe höchstens haben?",
          options: [
            { id: "a", text: "zwei" },
            { id: "b", text: "vier" },
            { id: "c", text: "sechs" },
          ],
          correctOptionId: "b",
          explanation: "allein, am Anfang, in der Mitte, am Ende",
        },
        {
          id: "nach-dal",
          prompt: "In welcher Form steht ein Buchstabe direkt nach د?",
          options: [
            { id: "a", text: "in der Anfangsform" },
            { id: "b", text: "in der Mittelform" },
          ],
          correctOptionId: "a",
          explanation:
            "د verbindet sich nicht nach links – danach beginnt die Verbindung neu.",
        },
        {
          id: "erkennen",
          prompt: "Woran erkennst du verbundene Buchstaben am sichersten?",
          options: [
            { id: "a", text: "an den Punkten" },
            { id: "b", text: "an der Länge des Wortes" },
            { id: "c", text: "an der Farbe" },
          ],
          correctOptionId: "a",
          explanation: "",
        },
      ],
    },
    exercises: [
      {
        // Alif am 26.11.2026 dazu (Titel vorher „Formen erkennen: ب bis ز“).
        title: "Formen erkennen: ا bis ز",
        type: "LETTER_RECOGNITION",
        data: {
          letters: [
            "alif",
            "ba",
            "ta",
            "tha",
            "jim",
            "hha",
            "kha",
            "sin",
            "shin",
          ],
          mode: "FORM_TO_NAME",
          allForms: true,
          questionCount: 12,
        },
      },
      {
        title: "Formen erkennen: ص bis ي",
        type: "LETTER_RECOGNITION",
        data: {
          letters: [
            "sad",
            "dad",
            "tta",
            "ain",
            "ghain",
            "fa",
            "qaf",
            "kaf",
            "lam",
            "mim",
            "nun",
            "ha",
            "ya",
          ],
          mode: "FORM_TO_NAME",
          allForms: true,
          questionCount: 15,
        },
      },
    ],
  },
  {
    slug: "kurze-vokale",
    title: "Die kurzen Vokale (Harakat)",
    published: true,
    freePreview: false,
    previousContent: [
      legacyKurzeVokale,
      kurzeVokaleBisher,
      kurzeVokaleEinfuehrungBisher,
      kurzeVokaleEinfuehrung,
      kurzeVokaleContent,
    ],
    content: kurzeVokaleContentMitTafeln,
    // Seit 01.12.2026 ohne Lektions-Quiz (Wunsch des Nutzers).
    exercises: [
      harakatGrid,
      {
        // Seit 01.12.2026 EINE Aufgabe statt vier („Vokale: ا ب ت ث“ …): jeder
        // Buchstabe genau einmal, die Ḥaraka reihum Fatḥa, Kasra, Ḍamma. Die
        // falschen Antworten sind derselbe Buchstabe mit den anderen Vokalen
        // (vowelSiblings). Alif mit Ḥaraka trägt eine Hamza.
        title: "Harakat lesen: alle Buchstaben",
        type: "HARAKAT_READING",
        data: {
          items: [
            { text: "أَ", transliteration: "ʾa" },
            { text: "بِ", transliteration: "bi" },
            { text: "تُ", transliteration: "tu" },
            { text: "ثَ", transliteration: "tha" },
            { text: "جِ", transliteration: "dschi" },
            { text: "حُ", transliteration: "ḥu" },
            { text: "خَ", transliteration: "cha" },
            { text: "دِ", transliteration: "di" },
            { text: "ذُ", transliteration: "dhu" },
            { text: "رَ", transliteration: "ra" },
            { text: "زِ", transliteration: "zi" },
            { text: "سُ", transliteration: "su" },
            { text: "شَ", transliteration: "scha" },
            { text: "صِ", transliteration: "ṣi" },
            { text: "ضُ", transliteration: "ḍu" },
            { text: "طَ", transliteration: "ṭa" },
            { text: "ظِ", transliteration: "ẓi" },
            { text: "عُ", transliteration: "ʿu" },
            { text: "غَ", transliteration: "gha" },
            { text: "فِ", transliteration: "fi" },
            { text: "قُ", transliteration: "qu" },
            { text: "كَ", transliteration: "ka" },
            { text: "لِ", transliteration: "li" },
            { text: "مُ", transliteration: "mu" },
            { text: "نَ", transliteration: "na" },
            { text: "هِ", transliteration: "hi" },
            { text: "وُ", transliteration: "wu" },
            { text: "يَ", transliteration: "ya" },
          ],
        },
      },
      // Wort-Tafeln (bis 28.11.2026 in „Lesetraining: kurze Vokale“) statt
      // „Erste Wörter Silbe für Silbe“ und „Wörter mit allen drei Vokalen“.
      ...shortVowelWordGrids,
    ],
  },
  {
    slug: "aehnliche-laute",
    title: "Ähnliche Laute unterscheiden",
    published: true,
    freePreview: false,
    content: aehnlicheLauteContent,
    // Alte Fassung (Tabelle ohne Ton) ersetzt der Seed, solange sie unverändert ist.
    previousContent: [
      aehnlicheLauteBisher,
      aehnlicheLauteMitPaarenBisher,
      aehnlicheLauteMitAinHinweis,
    ],
    quiz: {
      title: "Quiz: Ähnliche Laute",
      questions: [
        {
          id: "kehle",
          prompt:
            "Welcher Laut ist das kräftig gehauchte h aus der Rachenmitte?",
          options: [
            { id: "a", text: "ه" },
            { id: "b", text: "ح" },
          ],
          correctOptionId: "b",
          explanation: "",
        },
        {
          id: "paar",
          prompt: "Welches Paar besteht aus leichtem und schwerem s?",
          options: [
            { id: "a", text: "س – ص" },
            { id: "b", text: "س – ش" },
            { id: "c", text: "ز – ص" },
          ],
          correctOptionId: "a",
          explanation: "",
        },
        {
          id: "qaf",
          prompt: "Welcher Buchstabe wird am weitesten hinten gesprochen?",
          options: [
            { id: "a", text: "ك" },
            { id: "b", text: "ق" },
          ],
          correctOptionId: "b",
          explanation: "",
        },
      ],
    },
    // Seit 26.11.2026 eine Übung statt fünf (je Paar/Gruppe eine); die Gruppen
    // sorgen dafür, dass die verwechselbaren Buchstaben immer zur Wahl stehen.
    exercises: [
      {
        title: "Hören: ähnliche Laute",
        type: "LETTER_RECOGNITION",
        data: {
          letters: [
            "sin",
            "sad",
            "ta",
            "tta",
            "dal",
            "dad",
            "dhal",
            "zza",
            "kaf",
            "qaf",
            "ha",
            "hha",
            "kha",
            "ain",
          ],
          mode: "SOUND_TO_LETTER",
          allForms: false,
          questionCount: 28,
          groups: [
            ["sin", "sad"],
            ["ta", "tta"],
            ["dal", "dad", "dhal", "zza"],
            ["kaf", "qaf"],
            ["ha", "hha", "kha", "ain"],
          ],
        },
      },
    ],
  },

  // ── Vokalzeichen ───────────────────────────────────────────────────────
  {
    slug: "sukun",
    title: "Das Sukūn",
    published: true,
    freePreview: false,
    // Bis 25.11.2026 eine gemeinsame Lektion „Sukun und Shadda“ (Slug
    // sukun-und-shadda) – alte Datenbanken: scripts/split-sukun-shadda.ts.
    previousContent: [
      legacySukunUndShadda,
      sukunUndShaddaBisher,
      sukunContentBisher,
      sukunContentMitTabelle,
    ],
    content: sukunContent,
    // Seit 01.12.2026 ohne Lektions-Quiz (Wunsch des Nutzers).
    exercises: [
      // Seit 28.11.2026: erst getrennt, dann zusammen – vor der Übung.
      {
        title: "Lesetafel: Wörter mit Sukūn",
        type: "READING_GRID",
        data: {
          fixedOrder: true,
          cards: [
            {
              text: "مِنْ",
              transliteration: "min",
              meaning: "von",
              parts: ["مِ", "نْ"],
            },
            {
              text: "عَنْ",
              transliteration: "ʿan",
              meaning: "über, von … weg",
              parts: ["عَ", "نْ"],
            },
            {
              text: "لَمْ",
              transliteration: "lam",
              meaning: "nicht (in der Vergangenheit)",
              parts: ["لَ", "مْ"],
            },
            {
              text: "قُلْ",
              transliteration: "qul",
              meaning: "sag!",
              parts: ["قُ", "لْ"],
            },
            {
              text: "هَلْ",
              transliteration: "hal",
              meaning: "Fragewort (ob …?)",
              parts: ["هَ", "لْ"],
            },
            {
              text: "بَلْ",
              transliteration: "bal",
              meaning: "vielmehr",
              parts: ["بَ", "لْ"],
            },
            {
              text: "كَمْ",
              transliteration: "kam",
              meaning: "wie viel?",
              parts: ["كَ", "مْ"],
            },
            {
              text: "قَدْ",
              transliteration: "qad",
              meaning: "schon, bereits",
              parts: ["قَ", "دْ"],
            },
            // Seit 01.12.2026 aus der früheren zweiten Tafel „noch mehr kurze Wörter“.
            sukunCard("مَنْ", "man", "wer?", ["مَ", "نْ"]),
            sukunCard("لَنْ", "lan", "nicht (in der Zukunft)", ["لَ", "نْ"]),
            sukunCard("قُمْ", "qum", "steh auf!", ["قُ", "مْ"]),
            sukunCard("خُذْ", "khudh", "nimm!", ["خُ", "ذْ"]),
          ],
        },
      },
      {
        title: "Lesetafel: Sukūn mitten im Wort",
        type: "READING_GRID",
        data: {
          fixedOrder: true,
          cards: [
            sukunCard("قُلْتُ", "qultu", "ich sagte", ["قُلْ", "تُ"]),
            sukunCard("كُنْتُ", "kuntu", "ich war", ["كُنْ", "تُ"]),
            sukunCard("يَكْتُبُ", "yaktubu", "er schreibt", [
              "يَكْ",
              "تُ",
              "بُ",
            ]),
            sukunCard("يَعْلَمُ", "yaʿlamu", "er weiß", ["يَعْ", "لَ", "مُ"]),
            sukunCard("يَشْرَبُ", "yashrabu", "er trinkt", [
              "يَشْ",
              "رَ",
              "بُ",
            ]),
            sukunCard("يَفْتَحُ", "yaftaḥu", "er öffnet", ["يَفْ", "تَ", "حُ"]),
            sukunCard("يَجْلِسُ", "yajlisu", "er sitzt", ["يَجْ", "لِ", "سُ"]),
            sukunCard("يَسْمَعُ", "yasmaʿu", "er hört", ["يَسْ", "مَ", "عُ"]),
          ],
        },
      },
      {
        title: "Kurze Wörter mit Sukun",
        type: "HARAKAT_READING",
        data: {
          items: [
            { text: "مِنْ", transliteration: "min" },
            { text: "عَنْ", transliteration: "ʿan" },
            { text: "لَمْ", transliteration: "lam" },
            { text: "قُلْ", transliteration: "qul" },
            { text: "هَلْ", transliteration: "hal" },
            { text: "بَلْ", transliteration: "bal" },
            { text: "كَمْ", transliteration: "kam" },
            { text: "قَدْ", transliteration: "qad" },
          ],
        },
      },
    ],
  },
  {
    slug: "shadda",
    title: "Die Shadda",
    published: true,
    freePreview: false,
    previousContent: [shaddaContentBisher, shaddaContentMitTabelle],
    content: shaddaContent,
    quiz: {
      title: "Quiz: Die Shadda",
      questions: [
        {
          id: "shadda-bedeutung",
          prompt: "Was bedeutet die Shadda ـّ ?",
          options: [
            { id: "a", text: "Der Buchstabe wird doppelt gesprochen." },
            { id: "b", text: "Der Buchstabe hat keinen Vokal." },
            { id: "c", text: "Der Buchstabe wird nicht gesprochen." },
          ],
          correctOptionId: "a",
          explanation:
            "Einmal ohne Vokal am Ende der Silbe, einmal mit Vokal am Anfang der nächsten.",
        },
        {
          id: "shadda",
          prompt: "Wie liest du ثُمَّ ?",
          options: [
            { id: "a", text: "thuma" },
            { id: "b", text: "thumma" },
            { id: "c", text: "thamma" },
          ],
          correctOptionId: "b",
          explanation: "Die Shadda verdoppelt das م: thum-ma.",
        },
        {
          id: "rabba",
          prompt: "Wie liest du رَبَّ ?",
          options: [
            { id: "a", text: "raba" },
            { id: "b", text: "rabba" },
            { id: "c", text: "rabb" },
          ],
          correctOptionId: "b",
          explanation: "رَبْ + بَ = rab-ba.",
        },
      ],
    },
    exercises: [
      // Seit 28.11.2026: Wörter zum Anhören vor der Übung. Ohne getrennte
      // Zeile – die Teile müssen genau das Wort ergeben, und رَبْ + بَ ist
      // geschrieben nicht رَبَّ. Ohne إِنَّ (Hamza kommt erst in Lektion 9).
      {
        title: "Lesetafel: Wörter mit Shadda",
        type: "READING_GRID",
        data: {
          fixedOrder: true,
          cards: [
            { text: "رَبَّ", transliteration: "rabba", meaning: "Herr (Rabb)" },
            { text: "ثُمَّ", transliteration: "thumma", meaning: "dann" },
            {
              text: "مَرَّ",
              transliteration: "marra",
              meaning: "er ging vorbei",
            },
            {
              text: "عَلَّمَ",
              transliteration: "ʿallama",
              meaning: "er lehrte",
            },
            {
              text: "كَسَّرَ",
              transliteration: "kassara",
              meaning: "er zerbrach",
            },
            {
              text: "قَدَّمَ",
              transliteration: "qaddama",
              meaning: "er stellte vor",
            },
            // Seit 01.12.2026 aus der früheren Tafel „kurze Wörter mit Shadda“.
            { text: "حَجَّ", transliteration: "ḥajja", meaning: "er pilgerte" },
            {
              text: "شَدَّ",
              transliteration: "shadda",
              meaning: "er zog fest",
            },
            // Seit 01.12.2026 ohne مَدَّ und ظَنَّ (acht Wörter = zwei Reihen).
          ],
        },
      },
      {
        title: "Lesetafel: längere Wörter mit Shadda",
        type: "READING_GRID",
        data: {
          fixedOrder: true,
          cards: [
            {
              text: "فَهَّمَ",
              transliteration: "fahhama",
              meaning: "er ließ verstehen",
            },
            {
              text: "دَرَّسَ",
              transliteration: "darrasa",
              meaning: "er unterrichtete",
            },
            {
              text: "سَبَّحَ",
              transliteration: "sabbaḥa",
              meaning: "er pries (Allah)",
            },
            {
              text: "صَدَّقَ",
              transliteration: "ṣaddaqa",
              meaning: "er glaubte (jemandem)",
            },
            {
              text: "يُعَلِّمُ",
              transliteration: "yuʿallimu",
              meaning: "er lehrt",
            },
            {
              text: "يُسَبِّحُ",
              transliteration: "yusabbiḥu",
              meaning: "er preist",
            },
            {
              text: "يُحَدِّثُ",
              transliteration: "yuḥaddithu",
              meaning: "er erzählt",
            },
            {
              text: "يُكَبِّرُ",
              transliteration: "yukabbiru",
              meaning: "er spricht „Allāhu akbar“",
            },
          ],
        },
      },
    ],
  },
  {
    slug: "besondere-buchstaben",
    title: "Hamza, Tā marbūṭa, Alif maqṣūra und Lām-Alif",
    published: true,
    freePreview: false,
    content: `Neben den 28 Buchstaben begegnen dir einige besondere Schreibungen.

## Die Hamza ء – der Knacklaut

Die Hamza ist ein kurzer **Stimmritzen-Verschluss** – wie zwischen den Silben von „be-achten“ oder „Spiegel-ei“. Sie steht allein (ء) oder auf einem „Träger“:

| Schreibung | Beispiel | Lesung |
|---|---|---|
| أ (auf Alif, oben) | أَ | a |
| إ (unter Alif) | إِ | i |
| أُ (auf Alif, mit Ḍamma) | أُ | u |
| ؤ (auf Wāw) | ـؤ | ʾ |
| ئ (auf Yā ohne Punkte) | ـئ | ʾ |

Wörter, die im Deutschen mit einem Vokal beginnen, beginnen im Arabischen mit Hamza: أَكَلَ *akala* „er aß“.

## Die Tā marbūṭa ة – das „gebundene t“

Sie sieht aus wie ein ه mit zwei Punkten und steht nur **am Wortende**. Man spricht sie als **-a**, wenn man am Wort anhält, und als **-t**, wenn es weitergeht:

- مَدْرَسَة *madrasa* „Schule“

## Das Alif maqṣūra ى

Ein Yā **ohne Punkte** am Wortende. Es wird wie ein langes **ā** gesprochen:

- عَلَى *ʿalā* „auf“

## Lām-Alif لا

Folgt ein Alif auf ein Lām, werden beide zu einem Zeichen: ل + ا = **لا** (*lā*, „nein“).`,
    quiz: {
      title: "Quiz: Besondere Buchstaben",
      questions: [
        {
          id: "hamza",
          prompt: "Was für ein Laut ist die Hamza ء?",
          options: [
            { id: "a", text: "ein kurzer Knacklaut (Stimmritzen-Verschluss)" },
            { id: "b", text: "ein langes a" },
            { id: "c", text: "ein gerolltes r" },
          ],
          correctOptionId: "a",
          explanation: "",
        },
        {
          id: "ta-marbuta",
          prompt: "Wie spricht man die Tā marbūṭa ة, wenn man am Wort anhält?",
          options: [
            { id: "a", text: "-a" },
            { id: "b", text: "-t" },
            { id: "c", text: "-h, deutlich hörbar" },
          ],
          correctOptionId: "a",
          explanation:
            "Beim Anhalten -a, im Weiterlesen -t: مَدْرَسَة → madrasa.",
        },
        {
          id: "lam-alif",
          prompt: "Woraus besteht das Zeichen لا ?",
          options: [
            { id: "a", text: "Lām + Alif" },
            { id: "b", text: "Alif + Lām" },
            { id: "c", text: "Lām + Lām" },
          ],
          correctOptionId: "a",
          explanation: "",
        },
        {
          id: "alif-maqsura",
          prompt: "Wie wird ى am Wortende gesprochen?",
          options: [
            { id: "a", text: "als langes ā" },
            { id: "b", text: "als j" },
            { id: "c", text: "gar nicht" },
          ],
          correctOptionId: "a",
          explanation: "",
        },
      ],
    },
    // Seit 01.12.2026 zu jeder Regel EINE Lesetafel mit vier Wörtern (mit
    // „Quiz“ der Tafel) statt der früheren fünf Übungen. Ohne Tanwīn (kommt
    // erst in Level 2), kein Qur'an-Text; Tā marbūṭa wie beim Anhalten (-a).
    exercises: [
      {
        title: "Lesetafel: Hamza",
        type: "READING_GRID",
        data: {
          fixedOrder: true,
          cards: [
            { text: "أَكَلَ", transliteration: "akala", meaning: "er aß" },
            { text: "أَخَذَ", transliteration: "achadha", meaning: "er nahm" },
            { text: "سَأَلَ", transliteration: "saʾala", meaning: "er fragte" },
            { text: "قَرَأَ", transliteration: "qaraʾa", meaning: "er las" },
          ],
        },
      },
      {
        title: "Lesetafel: Tā marbūṭa",
        type: "READING_GRID",
        data: {
          fixedOrder: true,
          cards: [
            {
              text: "مَدْرَسَة",
              transliteration: "madrasa",
              meaning: "Schule",
            },
            { text: "كَلِمَة", transliteration: "kalima", meaning: "Wort" },
            {
              text: "جَنَّة",
              transliteration: "janna",
              meaning: "Paradies, Garten",
            },
            {
              text: "رَحْمَة",
              transliteration: "raḥma",
              meaning: "Barmherzigkeit",
            },
          ],
        },
      },
      {
        title: "Lesetafel: Alif maqṣūra",
        type: "READING_GRID",
        data: {
          fixedOrder: true,
          cards: [
            { text: "عَلَى", transliteration: "ʿalā", meaning: "auf" },
            { text: "إِلَى", transliteration: "ilā", meaning: "zu, nach" },
            { text: "مُوسَى", transliteration: "mūsā", meaning: "Mūsā (Mose)" },
            { text: "هُدَى", transliteration: "hudā", meaning: "Rechtleitung" },
          ],
        },
      },
      {
        title: "Lesetafel: Lām-Alif",
        type: "READING_GRID",
        data: {
          fixedOrder: true,
          cards: [
            { text: "لَا", transliteration: "lā", meaning: "nein, nicht" },
            { text: "سَلَام", transliteration: "salām", meaning: "Frieden" },
            { text: "كَلَام", transliteration: "kalām", meaning: "Rede" },
            { text: "إِلَّا", transliteration: "illā", meaning: "außer" },
          ],
        },
      },
    ],
  },
];
