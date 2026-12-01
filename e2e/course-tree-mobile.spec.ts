import { expect, test } from "@playwright/test";

// Inhaltsbaum auf dem Handy: zugeklappt hinter „Inhalt“ (läuft auch als
// Pixel 7 und iPhone 13).

test("Handy: Inhalt aufklappen und zur nächsten Lektion springen", async ({
  page,
}) => {
  const course = "/bereiche/arabisch-lesen/lesen-mit-allen-zeichen";
  await page.goto(`${course}/tanwin`);
  const tree = page.getByRole("navigation", { name: "Kursinhalt" });
  const link = tree.getByRole("link", { name: /Lange Vokale/ });
  const toggle = tree.getByRole("button", { name: "Inhalt" });
  // Dieselbe Datei läuft auch im Desktop-Projekt – dort ist der Baum offen.
  if (await toggle.isVisible()) {
    await expect(link).toBeHidden();
    await toggle.click();
  }
  await link.click();
  await expect(page).toHaveURL(`${course}/lange-vokale`);

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
