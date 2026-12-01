import { expect, type Page, test } from "@playwright/test";
import { e2eAccounts } from "./accounts";
import { signInAs, trackAudio } from "./helpers";

// Übungsart „Lesetafel“: Karten antippen und hören, der Reihe nach / gemischt,
// selbst prüfen – und eine Tafel per „Mehrere einfügen“ anlegen.
test.describe.configure({ mode: "serial" });

const course = "/bereiche/arabisch-lesen/das-arabische-alphabet";

async function lessonId(page: Page, slug: string) {
  const response = await page.request.get(
    `/api/v1/sections/arabisch-lesen/courses/das-arabische-alphabet/lessons/${slug}`,
  );
  expect(response.ok()).toBe(true);
  return (await response.json()).id as string;
}

test("Student liest die Tafel: antippen, hören, Umschrift, Reihenfolge", async ({
  page,
}) => {
  await signInAs(page, e2eAccounts.student);
  const audio = await trackAudio(page);
  await page.goto(`${course}/kurze-vokale`);

  const grid = page.getByRole("region", {
    name: "Lesetafel: getrennt und zusammen",
  });
  const cards = grid.getByRole("list", { name: "Karten" });
  await expect(cards.getByRole("listitem")).toHaveCount(4);

  // Antippen: Aufnahme läuft, Umschrift und Bedeutung erscheinen darunter.
  await cards.getByRole("button", { name: "Karte 1: كَتَبَ" }).click();
  await expect.poll(audio.endedCount).toBe(1);
  await expect(grid.getByText("– „er schrieb“")).toBeVisible();

  // Umschrift unter allen Karten.
  await expect(cards.getByText("darasa")).toHaveCount(0);
  await grid.getByRole("button", { name: "Umschrift" }).click();
  await expect(cards.getByText("darasa")).toBeVisible();

  // Wort-Tafeln: nur der Reihe nach, ohne Knöpfe zur Reihenfolge.
  const fatha = page.getByRole("region", {
    name: "Lesetafel: Wörter mit Fatha",
  });
  const fathaCards = fatha.getByRole("list", { name: "Karten" });
  await expect(fatha.getByRole("button", { name: "Gemischt" })).toHaveCount(0);
  await expect(
    fatha.getByRole("button", { name: "Der Reihe nach" }),
  ).toHaveCount(0);
  const dhahaba = fathaCards.getByRole("button", { name: "Karte 1: ذَهَبَ" });
  await expect(dhahaba).toBeVisible();

  // Die große Silben-Tafel lässt sich mischen – „Der Reihe nach“ stellt die
  // Ordnung wieder her (erste Karte: Alif mit a, i, u).
  const syllables = page.getByRole("region", {
    name: "Lesetafel: Fatḥa, Kasra, Ḍamma an allen Buchstaben",
  });
  await syllables.getByRole("button", { name: "Gemischt" }).click();
  await expect(
    syllables.getByRole("button", { name: "Gemischt" }),
  ).toHaveAttribute("aria-pressed", "true");
  await syllables.getByRole("button", { name: "Der Reihe nach" }).click();
  await expect(
    syllables
      .getByRole("list", { name: "Karten" })
      .getByRole("group", { name: /^Karte 1: / })
      .getByRole("button", { name: "أَ anhören" }),
  ).toBeVisible();

  // „Vokale farbig“: Legende, alle drei Buchstaben mit Fatha = a (rot).
  await expect(fatha.getByLabel("Farben der Vokale")).toBeVisible();
  await expect(dhahaba.locator('[data-vowel="a"]')).toHaveCount(3);
  // Die andere Tafel ist nicht farbig.
  await expect(grid.locator("[data-vowel]")).toHaveCount(0);
});

test("Quiz: aufdecken, bewerten, nur die Fehler wiederholen", async ({
  page,
}) => {
  await signInAs(page, e2eAccounts.student);
  await page.goto(`${course}/kurze-vokale`);
  const grid = page.getByRole("region", {
    name: "Lesetafel: getrennt und zusammen",
  });
  await grid.getByRole("button", { name: "Quiz", exact: true }).click();

  for (let i = 1; i <= 4; i++) {
    await expect(grid.getByText(`Karte ${i} von 4`)).toBeVisible();
    await grid.getByRole("button", { name: "Aufdecken" }).click();
    // Die erste Karte (كَتَبَ) muss noch geübt werden.
    await grid
      .getByRole("button", { name: i === 1 ? "Nochmal" : "Kann ich" })
      .click();
  }
  await expect(
    grid.getByText("3 von 4 Karten konntest du schon."),
  ).toBeVisible();
  await expect(
    grid.getByRole("list", { name: "Nochmal üben" }).getByText("كَتَبَ"),
  ).toBeVisible();

  await grid.getByRole("button", { name: "Nur diese wiederholen" }).click();
  await expect(grid.getByText("Karte 1 von 1")).toBeVisible();
  await grid.getByRole("button", { name: "Aufdecken" }).click();
  await expect(grid.getByText("kataba", { exact: true })).toBeVisible();
  await grid.getByRole("button", { name: "Kann ich" }).click();
  await expect(grid.getByText("Sehr gut – alle gekonnt!")).toBeVisible();
  await grid.getByRole("button", { name: "Zurück zur Lektion" }).click();
  await expect(grid.getByRole("list", { name: "Karten" })).toBeVisible();
});

