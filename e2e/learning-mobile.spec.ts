import { expect, test } from "@playwright/test";
import { signUp, uniqueEmail } from "./helpers";

// Phase 5 auf dem Handy (läuft auch als Pixel 7 und iPhone 13, siehe
// playwright.config.ts). Nutzt ein frisch registriertes Konto – so stören sich
// die Läufe in den drei Projekten nicht gegenseitig.

const lesson =
  "/bereiche/arabisch-lesen/das-arabische-alphabet/schrift-und-leserichtung";

test("neues Konto: Quiz ablegen und Lektion abschließen", async ({ page }) => {
  await signUp(page, "Mobil Test", uniqueEmail("mobil"));
  await page.goto(lesson);

  const quiz = page.getByRole("region", {
    name: "Kurzer Check: Schrift und Leserichtung",
  });
  // Das Quiz läuft im Fokus-Modus (Lektionstext verdeckt).
  await quiz.getByRole("button", { name: "Quiz starten" }).click();
  await quiz
    .getByRole("group", { name: /Richtung/ })
    .getByLabel("von rechts nach links")
    .check();
  await quiz
    .getByRole("group", { name: /Wie viele Buchstaben/ })
    .getByLabel("28")
    .check();
  await quiz.getByRole("button", { name: "Abgeben" }).click();
  await expect(quiz.getByRole("status")).toHaveText("2 von 2 richtig");
  await expect(
    quiz.getByText(/von rechts nach links geschrieben/),
  ).toBeVisible();
  await page.getByRole("button", { name: "Zurück zur Lektion" }).click();

  await page.getByRole("button", { name: "Lektion abgeschlossen" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Lektion abgeschlossen" }),
  ).toBeVisible();
  // Der Haken erscheint sofort (optimistisch) – erst wenn "Rückgängig" wieder
  // klickbar ist, hat der Server fertig gespeichert.
  await expect(page.getByRole("button", { name: "Rückgängig" })).toBeEnabled();

  await page.goto("/");
  await expect(
    page
      .getByRole("region", { name: "Weiterlernen" })
      .getByText("Das arabische Alphabet"),
  ).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
