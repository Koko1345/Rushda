import { expect, type Page, test } from "@playwright/test";
import { e2eAccounts, e2eAlphabetLessons } from "./accounts";
import { signInAs } from "./helpers";

// Der Kurs „Arabisch lesen“: drei Kurse, die neue Übungsart „Sätze und Verse
// lesen“ und die Qur'an-Lektionen als Entwürfe (erst nach Prüfung sichtbar).

const section = "/bereiche/arabisch-lesen";
const signs = `${section}/lesen-mit-allen-zeichen`;
const verses = `${section}/vom-wort-zum-vers`;

async function lessonId(page: Page, path: string) {
  const response = await page.request.get(`/api/v1/sections/${path}`);
  expect(response.ok()).toBe(true);
  return (await response.json()).id as string;
}

test("Studentin: drei Kurse, Qur'an-Entwürfe bleiben verborgen", async ({
  page,
}) => {
  await signInAs(page, e2eAccounts.student);
  await page.goto(section);
  for (const title of [
    "Das arabische Alphabet",
    "Lesen mit allen Zeichen",
    "Vom Wort zum Vers",
  ]) {
    await expect(
      page.getByRole("link", { name: new RegExp(title) }),
    ).toBeVisible();
  }

  await page.goto(verses);
  await expect(
    page
      .getByRole("region", { name: "Lektionen" })
      .getByText("Kurze Sätze und Ausdrücke aus dem Alltag"),
  ).toBeVisible();
  await expect(page.getByText("Sūrat al-Fātiḥa")).toHaveCount(0);
  expect((await page.goto(`${verses}/al-fatiha`))?.status()).toBe(404);
});

test("Studentin: Satz Wort für Wort lesen, Umschrift und Übersetzung einblenden", async ({
  page,
}) => {
  await signInAs(page, e2eAccounts.student);
  await page.goto(`${signs}/hamzat-al-wasl`);
  const exercise = page.getByRole("region", { name: "Verbunden lesen" });
  const firstLine = exercise.getByRole("listitem", { name: "Zeile 1" });

  // Erst selbst lesen: Umschrift und Übersetzung sind verborgen.
  await expect(firstLine.getByText("bismi llāhi")).toHaveCount(0);
  await firstLine.getByRole("button", { name: "بِسْمِ" }).click();
  await expect(firstLine.getByText(/bismi – „im Namen“/)).toBeVisible();

  await exercise.getByRole("button", { name: "Umschrift" }).click();
  await expect(firstLine.getByText("bismi llāhi")).toBeVisible();
  await exercise.getByRole("button", { name: "Übersetzung" }).click();
  await expect(firstLine.getByText("„Im Namen Allahs“")).toBeVisible();
  await expect(
    firstLine.getByRole("button", { name: "Zeile 1 anhören" }),
  ).toBeEnabled();
});

test("Admin sieht die Fātiḥa als Entwurf – in Mushaf-Schrift mit Versnummern", async ({
  page,
}) => {
  await signInAs(page, e2eAccounts.admin);
  await page.goto(`${verses}/al-fatiha`);
  await expect(
    page.getByRole("article").getByText("Entwurf", { exact: true }).first(),
  ).toBeVisible();
  const surah = page.getByRole("region", { name: "Sūrat al-Fātiḥa" });
  await expect(surah.getByRole("listitem")).toHaveCount(7);
  await expect(surah.locator("p.quran").first()).toBeVisible();
  await expect(surah.getByRole("listitem", { name: "Vers 7" })).toContainText(
    "﴿٧﴾",
  );
});

test("Lehrerin legt eine Satz-Übung an – mit Hinweis bei fehlender Umschrift", async ({
  page,
}) => {
  await signInAs(page, e2eAccounts.teacher);
  const id = await lessonId(
    page,
    `arabisch-lesen/courses/das-arabische-alphabet/lessons/${e2eAlphabetLessons.quiz.slug}`,
  );
  await page.goto(`/verwaltung/lektionen/${id}`);
  await page.getByRole("link", { name: /Sätze und Verse lesen/ }).click();
  await expect(page.getByRole("heading", { name: "Neue Übung" })).toBeVisible();

  await page.getByLabel("Arabischer Text von Zeile 1").fill("بِسْمِ اللَّهِ");
  await page.getByLabel("Umschrift von Zeile 1").fill("bismi");
  // Zwei Wörter, eine Umschrift → sofortiger Hinweis im Formular …
  await expect(page.getByText("2 Wörter, aber 1 Umschriften")).toBeVisible();
  await page.getByLabel("Titel").fill("Basmala (Test)");
  // … und genaue Meldung vom Server.
  await page.getByRole("button", { name: "Übung anlegen" }).click();
  await expect(
    page.getByText("Zeile 1, Wort 2, Umschrift: Umschrift fehlt."),
  ).toBeVisible();

  await page.getByLabel("Umschrift von Zeile 1").fill("bismi llāhi");
  await page
    .getByLabel("Übersetzung von Zeile 1 (optional)")
    .fill("Im Namen Allahs");
  await page.getByRole("button", { name: "Übung anlegen" }).click();
  await expect(page).toHaveURL(`/verwaltung/lektionen/${id}#uebungen`);
  await expect(
    page.getByRole("list", { name: "Übungen" }).getByText("Basmala (Test)"),
  ).toBeVisible();
});
