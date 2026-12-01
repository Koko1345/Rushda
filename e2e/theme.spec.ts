import { expect, type Page, test } from "@playwright/test";

/** Die Test-Designs liegen hinter dem Knopf „Test-Designs“ in der Kopfzeile. */
async function openDesigns(page: Page) {
  await page.getByRole("button", { name: "Test-Designs", exact: true }).click();
}

// Hell/Dunkel-Wahl gilt überall – auch auf Seiten, die React erst im Browser
// aufbaut (z. B. 404). Früher wurde sie dort ignoriert.

for (const theme of ["dark", "light"] as const) {
  test(`gewähltes Theme „${theme}“ gilt auch auf der 404-Seite`, async ({
    page,
  }) => {
    await page.addInitScript((value) => {
      localStorage.setItem("theme", value);
    }, theme);
    const response = await page.goto(
      "/beitraege/00000000-0000-4000-8000-000000000999",
    );
    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole("heading", { name: "Seite nicht gefunden" }),
    ).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);

    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
  });
}

test("Farbschema umschalten: Nacht bleibt gespeichert, auch auf der 404-Seite", async ({
  page,
}) => {
  await page.goto("/");
  const html = page.locator("html");
  await expect(html).not.toHaveAttribute("data-palette", /.*/);

  await openDesigns(page);
  await page.getByRole("button", { name: /Farbschema: Sand/ }).click();
  await expect(html).toHaveAttribute("data-palette", "nacht");
  const canvas = await page.evaluate(() =>
    getComputedStyle(document.documentElement)
      .getPropertyValue("--canvas")
      .trim(),
  );
  expect(canvas).toBe("#0f1829");

  // Neu laden: Die Wahl steht schon vor dem ersten Zeichnen fest.
  await page.goto("/beitraege/00000000-0000-4000-8000-000000000999");
  await expect(html).toHaveAttribute("data-palette", "nacht");

  await page.goto("/");
  await openDesigns(page);
  await page.getByRole("button", { name: /Farbschema: Nacht/ }).click();
  await expect(html).not.toHaveAttribute("data-palette", /.*/);
});

test("Designs A–D: an und wieder aus, Kalligrafie sichtbar", async ({
  page,
}) => {
  await page.goto("/");
  await openDesigns(page);
  const html = page.locator("html");
  const designs = page.getByRole("group", { name: "Test-Designs" });
  const canvas = () =>
    page.evaluate(() =>
      getComputedStyle(document.documentElement)
        .getPropertyValue("--canvas")
        .trim(),
    );

  for (const [letter, palette, color] of [
    ["A", "dunkelgruen", "#07392f"],
    ["B", "petrol-mint", "#063d41"],
    ["C", "perlgrau", "#ecefeb"],
    ["D", "anthrazit", "#151b1a"],
    ["AH1", "ah", "#f8f4ea"],
    ["AH3", "ah3", "#f8f4ea"],
  ] as const) {
    const button = designs.getByRole("button", {
      name: new RegExp(`^Design ${letter}:`),
    });
    await button.click();
    await expect(html).toHaveAttribute("data-palette", palette);
    expect(await canvas()).toBe(color);
    expect(
      await page
        .locator(".watermark")
        .evaluate((element) => getComputedStyle(element).display),
    ).toBe("block");
    await button.click();
    await expect(html).not.toHaveAttribute("data-palette", /.*/);
  }

  await designs.getByRole("button", { name: /^Design B:/ }).click();
  await page.reload();
  await expect(html).toHaveAttribute("data-palette", "petrol-mint");
});

test("Designs 4–7: zwei Fassungen → zurück zu Sand", async ({ page }) => {
  await page.goto("/");
  await openDesigns(page);
  const html = page.locator("html");
  const designs = page.getByRole("group", { name: "Test-Designs" });
  const canvas = () =>
    page.evaluate(() =>
      getComputedStyle(document.documentElement)
        .getPropertyValue("--canvas")
        .trim(),
    );

  for (const [number, dark, light, darkColor, lightColor] of [
    ["4", "vier", "vier-hell", "#023530", "#f0e8dc"],
    ["5", "fuenf", "fuenf-hell", "#125b62", "#ebf7f9"],
    // Bei 6 zuerst die helle Fassung, dann die dunkle.
    ["6", "sechs", "sechs-dunkel", "#f5f5f5", "#0e0e0e"],
    ["7", "sieben", "sieben-dunkel", "#f5f5f5", "#0e0e0e"],
  ] as const) {
    const button = designs.getByRole("button", {
      name: new RegExp(`^Design ${number}:`),
    });
    await button.click();
    await expect(html).toHaveAttribute("data-palette", dark);
    expect(await canvas()).toBe(darkColor);
    await button.click();
    await expect(html).toHaveAttribute("data-palette", light);
    expect(await canvas()).toBe(lightColor);
  }

  await page.reload();
  await expect(html).toHaveAttribute("data-palette", "sieben-dunkel");
  await openDesigns(page);
  await designs.getByRole("button", { name: /^Design 7:/ }).click();
  await expect(html).not.toHaveAttribute("data-palette", /.*/);

  // Schneller Doppelklick: der zweite Klick darf nicht den alten Stand nehmen.
  await designs.getByRole("button", { name: /^Design 4:/ }).dblclick();
  await expect(html).toHaveAttribute("data-palette", "vier-hell");
});
