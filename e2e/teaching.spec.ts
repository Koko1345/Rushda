import { type Browser, expect, type Page, test } from "@playwright/test";
import { e2eAccounts, e2eFeedPost } from "./accounts";
import { signInAs, signUp, uniqueEmail } from "./helpers";

// Für Lehrer: Fragen-Übersicht und Statistik (Lehrer-Dashboard).
// Eine frisch registrierte Studentin fragt, schließt eine Lektion ab und
// macht ein Quiz mit einem Fehler – die Lehrerin sieht das alles.
test.describe.configure({ mode: "serial" });

const studentName = `Dashboard ${Math.floor(Math.random() * 1e6)}`;
const question = "Warum schreibt man Arabisch von rechts nach links?";
const quizLesson =
  "/bereiche/arabisch-lesen/das-arabische-alphabet/schrift-und-leserichtung";

async function newPage(browser: Browser): Promise<Page> {
  return (await browser.newContext()).newPage();
}

const questionItem = (page: Page) =>
  page.getByRole("link", {
    name: `Frage von ${studentName} zu ${e2eFeedPost.title}`,
  });

test("Studentin fragt, lernt und macht ein Quiz", async ({ page }) => {
  await signUp(page, studentName, uniqueEmail("dashboard"));

  // Frage unter dem Beitrag der Lehrerin.
  await page.goto("/entdecken");
  await page
    .getByRole("article", { name: e2eFeedPost.title })
    .getByRole("link", { name: e2eFeedPost.title })
    .click();
  await page.getByLabel("Deine Frage oder dein Kommentar").fill(question);
  await page.getByRole("button", { name: "Senden" }).click();
  await expect(
    page.getByRole("article", { name: `Kommentar von ${studentName}` }),
  ).toBeVisible();

  // Quiz mit einem Fehler, dann Lektion abschließen.
  await page.goto(quizLesson);
  const quiz = page.getByRole("region", {
    name: "Kurzer Check: Schrift und Leserichtung",
  });
  // Das Quiz läuft im Fokus-Modus (Lektionstext verdeckt).
  await quiz.getByRole("button", { name: "Quiz starten" }).click();
  await quiz
    .getByRole("group", { name: /Richtung/ })
    .getByLabel("von links nach rechts")
    .check();
  await quiz
    .getByRole("group", { name: /Wie viele Buchstaben/ })
    .getByLabel("28")
    .check();
  await quiz.getByRole("button", { name: "Abgeben" }).click();
  await expect(quiz.getByRole("status")).toHaveText("1 von 2 richtig");
  await page.getByRole("button", { name: "Zurück zur Lektion" }).click();
  await page.getByRole("button", { name: "Lektion abgeschlossen" }).click();
  await expect(page.getByRole("button", { name: "Rückgängig" })).toBeEnabled();

  // Studenten kommen weder an die Fragen-Übersicht noch an die Statistik.
  expect((await page.goto("/verwaltung/fragen"))?.status()).toBe(404);
  expect((await page.goto("/verwaltung/statistik"))?.status()).toBe(404);
  expect((await page.request.get("/api/v1/teaching/questions")).status()).toBe(
    403,
  );
});

test("Lehrerin: offene Frage finden, beantworten – dann ist sie erledigt", async ({
  page,
}) => {
  await signInAs(page, e2eAccounts.teacher);
  await page.goto("/verwaltung");
  await expect(
    page.getByRole("link", { name: /Fragen von Studenten/ }),
  ).toContainText("offen");
  await page.getByRole("link", { name: /Fragen von Studenten/ }).click();
  await expect(page).toHaveURL("/verwaltung/fragen");
  await expect(questionItem(page)).toContainText("Offen");

  await questionItem(page).click();
  await expect(page).toHaveURL(/\/beitraege\/.*#kommentar-/);
  const comment = page.getByRole("article", {
    name: `Kommentar von ${studentName}`,
  });
  await comment.getByRole("button", { name: "Antworten" }).click();
  await comment
    .getByLabel(`Antwort an ${studentName}`)
    .fill("Weil die Schrift so entstanden ist – mehr dazu in Lektion 1.");
  await comment.getByRole("button", { name: "Antworten" }).click();
  await expect(
    page
      .getByRole("article", {
        name: `Kommentar von ${e2eAccounts.teacher.name}`,
      })
      .filter({ hasText: "mehr dazu in Lektion 1" }),
  ).toBeVisible();

  await page.goto("/verwaltung/fragen");
  await expect(questionItem(page)).toHaveCount(0);
  await page.getByRole("link", { name: "Alle", exact: true }).click();
  await expect(questionItem(page)).toContainText("Beantwortet");
});

test("Lehrerin: Statistik zeigt Fortschritt und die schwierigste Frage", async ({
  page,
  browser,
}) => {
  await signInAs(page, e2eAccounts.teacher);
  await page.goto("/verwaltung/statistik");
  await page.getByRole("link", { name: /Das arabische Alphabet/ }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Das arabische Alphabet" }),
  ).toBeVisible();

  const row = page.getByRole("row").filter({ hasText: studentName });
  await expect(row).toContainText("%");
  await expect(row.getByRole("cell").nth(2)).toHaveText("50 %");

  const quiz = page.getByRole("article", {
    name: "Quiz: Kurzer Check: Schrift und Leserichtung",
  });
  await expect(quiz).toContainText("In welche Richtung wird Arabisch gelesen?");
  await expect(quiz).toContainText("von links nach rechts");

  // Fremde Kurse: Der Admin kennt die Adresse, für die Lehrerin gibt es sie nicht.
  const admin = await newPage(browser);
  await signInAs(admin, e2eAccounts.admin);
  await admin.goto("/verwaltung/statistik");
  const href = await admin
    .getByRole("link", { name: /Fiqh/ })
    .getAttribute("href");
  await admin.context().close();
  expect((await page.goto(href!))?.status()).toBe(404);
  const courseId = href!.split("/").pop();
  expect(
    (
      await page.request.get(`/api/v1/teaching/courses/${courseId}/stats`)
    ).status(),
  ).toBe(404);
});
