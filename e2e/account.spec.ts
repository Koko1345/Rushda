import { type Browser, expect, type Page, test } from "@playwright/test";
import { e2eAccounts, e2eLeavingTeacher } from "./accounts";
import { signIn, signInAs, signUp, testPassword, uniqueEmail } from "./helpers";

// Eigenes Konto: Passwort ändern und Konto löschen (DSGVO Art. 17).
// Jeder Test nutzt ein frisch registriertes Konto (bzw. den eigens dafür
// angelegten Lehrer) – die festen Testkonten bleiben unberührt.

async function newPage(browser: Browser): Promise<Page> {
  return (await browser.newContext()).newPage();
}

/** Anmelden muss scheitern (falsches Passwort oder gelöschtes Konto). */
async function expectLoginFails(page: Page, email: string, password: string) {
  await page.goto("/anmelden");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(
    page.getByText("E-Mail oder Passwort ist falsch."),
  ).toBeVisible();
  await expect(page).toHaveURL("/anmelden");
}

test("Passwort ändern: andere Geräte werden abgemeldet, nur das neue Passwort gilt", async ({
  page,
  browser,
}) => {
  const email = uniqueEmail("passwort");
  const newPassword = "Ganz-Neues-Passwort-456";
  await signUp(page, "Passwort Wechsel", email);

  // Zweites "Gerät" mit derselben Anmeldung.
  const other = await newPage(browser);
  await signIn(other, email, testPassword);

  const form = page.getByRole("region", { name: "Passwort ändern" });
  await form.getByLabel("Aktuelles Passwort").fill("falsch-falsch-1");
  await form.getByLabel(/^Neues Passwort \(mind/).fill(newPassword);
  await form.getByLabel("Neues Passwort wiederholen").fill(newPassword);
  await form.getByRole("button", { name: "Passwort ändern" }).click();
  await expect(form.getByText("Das Passwort stimmt nicht.")).toBeVisible();

  await form.getByLabel("Aktuelles Passwort").fill(testPassword);
  await form.getByLabel(/^Neues Passwort \(mind/).fill(newPassword);
  await form.getByLabel("Neues Passwort wiederholen").fill(newPassword);
  await form.getByRole("button", { name: "Passwort ändern" }).click();
  await expect(
    form.getByText(/Passwort geändert. Alle anderen Geräte/),
  ).toBeVisible();

  // Dieses Gerät bleibt angemeldet, das andere nicht mehr.
  await page.reload();
  await expect(page).toHaveURL("/profil");
  await other.goto("/profil");
  await expect(other).toHaveURL("/anmelden");
  await other.context().close();

  // Altes Passwort gilt nicht mehr, das neue schon.
  const check = await newPage(browser);
  await expectLoginFails(check, email, testPassword);
  await signIn(check, email, newPassword);
  await check.context().close();
});

test("Konto löschen: erst mit dem richtigen Passwort – danach ist es weg", async ({
  page,
  browser,
}) => {
  const email = uniqueEmail("abschied");
  await signUp(page, "Konto Weg", email);

  const danger = page.getByRole("region", { name: "Konto löschen" });
  await danger.getByRole("button", { name: "Konto löschen …" }).click();
  await expect(danger.getByText(/nicht rückgängig/)).toBeVisible();
  await danger.getByLabel("Zur Bestätigung: dein Passwort").fill("falsch-1234");
  await danger.getByRole("button", { name: "Konto endgültig löschen" }).click();
  await expect(danger.getByText("Das Passwort stimmt nicht.")).toBeVisible();

  await danger.getByLabel("Zur Bestätigung: dein Passwort").fill(testPassword);
  await danger.getByRole("button", { name: "Konto endgültig löschen" }).click();
  await expect(page).toHaveURL("/konto-geloescht");
  await expect(
    page.getByRole("heading", { name: "Dein Konto wurde gelöscht" }),
  ).toBeVisible();

  // Abgemeldet – und anmelden geht nicht mehr.
  await page.goto("/profil");
  await expect(page).toHaveURL("/anmelden");
  const check = await newPage(browser);
  await expectLoginFails(check, email, testPassword);
  await check.context().close();
});

test("Lehrer löscht sein Konto – seine Beiträge verschwinden mit", async ({
  page,
  browser,
}) => {
  await signInAs(page, e2eLeavingTeacher);
  const danger = page.getByRole("region", { name: "Konto löschen" });
  await danger.getByRole("button", { name: "Konto löschen …" }).click();
  await expect(
    danger.getByText(/Auch dein Beitrag im Lern-Feed wird gelöscht/),
  ).toBeVisible();
  await danger
    .getByLabel("Zur Bestätigung: dein Passwort")
    .fill(e2eLeavingTeacher.password);
  await danger.getByRole("button", { name: "Konto endgültig löschen" }).click();
  await expect(page).toHaveURL("/konto-geloescht");

  const student = await newPage(browser);
  await signInAs(student, e2eAccounts.student);
  await student.goto("/entdecken");
  await expect(student.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(
    student.getByRole("article", { name: e2eLeavingTeacher.postTitle }),
  ).toHaveCount(0);
  await student.context().close();
});

test("Admins können sich nicht selbst löschen – auch nicht über die API", async ({
  page,
}) => {
  await signInAs(page, e2eAccounts.admin);
  const danger = page.getByRole("region", { name: "Konto löschen" });
  await expect(
    danger.getByText(/Admin-Konten lassen sich nicht/),
  ).toBeVisible();
  await expect(danger.getByRole("button")).toHaveCount(0);

  const response = await page.request.delete("/api/v1/me", {
    data: { password: e2eAccounts.admin.password },
  });
  expect(response.status()).toBe(403);
  await page.reload();
  await expect(page).toHaveURL("/profil");
});
