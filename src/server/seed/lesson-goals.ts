import "server-only";

/**
 * Lernziele der Startdaten-Lektionen: ein Satz („Ich kann …“), der über dem
 * Knopf „Lektion abgeschlossen“ steht – damit klar ist, was man nach der
 * Lektion wirklich können soll. Schlüssel: `bereich/kurs/lektion`.
 * Der Seed trägt sie nur ein, wo das Feld noch leer ist – von Lehrern
 * geschriebene Sätze bleiben unangetastet.
 */
export const lessonGoals: Record<string, string> = {
  // Level 1 – Das arabische Alphabet
  "arabisch-lesen/das-arabische-alphabet/schrift-und-leserichtung":
    "Ich habe alle 28 Buchstaben angehört und weiß, dass man Arabisch von rechts nach links liest.",
  "arabisch-lesen/das-arabische-alphabet/alphabet-gemischt":
    "Ich kann jeden Buchstaben auch durcheinander sofort mit seinem Namen nennen.",
  "arabisch-lesen/das-arabische-alphabet/aufgaben-zu-den-buchstaben":
    "Ich erkenne jeden Buchstaben am Aussehen und am Klang.",
  "arabisch-lesen/das-arabische-alphabet/buchstaben-verbinden":
    "Ich erkenne die Buchstaben am Anfang, in der Mitte und am Ende eines Wortes.",
  "arabisch-lesen/das-arabische-alphabet/kurze-vokale":
    "Ich kenne Fatḥa, Kasra und Ḍamma und kann jeden Buchstaben mit a, i und u lesen – auch in ersten Wörtern.",
  "arabisch-lesen/das-arabische-alphabet/aehnliche-laute":
    "Ich kann ähnlich klingende Laute auseinanderhalten und richtig aussprechen.",
  "arabisch-lesen/das-arabische-alphabet/sukun":
    "Ich erkenne das Sukūn und lese Silben ohne Vokal, z. B. مِنْ min.",
  "arabisch-lesen/das-arabische-alphabet/shadda":
    "Ich erkenne die Shadda und lese verdoppelte Buchstaben, z. B. رَبَّ rabba.",
  "arabisch-lesen/das-arabische-alphabet/besondere-buchstaben":
    "Ich erkenne Hamza, Tāʾ marbūṭa, Alif maqṣūra und Lām-Alif und kann sie lesen.",
  // Level 2 – Lesen mit allen Zeichen
  "arabisch-lesen/lesen-mit-allen-zeichen/tanwin":
    "Ich kann Wörter mit Tanwīn (-un, -in, -an) richtig lesen.",
  "arabisch-lesen/lesen-mit-allen-zeichen/lange-vokale":
    "Ich lese lange Vokale (ā, ī, ū) doppelt so lang wie kurze.",
  "arabisch-lesen/lesen-mit-allen-zeichen/madd-zeichen":
    "Ich erkenne das Madd-Zeichen und dehne die Silbe richtig.",
  "arabisch-lesen/lesen-mit-allen-zeichen/sonnen-und-mondbuchstaben":
    "Ich weiß bei jedem Wort, ob man das Lām im Artikel al- spricht oder nicht.",
  "arabisch-lesen/lesen-mit-allen-zeichen/hamzat-al-wasl":
    "Ich weiß, wann das verbindende Alif im Lesefluss verschwindet.",
  "arabisch-lesen/lesen-mit-allen-zeichen/das-wort-allah":
    "Ich weiß, wann das Lām in „Allāh“ dunkel und wann es hell klingt.",
  "arabisch-lesen/lesen-mit-allen-zeichen/kleines-alif-und-stumme-buchstaben":
    "Ich erkenne das kleine Alif und lasse stumme Buchstaben beim Lesen weg.",
  // Level 3 – Vom Wort zum Vers
  "arabisch-lesen/vom-wort-zum-vers/woerter-fluessig-lesen":
    "Ich lese auch lange Wörter ohne zu stocken.",
  "arabisch-lesen/vom-wort-zum-vers/kurze-saetze":
    "Ich kann kurze Sätze aus dem Alltag flüssig und als Ganzes lesen.",
  "arabisch-lesen/vom-wort-zum-vers/al-fatiha":
    "Ich kann die Sūrat al-Fātiḥa Vers für Vers richtig lesen.",
  "arabisch-lesen/vom-wort-zum-vers/al-ikhlas-al-falaq-an-nas":
    "Ich kann al-Ikhlāṣ, al-Falaq und an-Nās richtig lesen.",
  "arabisch-lesen/vom-wort-zum-vers/al-kauthar-al-asr-an-nasr":
    "Ich kann al-Kauthar, al-ʿAṣr und an-Naṣr richtig lesen.",
  "arabisch-lesen/vom-wort-zum-vers/ayat-al-kursi":
    "Ich kann den Thronvers (Āyat al-Kursī) richtig lesen.",
  // Fiqh und Aqida (Beispielkurse)
  "wissen/fiqh/was-ist-fiqh":
    "Ich kann erklären, was Fiqh bedeutet und womit sich das Fach beschäftigt.",
  "wissen/fiqh/bedeutung-der-reinheit":
    "Ich weiß, warum Reinheit eine Voraussetzung für das Gebet ist.",
  "wissen/aqida/was-ist-aqida": "Ich kann erklären, was Aqida bedeutet.",
  "wissen/aqida/die-sechs-glaubensartikel":
    "Ich kann die sechs Glaubensartikel aufzählen.",
};
