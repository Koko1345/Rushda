import { expect, type Page, test } from "@playwright/test";
import { e2eAccounts, e2eAlphabetLessons, e2eDraftCourse } from "./accounts";
import { signInAs } from "./helpers";

// "Fertig, wenn" von Phase 5 (docs/ROADMAP.md): Ein Student sieht, wie weit er
// in jedem Kurs ist, und kann Quizze ablegen.
// Die Tests bauen aufeinander auf → nacheinander ausführen.
test.describe.configure({ mode: "serial" });

const alphabet = "/bereiche/arabisch-lesen/das-arabische-alphabet";
const fiqh = "/bereiche/wissen/fiqh";
const quizLesson = `${alphabet}/buchstaben-verbinden`;

async function lessonId(page: Page, apiPath: string) {
  const response = await page.request.get(`/api/v1/sections/${apiPath}`);
  expect(response.ok()).toBe(true);
  return (await response.json()).id as string;
}

const quizRegion = (page: Page) =>
  page.getByRole("region", { name: "Quiz: Buchstaben verbinden" });

/** Antwort wählen: Frage über (einen Teil) ihres Textes, Antwort über ihren Text. */
async function choose(page: Page, question: RegExp, answer: string) {
  await quizRegion(page)
    .getByRole("group", { name: question })
    .getByLabel(answer, { exact: true })
    .check();
}

test("Besucher: Quiz nur als Hinweis, kein Fortschritt, keine Fragen in Anrissen", async ({
  page,
}) => {
  await page.goto(`${alphabet}/schrift-und-leserichtung`);
  const quiz = page.getByRole("region", {
    name: "Kurzer Check: Schrift und Leserichtung",
  });
  await expect(quiz.getByText(/Melde dich kostenlos an/)).toBeVisible();
  await expect(quiz.getByRole("button", { name: "Abgeben" })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Lektion abgeschlossen" }),
  ).toHaveCount(0);

  await page.goto(quizLesson);
  await expect(
    page.getByText(/dazu gehören hier .* und ein Quiz/),
  ).toBeVisible();
  expect(await page.content()).not.toContain("Wie viele Formen kann");

  // Auch über die API: ohne Anmeldung weder Fortschritt noch Abgabe.
  const id = await lessonId(
    page,
    "arabisch-lesen/courses/das-arabische-alphabet/lessons/buchstaben-verbinden",
  );
  expect(
    (await page.request.put(`/api/v1/lessons/${id}/progress`)).status(),
  ).toBe(401);
});

test("Studentin: Lösungen erst nach dem Abgeben, Ergebnis wird gespeichert", async ({
  page,
}) => {
  await signInAs(page, e2eAccounts.student);
  await page.goto(quizLesson);
  // Vor dem Abgeben steht keine Lösung und keine Erklärung im HTML.
  const html = await page.content();
  expect(html).not.toContain("correctOptionId");
  expect(html).not.toContain("danach beginnt die Verbindung neu");

  // Das Quiz läuft im Fokus-Modus (Lektionstext verdeckt).
  await quizRegion(page).getByRole("button", { name: "Quiz starten" }).click();
  await expect(page.locator("#lektionstext")).toBeHidden();
  const submit = quizRegion(page).getByRole("button", { name: "Abgeben" });
  await expect(submit).toBeDisabled();
  await choose(page, /Wie viele Formen/, "vier");
  await choose(page, /direkt nach/, "in der Anfangsform");
  await choose(page, /Woran erkennst/, "an der Länge des Wortes"); // falsch
  await expect(quizRegion(page).getByText("3 von 3 beantwortet")).toBeVisible();
  await submit.click();

  const region = quizRegion(page);
  await expect(region.getByRole("status")).toHaveText("2 von 3 richtig");
  await expect(
    region.getByText(/danach beginnt die Verbindung neu/),
  ).toBeVisible();
  await expect(
    region.getByText("an den Punkten – richtige Antwort"),
  ).toBeVisible();
  await expect(
    region.getByText("an der Länge des Wortes – deine Antwort"),
  ).toBeVisible();

  // Zweiter Versuch – alles richtig.
  await region.getByRole("button", { name: "Nochmal versuchen" }).click();
  await choose(page, /Wie viele Formen/, "vier");
  await choose(page, /direkt nach/, "in der Anfangsform");
  await choose(page, /Woran erkennst/, "an den Punkten");
  await region.getByRole("button", { name: "Abgeben" }).click();
  await expect(region.getByRole("status")).toHaveText("3 von 3 richtig");
  await expect(
    region.getByText("Dein bestes Ergebnis: 3 von 3 · 2 Versuche"),
  ).toBeVisible();

  // Zurück zur Lektion: Das Ergebnis bleibt in der Lektion stehen.
  await page.getByRole("button", { name: "Zurück zur Lektion" }).click();
  await expect(page.locator("#lektionstext")).toBeVisible();
  await expect(region.getByRole("status")).toHaveText("3 von 3 richtig");

  // Nach dem Neuladen bleibt das Ergebnis gespeichert.
  await page.reload();
  await expect(
    quizRegion(page).getByText("Dein bestes Ergebnis: 3 von 3 · 2 Versuche"),
  ).toBeVisible();
});

