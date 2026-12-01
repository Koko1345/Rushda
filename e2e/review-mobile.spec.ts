import { expect, test } from "@playwright/test";
import { signUp, uniqueEmail } from "./helpers";

// Karteikarten auf dem Handy (läuft auch als Pixel 7 und iPhone 13).
// Frisches Konto – so stören sich die drei Projekte nicht.

test("neues Konto: Lektion abschließen, Karten antippen, Tagesziel wächst", async ({
  page,
}) => {
  await signUp(page, "Karten Mobil", uniqueEmail("karten-mobil"));
  // „Alphabet gemischt“: die Buchstaben der Lesetafel werden zu Karten.
  await page.goto(
    "/bereiche/arabisch-lesen/das-arabische-alphabet/alphabet-gemischt",
  );
  await page.getByRole("button", { name: "Lektion abgeschlossen" }).click();
  await expect(page.getByRole("button", { name: "Rückgängig" })).toBeEnabled();

  await page.goto("/wiederholen");
  const review = page.getByRole("region", { name: "Wiederholung" });
  await expect(review.getByLabel("Vorderseite")).toBeVisible();
  await review.getByRole("button", { name: "Umdrehen" }).click();
  await review.getByRole("button", { name: /^Nochmal/ }).click();
  // „Nochmal“: Die Karte kommt heute noch einmal dran.
  await expect(review.getByLabel("Vorderseite")).toBeVisible();
  await expect(page.getByRole("region", { name: "Tagesziel" })).toContainText(
    "Heute 2 von 10",
  );

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
