import { expect, test } from "@playwright/test";
import { signUp, uniqueEmail } from "./helpers";

// Notizen auf dem Handy (läuft auch als Pixel 7 und iPhone 13): tippen,
// Harakat-Taste, automatisch gespeichert. Frisches Konto.

test("neues Konto: Notiz mit Harakat-Taste schreiben", async ({ page }) => {
  await signUp(page, "Notiz Mobil", uniqueEmail("notiz-mobil"));
  await page.goto(
    "/bereiche/arabisch-lesen/das-arabische-alphabet/kurze-vokale",
  );
  const field = page.getByLabel("Meine Notizen zu dieser Lektion");
  const region = page.getByRole("region", { name: "Meine Notizen" });
  await field.fill("Ba mit Fatha: ب");
  await region
    .getByRole("button", { name: "Fatha einfügen", exact: true })
    .click();
  await expect(field).toHaveValue("Ba mit Fatha: بَ");
  await expect(region.getByText("Gespeichert ✓")).toBeVisible();

  await page.reload();
  await expect(field).toHaveValue("Ba mit Fatha: بَ");

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