test("Studentin: Fortschritt im Kurs, Weiterlernen und Profil", async ({
  page,
}) => {
  await signInAs(page, e2eAccounts.student);
  const course = await (
    await page.request.get("/api/v1/sections/wissen/courses/fiqh")
  ).json();
  const lessons = course.lessons as { slug: string; title: string }[];
  expect(lessons.length).toBeGreaterThanOrEqual(2);

  await page.goto(fiqh);
  await expect(
    page.getByText(`0 von ${lessons.length} Lektionen abgeschlossen (0 %)`),
  ).toBeVisible();
  await page
    .getByRole("link", { name: `Loslegen: ${lessons[0]!.title}` })
    .click();

  // Erste Lektion abschließen → direkt weiter zur zweiten.
  await page.getByRole("button", { name: "Lektion abgeschlossen" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Lektion abgeschlossen" }),
  ).toBeVisible();
  // Der Haken erscheint sofort (optimistisch) – erst wenn "Rückgängig" wieder
  // klickbar ist, hat der Server fertig gespeichert.
  await expect(page.getByRole("button", { name: "Rückgängig" })).toBeEnabled();
  await page
    .getByRole("link", { name: `Weiter: ${lessons[1]!.title}` })
    .click();
  await expect(page).toHaveURL(`${fiqh}/${lessons[1]!.slug}`);

  // Kursseite: Haken, Balken, nächste Lektion.
  await page.goto(fiqh);
  const percent = Math.floor(100 / lessons.length);
  await expect(
    page.getByText(
      `1 von ${lessons.length} Lektionen abgeschlossen (${percent} %)`,
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("progressbar", { name: /Fortschritt im Kurs/ }),
  ).toHaveAttribute("aria-valuenow", String(percent));
  await expect(
    page
      .getByRole("region", { name: "Lektionen" })
      .getByText("abgeschlossen", { exact: true }),
  ).toHaveCount(1);

  // Startseite (Dashboard): "Weiterlernen" führt zur nächsten offenen Lektion,
  // "Dein nächster Schritt" zeigt sie ebenfalls.
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: /^Willkommen zurück/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Heute" }).getByRole("region", {
      name: "Tagesziel",
    }),
  ).toBeVisible();
  const continueSection = page.getByRole("region", { name: "Weiterlernen" });
  await continueSection
    .getByRole("link", { name: `Weiter: ${lessons[1]!.title}` })
    .click();
  await expect(page).toHaveURL(`${fiqh}/${lessons[1]!.slug}`);

  // Profil: Fortschritt und Quiz-Ergebnis aus dem vorigen Test.
  await page.goto("/profil");
  await expect(
    page.getByRole("region", { name: "Mein Fortschritt" }),
  ).toContainText("Fiqh");
  await expect(
    page.getByRole("region", { name: "Meine Quiz-Ergebnisse" }),
  ).toContainText("Bestes: 3 von 3");

  // API für die App: derselbe Stand.
  const progress = await (await page.request.get("/api/v1/me/progress")).json();
  expect(progress.courses[0]).toMatchObject({
    completed: 1,
    total: lessons.length,
    nextLesson: { slug: lessons[1]!.slug },
  });
});

test("Studentin: alles abgeschlossen → 100 % und kein „Weiterlernen“ mehr", async ({
  page,
}) => {
  await signInAs(page, e2eAccounts.student);
  const course = await (
    await page.request.get("/api/v1/sections/wissen/courses/fiqh")
  ).json();
  for (const lesson of course.lessons as { id: string }[]) {
    // Über die API (wie eine App) – zweimal hintereinander ist kein Fehler.
    expect(
      (await page.request.put(`/api/v1/lessons/${lesson.id}/progress`)).ok(),
    ).toBe(true);
    expect(
      (await page.request.put(`/api/v1/lessons/${lesson.id}/progress`)).ok(),
    ).toBe(true);
  }
  await page.goto(fiqh);
  await expect(
    page.getByText("Alle Lektionen abgeschlossen – gut gemacht!"),
  ).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Weiterlernen" })).toHaveCount(
    0,
  );
});

