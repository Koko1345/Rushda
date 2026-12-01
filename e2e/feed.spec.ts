import { type Browser, expect, type Page, test } from "@playwright/test";
import { e2eAccounts, e2eFeedPost } from "./accounts";
import { testFiles } from "./fixtures";
import { signInAs } from "./helpers";

// Lern-Feed, Paket 1: Lehrer veröffentlichen (sofort sichtbar, nur in Bereichen
// mit eigenem Kurs), Besucher sehen nur eine Vorschau, Studenten reagieren,
// merken und folgen, der Admin blendet aus.
// Die Tests bauen aufeinander auf → nacheinander ausführen.
test.describe.configure({ mode: "serial" });

const newTitle = "Die Shadda in 60 Sekunden";
const newBody = "Die Shadda verdoppelt einen Buchstaben: بَّ";

async function as(
  browser: Browser,
  account: { email: string; password: string },
): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await signInAs(page, account);
  return page;
}

const postInFeed = (page: Page, title: string) =>
  page.getByRole("article", { name: title });

test("Besucher sehen nur eine Vorschau – ohne Text", async ({ page }) => {
  await page.goto("/entdecken");
  await expect(postInFeed(page, e2eFeedPost.title)).toBeVisible();
  await expect(page.getByText(/Sieh dir alle Beiträge an/)).toBeVisible();
  expect(await page.content()).not.toContain(e2eFeedPost.body);

  const api = await (await page.request.get("/api/v1/feed")).json();
  expect(api.teaser).toBe(true);
  expect(api.posts[0].body).toBeNull();

  await postInFeed(page, e2eFeedPost.title)
    .getByRole("link", { name: e2eFeedPost.title })
    .click();
  await expect(
    page.getByText(/Den ganzen Beitrag siehst du mit einem kostenlosen Konto/),
  ).toBeVisible();
  expect(await page.content()).not.toContain(e2eFeedPost.body);
});

test("Studenten können nichts veröffentlichen", async ({ page }) => {
  await signInAs(page, e2eAccounts.student);
  const response = await page.goto("/verwaltung/beitraege/neu");
  expect(response?.status()).toBe(404);
});

test("Lehrerin: Entwurf mit Video – erst nach „Veröffentlichen“ sichtbar", async ({
  page,
  browser,
}) => {
  await signInAs(page, e2eAccounts.teacher);
  await page.goto("/verwaltung/beitraege/neu");
  // Nur Bereiche mit eigenem Kurs: Lesen (Arabisch) ja, Wissen (Fiqh) nein.
  const section = page.getByLabel("Bereich");
  await expect(section.locator("option")).toHaveText(["Lesen"]);
  await page.getByLabel("Passt zu Lektion (optional)").selectOption({
    label: "Das arabische Alphabet: Die kurzen Vokale (Harakat)",
  });
  await page.getByLabel("Titel").fill(newTitle);
  await page.getByLabel("Text").fill(newBody);
  await page.getByRole("button", { name: "Entwurf speichern" }).click();
  await expect(page).toHaveURL(/\/verwaltung\/beitraege\/[0-9a-f-]{36}$/);
  const postId = page.url().split("/").pop()!;

  await page
    .getByLabel("Video, Bild oder Audio hinzufügen")
    .setInputFiles(testFiles.mp4);
  await expect(page.locator("video")).toHaveCount(1, { timeout: 30_000 });

  // Entwurf: Für Studenten "gibt es nicht".
  const student = await as(browser, e2eAccounts.student);
  expect((await student.request.get(`/api/v1/posts/${postId}`)).status()).toBe(
    404,
  );

  await page.getByRole("button", { name: "Veröffentlichen" }).click();
  await expect(page.getByText("Veröffentlicht", { exact: true })).toBeVisible();

  // Sofort sichtbar – ohne Freigabe.
  await student.goto("/entdecken");
  const card = postInFeed(student, newTitle);
  await expect(card).toBeVisible();
  await expect(card.locator("video")).toHaveCount(1);
  await expect(
    card.getByRole("link", { name: /Passt zu Lektion: Die kurzen Vokale/ }),
  ).toBeVisible();
  await student.context().close();
});

