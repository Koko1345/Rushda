import { expect, test } from "@playwright/test";
import { e2eFeedPost } from "./accounts";
import { signUp, uniqueEmail } from "./helpers";

// Lern-Feed auf dem Handy (läuft auch als Pixel 7 und iPhone 13). Frisches
// Konto – so stören sich die drei Projekte nicht gegenseitig.

test("neues Konto: Beitrag lesen, „Hilfreich“ und einem Lehrer folgen", async ({
  page,
}) => {
  await signUp(page, "Feed Mobil", uniqueEmail("feed"));
  await page.goto("/entdecken");
  const card = page.getByRole("article", { name: e2eFeedPost.title });
  await expect(card.getByText(e2eFeedPost.body)).toBeVisible();

  const helpful = card.getByRole("button", { name: /Hilfreich/ });
  await helpful.click();
  await expect(helpful).toHaveAttribute("aria-pressed", "true");

  await card.getByRole("link", { name: "E2E Lehrerin" }).click();
  await expect(page).toHaveURL(`/lehrer/${e2eFeedPost.channelSlug}`);
  await page.getByRole("button", { name: "Folgen" }).click();
  // Sichtbar ist "Gefolgt" sofort (optimistisch); erst wenn der Knopf wieder
  // klickbar ist, hat der Server gespeichert.
  await expect(page.getByRole("button", { name: "Gefolgt" })).toBeEnabled();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
