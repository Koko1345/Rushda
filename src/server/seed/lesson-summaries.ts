import "server-only";

/**
 * Kurzbeschreibungen der Startdaten-Lektionen („was man darin macht“) für die
 * Lektionskarten auf der Level-Seite. Schlüssel: `bereich/kurs/lektion`.
 * Der Seed trägt sie nur ein, wo das Feld noch leer ist – von Lehrern
 * geschriebene Texte bleiben unangetastet.
 */
export const lessonSummaries: Record<string, string> = {
  // Level 1 – Das arabische Alphabet
  "arabisch-lesen/das-arabische-alphabet/schrift-und-leserichtung":
    "Alle 28 Buchstaben anhören und kennenlernen – und wie man von rechts nach links liest.",
  "arabisch-lesen/das-arabische-alphabet/alphabet-gemischt":
    "Die Buchstaben durcheinander auf Umdreh-Karten: Namen sagen, umdrehen, prüfen.",
  "arabisch-lesen/das-arabische-alphabet/aufgaben-zu-den-buchstaben":
    "Buchstaben am Aussehen und am Klang erkennen – mit Übungen und einem Quiz.",
  "arabisch-lesen/das-arabische-alphabet/buchstaben-verbinden":
    "Die Formen am Anfang, in der Mitte und am Ende eines Wortes.",
  "arabisch-lesen/das-arabische-alphabet/kurze-vokale":
    "Was Fatḥa, Kasra und Ḍamma sind, wie sie klingen – und erste Silben und Wörter lesen.",
  "arabisch-lesen/das-arabische-alphabet/aehnliche-laute":
    "Laute unterscheiden, die für deutsche Ohren fast gleich klingen.",
  "arabisch-lesen/das-arabische-alphabet/sukun":
    "Das Zeichen für „kein Vokal“: Silben wie min, qul, lam lesen.",
  "arabisch-lesen/das-arabische-alphabet/shadda":
    "Das Zeichen für „doppelt“: Wörter wie rabba, thumma, ʿallama lesen.",
  "arabisch-lesen/das-arabische-alphabet/besondere-buchstaben":
    "Hamza, Tāʾ marbūṭa, Alif maqṣūra und Lām-Alif erkennen.",
  // Level 2 – Lesen mit allen Zeichen
  "arabisch-lesen/lesen-mit-allen-zeichen/tanwin":
    "Doppelte Vokalzeichen am Wortende: -un, -in, -an.",
  "arabisch-lesen/lesen-mit-allen-zeichen/lange-vokale":
    "Die langen Vokale ā, ī, ū und ihre Dehnungsbuchstaben.",
  "arabisch-lesen/lesen-mit-allen-zeichen/madd-zeichen":
    "Das Madd-Zeichen آ und gedehnte Silben.",
  "arabisch-lesen/lesen-mit-allen-zeichen/sonnen-und-mondbuchstaben":
    "Den Artikel al- richtig aussprechen: Sonnen- und Mondbuchstaben.",
  "arabisch-lesen/lesen-mit-allen-zeichen/hamzat-al-wasl":
    "Das verbindende Alif, das im Lesefluss verschwindet.",
  "arabisch-lesen/lesen-mit-allen-zeichen/das-wort-allah":
    "Wann das Lām in „Allāh“ dunkel und wann es hell klingt.",
  "arabisch-lesen/lesen-mit-allen-zeichen/kleines-alif-und-stumme-buchstaben":
    "Das kleine hochgestellte Alif und Buchstaben, die man nicht spricht.",
  // Level 3 – Vom Wort zum Vers
  "arabisch-lesen/vom-wort-zum-vers/woerter-fluessig-lesen":
    "Lange Wörter ohne Stocken lesen – Silbe für Silbe.",
  "arabisch-lesen/vom-wort-zum-vers/kurze-saetze":
    "Sätze und Ausdrücke aus dem Alltag Wort für Wort und als Ganzes lesen.",
  "arabisch-lesen/vom-wort-zum-vers/al-fatiha":
    "Die Eröffnungssure Vers für Vers lesen.",
  "arabisch-lesen/vom-wort-zum-vers/al-ikhlas-al-falaq-an-nas":
    "Die drei letzten Suren des Qur'an lesen.",
  "arabisch-lesen/vom-wort-zum-vers/al-kauthar-al-asr-an-nasr":
    "Drei kurze Suren lesen.",
  "arabisch-lesen/vom-wort-zum-vers/ayat-al-kursi":
    "Zum Abschluss den Thronvers lesen.",
  // Fiqh und Aqida (Beispielkurse)
  "wissen/fiqh/was-ist-fiqh":
    "Was das Wort Fiqh bedeutet und womit sich das Fach beschäftigt.",
  "wissen/fiqh/bedeutung-der-reinheit":
    "Warum Reinheit die Voraussetzung für das Gebet ist.",
  "wissen/aqida/was-ist-aqida":
    "Was Aqida bedeutet und was du in diesem Kurs lernst.",
  "wissen/aqida/die-sechs-glaubensartikel":
    "Die sechs Glaubensartikel aus dem Ḥadīth Jibrīl.",
};