test("Studentin: Hilfreich, Merken und Folgen bleiben gespeichert", async ({
  page,
}) => {
  await signInAs(page, e2eAccounts.student);
  await page.goto("/entdecken");
  const card = postInFeed(page, newTitle);
  const helpful = card.getByRole("button", { name: /Hilfreich/ });
  await helpful.click();
  await expect(helpful).toHaveAttribute("aria-pressed", "true");
  await expect(helpful).toContainText("1");
  await card.getByRole("button", { name: "Merken" }).click();
  await expect(card.getByRole("button", { name: "Gemerkt" })).toBeVisible();
  // Warten, bis der Server beides bestätigt hat – Neuladen bricht es sonst ab.
  // (Nicht "networkidle": Im Produktions-Build lädt Next.js Links vorab.)
  await expect(card.getByRole("group", { name: "Reaktionen" })).toHaveAttribute(
    "aria-busy",
    "false",
  );

  await page.reload();
  await expect(
    postInFeed(page, newTitle).getByRole("button", { name: /Hilfreich/ }),
  ).toHaveAttribute("aria-pressed", "true");

  await page.goto("/profil");
  await expect(
    page.getByRole("region", { name: "Gemerkte Beiträge" }),
  ).toContainText(newTitle);

  // Folgen: danach steht der Beitrag unter "Gefolgt".
  await page.goto(`/lehrer/${e2eFeedPost.channelSlug}`);
  await page.getByRole("button", { name: "Folgen" }).click();
  // Sichtbar ist "Gefolgt" sofort (optimistisch); erst wenn der Knopf wieder
  // klickbar ist, hat der Server gespeichert.
  await expect(page.getByRole("button", { name: "Gefolgt" })).toBeEnabled();
  await page.goto("/entdecken?gefolgt");
  await expect(postInFeed(page, newTitle)).toBeVisible();
});

test("Admin blendet aus – Studenten sehen den Beitrag nicht mehr", async ({
  page,
  browser,
}) => {
  await signInAs(page, e2eAccounts.admin);
  await page.goto("/verwaltung/beitraege");
  await page.getByRole("link", { name: new RegExp(newTitle) }).click();
  await page
    .getByLabel("Grund (sieht der Verfasser)")
    .fill("Bitte Quelle ergänzen");
  await page.getByRole("button", { name: "Ausblenden" }).click();
  await expect(
    page.getByText(/Von der Moderation ausgeblendet: Bitte Quelle ergänzen/),
  ).toBeVisible();
  const postId = page.url().split("/").pop()!;

  const student = await as(browser, e2eAccounts.student);
  await student.goto("/entdecken");
  await expect(postInFeed(student, newTitle)).toHaveCount(0);
  const direct = await student.goto(`/beitraege/${postId}`);
  expect(direct?.status()).toBe(404);
  await student.context().close();

  // Die Lehrerin sieht den Grund in ihrer Verwaltung.
  const teacher = await as(browser, e2eAccounts.teacher);
  await teacher.goto(`/verwaltung/beitraege/${postId}`);
  await expect(teacher.getByText(/Bitte Quelle ergänzen/)).toBeVisible();
  await expect(teacher.getByRole("button", { name: "Ausblenden" })).toHaveCount(
    0,
  );
  await teacher.context().close();
});

test("die Lehrerin löscht ihren Beitrag", async ({ page }) => {
  await signInAs(page, e2eAccounts.teacher);
  await page.goto("/verwaltung/beitraege");
  await page.getByRole("link", { name: new RegExp(newTitle) }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Beitrag löschen" }).click();
  await expect(page).toHaveURL("/verwaltung/beitraege");
  await expect(page.getByText(newTitle)).toHaveCount(0);
});
