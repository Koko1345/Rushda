import { expect, test } from "@playwright/test";

// Suche auf dem Handy (läuft auch als Pixel 7 und iPhone 13): Lupe in der
// Kopfzeile, Ergebnis antippen. Ohne Konto – ändert keine Daten.

test("Lupe → suchen → Lektion öffnen", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Suche" }).click();
  await page
    .getByRole("searchbox", { name: "Suchbegriff" })
    .fill("Leserichtung");
  await page.getByRole("button", { name: "Suchen" }).click();
  await page
    .getByRole("region", { name: "Lektionen" })
    .getByRole("link", { name: /Schrift und Leserichtung/ })
    .click();
  await expect(page).toHaveURL(/schrift-und-leserichtung$/);

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