test("Studentin kann unsichtbare Lektionen nicht abhaken", async ({
  page,
  browser,
}) => {
  // Die Lehrerin sieht die Entwurfs-Lektion und liest ihre ID aus.
  const teacherContext = await browser.newContext();
  const teacherPage = await teacherContext.newPage();
  await signInAs(teacherPage, e2eAccounts.teacher);
  const draftId = await lessonId(
    teacherPage,
    `${e2eDraftCourse.sectionSlug}/courses/${e2eDraftCourse.slug}/lessons/${e2eDraftCourse.lessonSlug}`,
  );
  await teacherContext.close();

  await signInAs(page, e2eAccounts.student);
  const response = await page.request.put(
    `/api/v1/lessons/${draftId}/progress`,
  );
  expect(response.status()).toBe(404);
});

test("Lehrerin legt ein Quiz an – mit genauer Fehlermeldung", async ({
  page,
}) => {
  await signInAs(page, e2eAccounts.teacher);
  const id = await lessonId(
    page,
    `arabisch-lesen/courses/das-arabische-alphabet/lessons/${e2eAlphabetLessons.quiz.slug}`,
  );
  await page.goto(`/verwaltung/lektionen/${id}`);
  await page.getByRole("link", { name: "Quiz anlegen" }).click();
  await expect(
    page.getByRole("heading", { name: "Quiz anlegen" }),
  ).toBeVisible();

  await page.getByLabel("Fragetext 1").fill("Wie liest man بُ?");
  await page.getByLabel("Antwort 1 von Frage 1", { exact: true }).fill("bu");
  await page.getByLabel("Antwort 2 von Frage 1", { exact: true }).fill("ba");
  await page.getByLabel("Antwort 1 von Frage 1 ist richtig").check();
  await page.getByRole("button", { name: "+ Frage hinzufügen" }).click();
  await page.getByLabel("Fragetext 2").fill("Welches Zeichen steht für i?");
  await page.getByLabel("Antwort 1 von Frage 2", { exact: true }).fill("Kasra");
  await page.getByLabel("Antwort 2 von Frage 2", { exact: true }).fill("Damma");
  // Richtige Antwort bei Frage 2 vergessen → genaue Meldung.
  await page.getByRole("button", { name: "Quiz speichern" }).click();
  await expect(
    page.getByText(
      "Frage 2, richtige Antwort: Bitte markiere die richtige Antwort.",
    ),
  ).toBeVisible();

  await page.getByLabel("Antwort 1 von Frage 2 ist richtig").check();
  await page.getByRole("button", { name: "Quiz speichern" }).click();
  await expect(page.getByText("Gespeichert.")).toBeVisible();
});

test("nach dem ersten Versuch darf nur noch der Admin das Quiz löschen", async ({
  page,
  browser,
}) => {
  // Studentin macht das neue Quiz.
  await signInAs(page, e2eAccounts.student);
  await page.goto(`${alphabet}/${e2eAlphabetLessons.quiz.slug}`);
  const quiz = page.getByRole("region", {
    name: `Quiz: ${e2eAlphabetLessons.quiz.title}`,
  });
  // Das Quiz läuft im Fokus-Modus (Lektionstext verdeckt).
  await quiz.getByRole("button", { name: "Quiz starten" }).click();
  await quiz
    .getByRole("group", { name: /Wie liest man/ })
    .getByLabel("bu")
    .check();
  await quiz
    .getByRole("group", { name: /Zeichen steht für i/ })
    .getByLabel("Kasra")
    .check();
  await quiz.getByRole("button", { name: "Abgeben" }).click();
  await expect(quiz.getByRole("status")).toHaveText("2 von 2 richtig");

  // Lehrerin: kein Löschen mehr.
  const teacherContext = await browser.newContext();
  const teacherPage = await teacherContext.newPage();
  await signInAs(teacherPage, e2eAccounts.teacher);
  const id = await lessonId(
    teacherPage,
    `arabisch-lesen/courses/das-arabische-alphabet/lessons/${e2eAlphabetLessons.quiz.slug}`,
  );
  await teacherPage.goto(`/verwaltung/lektionen/${id}/quiz`);
  await expect(
    teacherPage.getByText(/Löschen kann es nur ein Administrator/),
  ).toBeVisible();
  await expect(
    teacherPage.getByRole("button", { name: "Quiz löschen" }),
  ).toHaveCount(0);
  await teacherContext.close();

  // Admin: löschen mit Warnung, Ergebnisse gehen mit.
  const adminContext = await browser.newContext();
  const adminPage = await adminContext.newPage();
  await signInAs(adminPage, e2eAccounts.admin);
  await adminPage.goto(`/verwaltung/lektionen/${id}/quiz`);
  adminPage.once("dialog", (dialog) => {
    expect(dialog.message()).toContain("1 Versuch");
    void dialog.accept();
  });
  await adminPage.getByRole("button", { name: "Quiz löschen" }).click();
  await expect(adminPage).toHaveURL(`/verwaltung/lektionen/${id}#quiz`);
  await expect(
    adminPage.getByRole("link", { name: "Quiz anlegen" }),
  ).toBeVisible();
  await adminContext.close();
});
