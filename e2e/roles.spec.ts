import { expect, test } from "@playwright/test";
import { e2eAccounts } from "./accounts";
import { signInAs, signUp, uniqueEmail } from "./helpers";

// "Fertig, wenn" von Phase 1 (docs/ROADMAP.md):
// Ein Student kann sich registrieren, der Admin kann ihn zum Lehrer machen,
// und ein Student kann die Admin-Seite nicht aufrufen.

test("Besucher ohne Anmeldung werden von der Admin-Seite zur Anmeldung geleitet", async ({
  page,
}) => {
  await page.goto("/admin/nutzer");
  await expect(page).toHaveURL("/anmelden");
});

test("ein neuer Nutzer ist Student und kann die Admin-Seite nicht aufrufen", async ({
  page,
}) => {
  await signUp(page, "E2E Student", uniqueEmail("e2e-student"));
  await expect(page.getByText("Student", { exact: true })).toBeVisible();
  // Kein Admin-Link in der Kopfzeile …
  await expect(page.getByRole("link", { name: "Nutzer" })).toHaveCount(0);

  // … und auch der direkte Aufruf scheitert (404, ohne Nutzerdaten).
  const response = await page.goto("/admin/nutzer");
  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "Seite nicht gefunden" }),
  ).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
});

test("der Admin macht einen Studenten zum Lehrer und wieder zurück", async ({
  browser,
}) => {
  const studentEmail = uniqueEmail("e2e-student");

  // Zwei getrennte Browser-Sitzungen: Student und Admin.
  const studentContext = await browser.newContext();
  const adminContext = await browser.newContext();
  const studentPage = await studentContext.newPage();
  const adminPage = await adminContext.newPage();

  await signUp(studentPage, "E2E Rollentest", studentEmail);

  await signInAs(adminPage, e2eAccounts.admin);
  await adminPage.getByRole("link", { name: "Nutzer" }).click();
  await expect(adminPage).toHaveURL("/admin/nutzer");

  const row = adminPage.getByRole("row").filter({ hasText: studentEmail });
  // Gezielt die Spalte "Rolle" (3. Zelle) prüfen, nicht die ganze Zeile.
  const roleCell = row.getByRole("cell").nth(2);
  await expect(roleCell).toHaveText("Student");
  await row.getByRole("button", { name: "Zum Lehrer machen" }).click();
  await expect(roleCell).toHaveText("Lehrer");

  // Der Student sieht seine neue Rolle nach dem Neuladen – darf als Lehrer
  // aber trotzdem nicht in den Admin-Bereich.
  await studentPage.reload();
  await expect(studentPage.getByText("Lehrer", { exact: true })).toBeVisible();
  const response = await studentPage.goto("/admin/nutzer");
  expect(response?.status()).toBe(404);

  // Rolle wieder entziehen – die Sicherheitsabfrage bestätigen
  // (Playwright würde sie sonst automatisch ablehnen).
  adminPage.once("dialog", (dialog) => dialog.accept());
  await row.getByRole("button", { name: "Lehrerrolle entziehen" }).click();
  await expect(roleCell).toHaveText("Student");

  await studentContext.close();
  await adminContext.close();
});

test("ein Admin hat für Admin-Konten und sich selbst keinen Rollen-Knopf", async ({
  page,
}) => {
  await signInAs(page, e2eAccounts.admin);
  await page.goto("/admin/nutzer");
  const ownRow = page
    .getByRole("row")
    .filter({ hasText: e2eAccounts.admin.email });
  await expect(ownRow).toContainText("Administrator");
  await expect(ownRow.getByRole("button")).toHaveCount(0);
});
