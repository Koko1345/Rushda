import type { ExerciseInput } from "@/shared/schemas/exercises";
import type { QuizInput } from "@/shared/schemas/quizzes";
import { alphabetLessons } from "./arabic/alphabet";
import { quranLessons } from "./arabic/quran";
import { signsLessons } from "./arabic/signs";

// Startdaten für `pnpm db:seed`: der vollständige Lesekurs „Arabisch lesen“
// (drei Kurse, Inhalte in ./arabic/), „Wissen“ mit Beispiel-Levels für Fiqh
// und Aqida und der noch leere Bereich „Exklusive Inhalte“.
// Alle Texte müssen vor einer Veröffentlichung von einem qualifizierten Lehrer
// geprüft werden – die Qur'an-Lektionen sind deshalb noch Entwürfe.

export type SeedLesson = {
  slug: string;
  title: string;
  content: string;
  published: boolean;
  freePreview: boolean;
  /** Beispielübungen (Bereich "Arabisch lesen"). */
  exercises?: ExerciseInput[];
  /** Beispiel-Quiz (höchstens eins je Lektion). */
  quiz?: QuizInput;
  /**
   * Frühere Fassungen des Textes aus den Startdaten. Steht in der Datenbank
   * noch genau eine davon, ersetzt der Seed Titel, Text und „veröffentlicht“
   * durch die neue Fassung – von Lehrern geänderte Texte bleiben unangetastet.
   */
  previousContent?: string[];
};

export type SeedCourse = {
  slug: string;
  title: string;
  description: string;
  published: boolean;
  lessons: SeedLesson[];
};

export type SeedSection = {
  slug: string;
  /** Unterbereich von … (Slug eines Bereichs, der weiter oben in der Liste steht). */
  parent?: string;
  title: string;
  titleAr: string;
  description: string;
  courses: SeedCourse[];
};

export const seedSections: SeedSection[] = [
  {
    slug: "arabisch",
    title: "Arabisch",
    titleAr: "العربية",
    description: "Lesen lernen und verstehen – Schritt für Schritt.",
    courses: [],
  },
  {
    // Slug von früher (als der Bereich noch „Arabisch lesen“ hieß) – Adressen bleiben.
    slug: "arabisch-lesen",
    parent: "arabisch",
    title: "Lesen",
    titleAr: "القراءة",
    description:
      "Buchstaben, Vokalzeichen, Silben und Wörter – Schritt für Schritt.",
    courses: [
      {
        slug: "das-arabische-alphabet",
        title: "Das arabische Alphabet",
        description:
          "Beispielkurs: Die ersten Buchstaben und Vokalzeichen kennenlernen.",
        published: true,
        lessons: alphabetLessons,
      },
      {
        slug: "lesen-mit-allen-zeichen",
        title: "Lesen mit allen Zeichen",
        description:
          "Tanwīn, lange Vokale, Shadda, der Artikel und das verbindende Alif – damit liest du jedes vokalisierte Wort.",
        published: true,
        lessons: signsLessons,
      },
      {
        slug: "vom-wort-zum-vers",
        title: "Vom Wort zum Vers",
        description:
          "Flüssig lesen, Sätze aus dem Alltag, die Zeichen des Mushafs und erste Suren – bis zu Āyat al-Kursī.",
        published: true,
        lessons: quranLessons,
      },
    ],
  },
  {
    slug: "arabisch-verstehen",
    parent: "arabisch",
    title: "Verstehen",
    titleAr: "الفهم",
    description: "Wörter, Sätze und Grammatik verstehen – bald hier.",
    courses: [],
  },
  {
    slug: "wissen",
    title: "Wissen – ʿIlm",
    titleAr: "العلم",
    description:
      "Fiqh, Aqida und mehr – die Grundlagen des islamischen Wissens.",
    courses: [
      {
        slug: "fiqh",
        title: "Fiqh",
        description:
          "Die praktischen Regeln des Islam: Reinheit, Gebet, Fasten und mehr. Zum Anfang: was Fiqh ist und warum Reinheit für das Gebet wichtig ist.",
        published: true,
        lessons: [
          {
            slug: "was-ist-fiqh",
            title: "Was ist Fiqh?",
            published: true,
            freePreview: true,
            content: `# Was ist Fiqh?

Das Wort الفقه (*al-fiqh*) bedeutet wörtlich „tiefes Verständnis“. Gemeint ist die Wissenschaft von den praktischen Regeln des Islam, etwa zu Gebet, Fasten und Reinheit.

Die Gelehrten leiten diese Regeln vor allem aus dem Koran und der Sunna ab.`,
          },
          {
            slug: "bedeutung-der-reinheit",
            title: "Die Bedeutung der Reinheit",
            published: true,
            freePreview: false,
            content: `# Die Bedeutung der Reinheit

Reinheit (الطهارة, *aṭ-ṭahāra*) ist eine Voraussetzung für das Gebet. Viele Fiqh-Bücher beginnen deshalb mit diesem Kapitel.

Einzelheiten unterscheiden sich teilweise zwischen den Rechtsschulen. Frage bei Unklarheiten deinen Lehrer.`,
          },
        ],
      },
      {
        slug: "aqida",
        title: "Aqida",
        description:
          "Die Glaubensgrundlagen des Islam – zum Anfang ein Überblick über die Säulen des Glaubens.",
        published: true,
        lessons: [
          {
            slug: "was-ist-aqida",
            title: "Was ist Aqida?",
            published: true,
            freePreview: true,
            content: `# Was ist Aqida?

Das Wort العقيدة (*al-ʿaqīda*) bezeichnet die Glaubenslehre, also das, woran ein Muslim fest glaubt.

In diesem Kurs lernst du die Säulen des Glaubens (أركان الإيمان) im Überblick kennen.`,
          },
          {
            slug: "die-sechs-glaubensartikel",
            title: "Die sechs Glaubensartikel",
            published: true,
            freePreview: false,
            content: `# Die sechs Glaubensartikel

Im bekannten Ḥadīth Jibrīl werden sechs Glaubensartikel genannt – der Glaube an:

1. Allah
2. Seine Engel
3. Seine Bücher
4. Seine Gesandten
5. den Jüngsten Tag
6. die Vorherbestimmung (al-qadar)`,
          },
        ],
      },
    ],
  },
  {
    slug: "exklusive-inhalte",
    title: "Exklusive Inhalte",
    titleAr: "حصري",
    description: "Besondere Inhalte – bald hier.",
    courses: [],
  },
];