test("Lehrerin legt eine Lesetafel per „Mehrere einfügen“ an und löscht sie", async ({
  page,
}) => {
  await signInAs(page, e2eAccounts.teacher);
  const id = await lessonId(page, "buchstaben-verbinden");
  await page.goto(`/verwaltung/lektionen/${id}`);
  await page.getByRole("link", { name: /Lesetafel/ }).click();
  await expect(page.getByRole("heading", { name: "Neue Übung" })).toBeVisible();

  await page.getByText("Mehrere Karten auf einmal einfügen").click();
  await page
    .getByLabel(/Eine Karte pro Zeile/)
    .fill("بَابَ | bāba\nدَرَجَ | daraja | | دَ رَ");
  await page.getByRole("button", { name: "Karten übernehmen" }).click();
  // Die drei vorbereiteten leeren Zeilen sind ersetzt.
  await expect(page.getByLabel("Karte 1 (Arabisch)")).toHaveValue("بَابَ");
  await expect(page.getByLabel("Karte 3 (Arabisch)")).toHaveCount(0);
  await page.getByLabel("Titel").fill("Tafel (Test)");

  // Die Teile von Karte 2 ergeben das Wort nicht → genauer Hinweis.
  await page.getByRole("button", { name: "Übung anlegen" }).click();
  await expect(
    page.getByText("Karte 2: Die Teile ergeben zusammen nicht das Wort."),
  ).toBeVisible();
  await page
    .getByLabel("Teile von Karte 2 (optional, mit Leerzeichen)")
    .fill("دَ رَ جَ");
  // Vokale farbig + in Karte 1 das lange ā (2. Buchstabe) markieren.
  await page.getByLabel(/Vokale farbig/).check();
  const picker = page.getByRole("group", {
    name: "Buchstaben markieren in Karte 1",
  });
  await picker.getByRole("button", { name: "Buchstabe 2: ا" }).click();
  await expect(
    picker.getByRole("button", { name: "Buchstabe 2: ا" }),
  ).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "Übung anlegen" }).click();
  await expect(page).toHaveURL(`/verwaltung/lektionen/${id}#uebungen`);

  // So sehen es die Lernenden: Legende, Vokalfarben, markierter Buchstabe.
  await page.goto(`${course}/buchstaben-verbinden`);
  const grid = page.getByRole("region", { name: "Tafel (Test)" });
  await expect(grid.getByLabel("Farben der Vokale")).toBeVisible();
  const first = grid.getByRole("button", { name: /^Karte \d: بَابَ$/ });
  // Mit unsichtbarem Verbinder (ZWJ) davor – das ب verbindet sich nach links.
  await expect(first.locator("[data-mark]")).toHaveText("‍ا");
  await expect(first.locator('[data-vowel="a"]')).toHaveCount(2);

  // Wieder öffnen: Teile und Markierung stehen da; dann löschen.
  await page.goto(`/verwaltung/lektionen/${id}`);
  await page
    .getByRole("list", { name: "Übungen" })
    .getByRole("link", { name: "Tafel (Test)" })
    .click();
  await expect(
    page.getByLabel("Teile von Karte 2 (optional, mit Leerzeichen)"),
  ).toHaveValue("دَ رَ جَ");
  await expect(
    page
      .getByRole("group", { name: "Buchstaben markieren in Karte 1" })
      .getByRole("button", { name: "Buchstabe 2: ا" }),
  ).toHaveAttribute("aria-pressed", "true");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Übung löschen" }).click();
  await expect(page).toHaveURL(`/verwaltung/lektionen/${id}#uebungen`);
  await expect(
    page.getByRole("list", { name: "Übungen" }).getByText("Tafel (Test)"),
  ).toHaveCount(0);
});

test("stark betonte Buchstaben: Übersicht, Buchstabenseite und „Alphabet gemischt“", async ({
  page,
}) => {
  await page.goto("/buchstaben");
  const letters = page.getByRole("list", { name: "Buchstaben" });
  // Sieben Kacheln tragen den Hinweis als Text (nicht nur als Farbe).
  await expect(letters.getByText("stark betont", { exact: true })).toHaveCount(
    7,
  );

  await page.goto("/buchstaben/qaf");
  await expect(page.getByText("Stark betont:")).toBeVisible();
  await page.goto("/buchstaben/ba");
  await expect(page.getByText("Stark betont:")).toHaveCount(0);

  await signInAs(page, e2eAccounts.student);
  await page.goto(`${course}/alphabet-gemischt`);
  const grid = page.getByRole("region", { name: "Alphabet gemischt" });
  await expect(
    grid.getByRole("list", { name: "Karten" }).getByRole("listitem"),
  ).toHaveCount(28);
  await expect(grid.locator("[data-mark]")).toHaveCount(7);
});

