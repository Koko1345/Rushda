import { expect, test } from "@playwright/test";
import { e2eFeedPost } from "./accounts";
import { signUp, uniqueEmail } from "./helpers";

// Fragen und Benachrichtigungen auf dem Handy (läuft auch als Pixel 7 und
// iPhone 13). Frisches Konto – so stören sich die drei Projekte nicht.

test("neues Konto: Frage stellen, antworten, melden-Formular, Glocke", async ({
  page,
}) => {
  // Eindeutiger Name: Die drei Projekte schreiben unter denselben Beitrag.
  const name = `Mobil ${Math.floor(Math.random() * 1e6)}`;
  await signUp(page, name, uniqueEmail("fragen"));
  await expect(
    page.getByRole("link", { name: "Benachrichtigungen", exact: true }),
  ).toBeVisible();

  await page.goto("/entdecken");
  await page
    .getByRole("article", { name: e2eFeedPost.title })
    .getByRole("link", { name: e2eFeedPost.title })
    .click();
  await expect(page).toHaveURL(/\/beitraege\/[0-9a-f-]{36}$/);

  await page
    .getByLabel("Deine Frage oder dein Kommentar")
    .fill("Gilt das auch für Hamza? همزة");
  await page.getByRole("button", { name: "Senden" }).click();
  const mine = page.getByRole("article", { name: `Kommentar von ${name}` });
  await expect(mine).toContainText("همزة");

  // Eine Antwort auf die eigene Frage erscheint darunter im selben Faden.
  await mine.getByRole("button", { name: "Antworten" }).click();
  await mine.getByLabel(`Antwort an ${name}`).fill("Nachtrag: mit Kasra");
  await mine.getByRole("button", { name: "Antworten" }).click();
  await expect(mine.filter({ hasText: "Nachtrag: mit Kasra" })).toBeVisible();

  await page.reload();
  await expect(mine).toHaveCount(2);
  await expect(mine.filter({ hasText: "Nachtrag: mit Kasra" })).toBeVisible();

  // Melden-Formular passt auf den Bildschirm (nicht absenden).
  await page.getByRole("button", { name: "Beitrag melden" }).click();
  await expect(page.getByText("Warum meldest du das?")).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);

  await page.goto("/benachrichtigungen");
  await expect(page.getByText(/Noch nichts Neues/)).toBeVisible();
});
