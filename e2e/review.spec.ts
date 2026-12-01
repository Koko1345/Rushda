import { expect, type Page, test } from "@playwright/test";
import { e2eAccounts } from "./accounts";
import { signInAs, signUp, uniqueEmail } from "./helpers";

// Karteikarten und Tagesziel: Karten entstehen aus abgeschlossenen Lektionen
// (Übungen + Lehrer-Karten) und aus falsch beantworteten Quizfragen.
// Die Lehrerin legt zuerst eine eigene Karte an → nacheinander ausführen.
test.describe.configure({ mode: "serial" });

const lessonPath =
  "/bereiche/arabisch-lesen/das-arabische-alphabet/schrift-und-leserichtung";
const teacherCard = {
  front: "Leserichtung",
  back: "von rechts nach links",
};
let lessonId = "";

const goal = (page: Page) => page.getByRole("region", { name: "Tagesziel" });
const review = (page: Page) =>
  page.getByRole("region", { name: "Wiederholung" });

test("Lehrerin legt eine Karteikarte zur Lektion an", async ({ page }) => {
  await signInAs(page, e2eAccounts.teacher);
  await page.goto(lessonPath);
  await page.getByRole("link", { name: "Bearbeiten" }).click();
  await expect(page).toHaveURL(/\/verwaltung\/lektionen\/[0-9a-f-]{36}$/);
  lessonId = page.url().split("/").pop()!;

  const section = page.locator("#karteikarten");
  // Ohne arabische Schrift keine Aussprache – verständlicher Fehler.
  await section.getByLabel("Vorderseite").fill(teacherCard.front);
  await section.getByLabel("Rückseite").fill(teacherCard.back);
  await section.getByLabel(/^Aussprache/).fill("kitab");
  await section.getByRole("button", { name: "Karte hinzufügen" }).click();
  await expect(
    section.getByText("Muss arabische Schrift enthalten."),
  ).toBeVisible();

  await section.getByLabel(/^Aussprache/).fill("");
  await section.getByRole("button", { name: "Karte hinzufügen" }).click();
  await expect(
    section.getByRole("listitem", { name: `Karte: ${teacherCard.front}` }),
  ).toBeVisible();
  // Formular ist wieder leer für die nächste Karte.
  await expect(section.getByLabel("Vorderseite")).toHaveValue("");
});

test("Studentin: Lektion abschließen, Quizfehler – alles landet in der Wiederholung", async ({
  page,
  browser,
}) => {
  await signUp(page, "Karten Lernerin", uniqueEmail("karten"));

  // Studenten kommen nicht an den Karten-Editor – für sie „gibt es“ ihn nicht.
  expect(
    (await page.request.get(`/api/v1/lessons/${lessonId}/flashcards`)).status(),
  ).toBe(404);

  // Am Anfang: nichts fällig, Tagesziel 0 von 10.
  await page.goto("/wiederholen");
  await expect(page.getByText("Heute ist nichts fällig.")).toBeVisible();
  await expect(goal(page)).toContainText("Heute 0 von 10 Lernschritten");

  // Quiz mit einem Fehler, dann Lektion abschließen (= 2 Lernschritte).
  await page.goto(lessonPath);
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

  // Zwei Karten: die falsche Quizfrage (zuerst, sie ist fällig) und die Karte
  // der Lehrerin. (Die Übung „Dein erstes Wort“ gibt es seit 26.11.2026 nicht
  // mehr.) Eine Karte „Nochmal“ – sie kommt heute noch einmal dran.
  await page.goto("/wiederholen");
  await expect(goal(page)).toContainText("Heute 2 von 10 Lernschritten");
  await expect(review(page)).toContainText("Noch 2 Karten");
  await expect(review(page)).toContainText(
    "In welche Richtung wird Arabisch gelesen?",
  );

  const fronts: string[] = [];
  for (let i = 0; i < 3; i++) {
    const front = review(page).getByLabel("Vorderseite");
    fronts.push((await front.innerText()).trim());
    await review(page).getByRole("button", { name: "Umdrehen" }).click();
    await expect(review(page).getByLabel("Rückseite")).toBeVisible();
    await review(page)
      .getByRole("button", { name: i === 0 ? /^Nochmal/ : /^Gewusst/ })
      .click();
  }
  expect(fronts).toEqual(
    expect.arrayContaining([
      "In welche Richtung wird Arabisch gelesen?",
      teacherCard.front,
    ]),
  );
  await expect(
    page.getByText("Geschafft – für heute ist alles wiederholt."),
  ).toBeVisible();
  await expect(goal(page)).toContainText("Heute 5 von 10 Lernschritten");
  // Warten, bis der Server alle Bewertungen gespeichert hat.
  await expect(page.locator("[aria-busy='false']")).toHaveCount(1);

  // Nach dem Neuladen: gespeichert, heute nichts mehr fällig.
  await page.reload();
  await expect(page.getByText("Heute ist nichts fällig.")).toBeVisible();
  await expect(goal(page)).toContainText("Heute 5 von 10 Lernschritten");

  // Tagesziel auf 5 senken → erreicht, Serie beginnt.
  await page.goto("/profil");
  await page.getByText("Tagesziel ändern").click();
  await page.getByLabel("Locker – 5 Lernschritte").check();
  await page.getByRole("button", { name: "Tagesziel speichern" }).click();
  await expect(page.getByText("Tagesziel gespeichert.")).toBeVisible();
  await expect(goal(page)).toContainText("Heute 5 von 5 Lernschritten");
  await expect(goal(page)).toContainText("Serie: 1 Tag");
  await expect(goal(page)).toContainText("Tagesziel erreicht");

  // Besucher haben keine Wiederholung.
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto("/wiederholen");
  await expect(visitor).toHaveURL("/anmelden");
  expect((await visitor.request.get("/api/v1/me/review")).status()).toBe(401);
  await visitor.context().close();
});

test("Erfundene Karten lassen sich nicht bewerten", async ({ page }) => {
  await signUp(page, "Karten Test", uniqueEmail("karten-api"));
  const response = await page.request.post("/api/v1/me/review", {
    data: { cardKey: "letter:ba", rating: "good" },
  });
  expect(response.status()).toBe(404);
});
