import { type Browser, expect, type Page, test } from "@playwright/test";
import { signUp, uniqueEmail } from "./helpers";

// Persönliche Notizen zu Lektionen: speichern automatisch, sind streng
// privat und erscheinen im Profil. Frische Konten.

const lessonPath =
  "/bereiche/arabisch-lesen/das-arabische-alphabet/kurze-vokale";
const lessonTitle = "Die kurzen Vokale (Harakat)";

async function newPage(browser: Browser): Promise<Page> {
  return (await browser.newContext()).newPage();
}

const noteField = (page: Page) =>
  page.getByLabel("Meine Notizen zu dieser Lektion");
const noteStatus = (page: Page) =>
  page
    .getByRole("region", { name: "Meine Notizen" })
    .getByText(/Gespeichert ✓/);

test("Notiz schreiben, wiederfinden, löschen – und niemand sonst sieht sie", async ({
  page,
  browser,
}) => {
  await signUp(page, "Notiz Schreiberin", uniqueEmail("notiz"));
  await page.goto(lessonPath);
  await noteField(page).fill("Fatha oben = a – فَ");
  await expect(noteStatus(page)).toBeVisible();

  await page.reload();
  await expect(noteField(page)).toHaveValue("Fatha oben = a – فَ");

  // Im Profil: mit Weg zurück zur Lektion.
  await page.goto("/profil");
  const notes = page.getByRole("region", { name: "Meine Notizen" });
  await expect(notes).toContainText("Fatha oben = a");
  await notes.getByRole("link", { name: lessonTitle }).click();
  await expect(page).toHaveURL(`${lessonPath}#meine-notizen`);

  // Andere Nutzer sehen sie nicht – weder auf der Seite noch per API.
  const other = await newPage(browser);
  await signUp(other, "Andere Person", uniqueEmail("andere"));
  await other.goto(lessonPath);
  await expect(noteField(other)).toHaveValue("");
  const lessonId = await page
    .getByLabel("Meine Notizen zu dieser Lektion")
    .getAttribute("id")
    .then((id) => id!.replace("notiz-", ""));
  const api = await other.request.get(`/api/v1/lessons/${lessonId}/note`);
  expect(await api.json()).toBeNull();
  await other.context().close();

  // Besucher bekommen gar kein Notizfeld.
  const visitor = await newPage(browser);
  await visitor.goto(lessonPath);
  await expect(noteField(visitor)).toHaveCount(0);
  expect(
    (await visitor.request.get(`/api/v1/lessons/${lessonId}/note`)).status(),
  ).toBe(401);
  await visitor.context().close();

  // Leeren = löschen: verschwindet aus dem Profil.
  await noteField(page).fill("");
  await expect(noteStatus(page)).toBeVisible();
  await page.goto("/profil");
  await expect(page.getByText(/Noch keine Notizen/)).toBeVisible();
});
