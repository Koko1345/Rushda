// Feste Testkonten für die E2E-Tests. Sie existieren nur in der Test-Datenbank
// "dar_al_ilm_e2e", die vor jedem `pnpm test:e2e` neu angelegt wird
// (scripts/e2e-setup.ts) – deshalb dürfen die Passwörter hier im Code stehen.

export const e2eAccounts = {
  admin: {
    name: "E2E Admin",
    email: "e2e-admin@example.com",
    password: "E2E-Admin-Passwort-123",
  },
  // Lehrer: zugewiesen dem Kurs "Das arabische Alphabet" und dem Entwurfskurs.
  teacher: {
    name: "E2E Lehrerin",
    email: "e2e-lehrerin@example.com",
    password: "E2E-Lehrer-Passwort-123",
  },
  student: {
    name: "E2E Studentin",
    email: "e2e-studentin@example.com",
    password: "E2E-Student-Passwort-123",
  },
} as const;

// Lehrer, der in account.spec.ts sein Konto löscht – mit einem eigenen
// Beitrag, der dabei verschwinden muss. Nur für diesen einen Test.
export const e2eLeavingTeacher = {
  name: "E2E Abschied",
  email: "e2e-abschied@example.com",
  password: "E2E-Abschied-Passwort-123",
  postTitle: "E2E: Beitrag, der mit dem Konto geht",
} as const;

// Zwei Test-Lektionen im Kurs „Das arabische Alphabet“ (Ende der Liste):
// eine veröffentlichte OHNE Quiz (für den Quiz-Editor) und ein Entwurf.
export const e2eAlphabetLessons = {
  quiz: { slug: "e2e-quiz-lektion", title: "Quiz-Lektion (E2E)" },
  draft: { slug: "e2e-entwurf", title: "Entwurfslektion (E2E)" },
} as const;

// Zusätzlicher, unveröffentlichter Kurs (nur in der Test-Datenbank).
export const e2eDraftCourse = {
  sectionSlug: "arabisch-lesen",
  slug: "entwurfskurs",
  title: "Entwurfskurs (E2E)",
  lessonSlug: "geheime-lektion",
  lessonTitle: "Geheime Lektion",
} as const;

// Für diese Texte legt das Setup KEINE Aufnahme an – ihr Upload wird getestet
// (Buchstabe Sīn und seine Grundsilben).
export const e2eMissingPronunciations = ["س", "سَ", "سِ", "سُ"] as const;

// Ein veröffentlichter Beitrag der Lehrerin (Lern-Feed), Bereich "Arabisch".
export const e2eFeedPost = {
  title: "E2E: Willkommen im Feed",
  body: "Dieser Text ist nur für Angemeldete sichtbar.",
  channelSlug: "e2e-lehrerin",
} as const;