test("Alphabet gemischt: vorne ohne Umschrift und Ton, Antippen dreht die Karte", async ({
  page,
}) => {
  await signInAs(page, e2eAccounts.student);
  const audio = await trackAudio(page);
  await page.goto(`${course}/alphabet-gemischt`);
  const grid = page.getByRole("region", { name: "Alphabet gemischt" });
  // Keine Umschrift-Taste, keine Namen auf den Vorderseiten.
  await expect(grid.getByRole("button", { name: "Umschrift" })).toHaveCount(0);
  const ba = grid.getByRole("button", { name: /^Karte \d+: ب – umdrehen$/ });
  await ba.click();
  // Umdrehen spielt nichts ab – erst der Knopf auf der Rückseite.
  const back = grid.locator("[data-flipped=true]");
  await expect(back).toHaveCount(1);
  await expect(back.getByText("Bā", { exact: true })).toBeVisible();
  expect(await audio.endedCount()).toBe(0);
  await back.getByRole("button", { name: "Bā anhören" }).click();
  await expect.poll(audio.endedCount).toBe(1);
  // Zurückdrehen – einzeln oder alle.
  await back.getByRole("button", { name: /zurückdrehen$/ }).click();
  await expect(grid.locator("[data-flipped=true]")).toHaveCount(0);
  await ba.click();
  await grid.getByRole("button", { name: "Alle zurückdrehen" }).click();
  await expect(grid.locator("[data-flipped=true]")).toHaveCount(0);
});

test("Kurze Vokale: Lesetafel mit drei Silben je Karte, jede mit eigenem Ton", async ({
  page,
}) => {
  await signInAs(page, e2eAccounts.student);
  const audio = await trackAudio(page);
  await page.goto(`${course}/kurze-vokale`);
  const grid = page.getByRole("region", {
    name: "Lesetafel: Fatḥa, Kasra, Ḍamma an allen Buchstaben",
  });
  const cards = grid.getByRole("list", { name: "Karten" });
  await expect(cards.getByRole("listitem")).toHaveCount(28);
  const card = cards.getByRole("group", { name: /^Karte \d+: بَ بِ بُ$/ });
  await expect(card.getByRole("button")).toHaveCount(3);
  await card.getByRole("button", { name: "بِ anhören" }).click();
  await expect.poll(audio.endedCount).toBe(1);
  await grid.getByRole("button", { name: "Umschrift" }).click();
  await expect(card.getByText("bi", { exact: true })).toBeVisible();
});

test("Level 2: Tafel „langes ā“ markiert den Langvokal, Tanwīn-Tafeln sind farbig", async ({
  page,
}) => {
  await signInAs(page, e2eAccounts.student);
  const level2 = "/bereiche/arabisch-lesen/lesen-mit-allen-zeichen";
  await page.goto(`${level2}/lange-vokale`);
  const longA = page.getByRole("region", { name: "Lesetafel: langes ā" });
  const qala = longA.getByRole("button", { name: /^Karte \d+: قَالَ$/ });
  // قَ | ا | لَ – das Alif ist markiert.
  await expect(qala.locator("[data-mark]")).toHaveText("‍ا");

  await page.goto(`${level2}/tanwin`);
  for (const name of ["an", "in", "un"]) {
    const grid = page.getByRole("region", {
      name: `Lesetafel: Tanwīn „${name}“`,
    });
    await expect(grid.getByLabel("Farben der Vokale")).toBeVisible();
  }
});

test("Level 2: Lektion zum Wort Allāh", async ({ page }) => {
  await signInAs(page, e2eAccounts.student);
  const level2 = "/bereiche/arabisch-lesen/lesen-mit-allen-zeichen";

  await page.goto(`${level2}/das-wort-allah`);
  const light = page.getByRole("region", {
    name: "Lesetafel: helles Lām (nach i)",
  });
  const bismillah = light.getByRole("button", {
    name: /^Karte \d+: بِسْمِ اللَّهِ$/,
  });
  // Markiert ist das ganze Wort „Allāh“ (ein Block).
  await expect(bismillah.locator("[data-mark]")).toHaveCount(1);
  await expect(
    page.getByRole("region", { name: "Quiz: Das Wort Allāh" }),
  ).toBeVisible();
});

test("Qur'an-Lektion als Entwurf: Admin sieht sie, Studenten nicht", async ({
  page,
}) => {
  const url = "/bereiche/arabisch-lesen/vom-wort-zum-vers/al-fatiha";
  await signInAs(page, e2eAccounts.student);
  const hidden = await page.goto(url);
  expect(hidden?.status()).toBe(404);

  // Abmelden (Cookies weg), dann als Admin.
  await page.context().clearCookies();
  await signInAs(page, e2eAccounts.admin);
  await page.goto(url);
  await expect(
    page.getByRole("heading", { level: 1, name: /Sūrat al-Fātiḥa/ }),
  ).toBeVisible();
});
