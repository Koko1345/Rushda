import { expect, test } from "@playwright/test";
import { signUp, uniqueEmail } from "./helpers";

// Sätze lesen auf dem Handy (läuft auch als Pixel 7 und iPhone 13).

test("neues Konto: Alltagssätze Wort für Wort antippen", async ({ page }) => {
  await signUp(page, "Lesen Mobil", uniqueEmail("lesen-mobil"));
  await page.goto("/bereiche/arabisch-lesen/vom-wort-zum-vers/kurze-saetze");
  const exercise = page.getByRole("region", {
    name: "Ausdrücke aus dem Alltag",
  });
  const greeting = exercise.getByRole("listitem", { name: "Zeile 1" });
  await greeting.getByRole("button", { name: "عَلَيْكُمْ" }).click();
  await expect(greeting.getByText(/ʿalaikum – „auf euch“/)).toBeVisible();
  await exercise.getByRole("button", { name: "Übersetzung" }).click();
  await expect(greeting.getByText("„Friede sei mit euch.“")).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
