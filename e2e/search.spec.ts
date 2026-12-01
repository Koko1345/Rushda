import { expect, type Page, test } from "@playwright/test";
import { e2eAccounts, e2eFeedPost } from "./accounts";
import { signInAs } from "./helpers";

// Suche: gleiche Sichtbarkeitsregeln wie überall – Besucher finden gesperrte
// Inhalte nur über den Titel, Arabisch wird ohne Harakat verglichen.

async function searchFor(page: Page, query: string) {
  await page.getByRole("searchbox", { name: "Suchbegriff" }).fill(query);
  await page.getByRole("button", { name: "Suchen" }).click();
  await expect(page).toHaveURL(/\/suche\?q=/);
}

const lessonsGroup = (page: Page) =>
  page.getByRole("region", { name: "Lektionen" });

test("Besucher: Treffer im gesperrten Lektionstext bleiben verborgen", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Suche" }).click();
  await expect(page).toHaveURL("/suche");

  // „Punkte“ steht nur im Text einer gesperrten Lektion.
  await searchFor(page, "Punkte");
  await expect(page.getByText(/Keine Treffer für „Punkte“/)).toBeVisible();

  // Titel sind öffentlich – und ein Wortstamm reicht („vokal“ → „Vokale“).
  await searchFor(page, "vokal");
  await expect(
    lessonsGroup(page).getByRole("link", { name: /Die kurzen Vokale/ }),
  ).toBeVisible();

  // Beiträge: Text nur für Angemeldete – also kein Treffer im Text.
  await searchFor(page, "Angemeldete");
  await expect(page.getByRole("region", { name: "Beiträge" })).toHaveCount(0);
});

test("Studentin: Treffer im Text mit Markierung, Arabisch ohne Harakat", async ({
  page,
}) => {
  await signInAs(page, e2eAccounts.student);
  await page.goto("/suche?q=Punkte");
  const hit = lessonsGroup(page).getByRole("link", {
    name: /Buchstaben an verschiedenen Stellen/,
  });
  await expect(hit).toBeVisible();
  await expect(hit.locator("mark").first()).toHaveText(/Punkt/);

  // Mit Harakat gesucht, ohne Harakat im Text (und umgekehrt).
  await searchFor(page, "الطَّهَارَة");
  await expect(
    lessonsGroup(page).getByRole("link", {
      name: /Die Bedeutung der Reinheit/,
    }),
  ).toBeVisible();

  await searchFor(page, "Angemeldete");
  await expect(
    page
      .getByRole("region", { name: "Beiträge" })
      .getByRole("link", { name: new RegExp(e2eFeedPost.title) }),
  ).toBeVisible();

  // Die API liefert dasselbe – und lehnt zu kurze Anfragen ab.
  const api = await page.request.get("/api/v1/search?q=Punkte");
  expect((await api.json()).lessons.length).toBeGreaterThan(0);
  expect((await page.request.get("/api/v1/search?q=a")).status()).toBe(400);
});

test("Lehrerin findet Entwürfe in ihrem Kurs, Studentin nicht", async ({
  page,
  browser,
}) => {
  await signInAs(page, e2eAccounts.teacher);
  await page.goto("/suche?q=Geheime");
  await expect(
    lessonsGroup(page).getByRole("link", { name: /Geheime Lektion/ }),
  ).toBeVisible();

  const other = await (await browser.newContext()).newPage();
  await signInAs(other, e2eAccounts.student);
  await other.goto("/suche?q=Geheime");
  await expect(other.getByText(/Keine Treffer/)).toBeVisible();
  await other.context().close();
});
