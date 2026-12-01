import { expect, test } from "@playwright/test";
import { e2eAccounts } from "./accounts";
import { signInAs } from "./helpers";

// Inhaltsbaum rechts auf Lektionsseiten: Kurse → Lektionen → Abschnitte der
// offenen Lektion. Zeigt nur, was man sehen darf. Auf der Level-Seite steht er
// im Karten-Layout nicht (src/components/course/layout.ts).

const section = "/bereiche/arabisch-lesen";
const signs = `${section}/lesen-mit-allen-zeichen`;

test("Studentin: Baum markiert die Lektion, springt zu Abschnitten und anderen Lektionen", async ({
  page,
}) => {
  await signInAs(page, e2eAccounts.student);
  await page.goto(`${signs}/hamzat-al-wasl`);
  const tree = page.getByRole("navigation", { name: "Kursinhalt" });

  await expect(tree.locator('[aria-current="page"]')).toContainText(
    "Hamzat al-waṣl",
  );
  // Qur'an-Lektionen sind Entwürfe – im Baum genauso unsichtbar wie sonst.
  await expect(tree.getByText("Sūrat al-Fātiḥa")).toHaveCount(0);

  // Keine Unterpunkte (Text, Übungen, Quiz …) – nur die Lektionen.
  await expect(
    tree.getByRole("list", { name: "Auf dieser Seite" }),
  ).toHaveCount(0);

  await tree.getByRole("link", { name: /Tanwīn: -un/ }).click();
  await expect(page).toHaveURL(`${signs}/tanwin`);
  await expect(tree.locator('[aria-current="page"]')).toContainText("Tanwīn");
});

test("Studentin: andere Kurse aufklappen, zurück zur Kursübersicht", async ({
  page,
}) => {
  await signInAs(page, e2eAccounts.student);
  await page.goto(`${signs}/tanwin`);
  const tree = page.getByRole("navigation", { name: "Kursinhalt" });
  await expect(
    tree.getByRole("link", { name: "Kursübersicht" }).first(),
  ).toHaveAttribute("href", signs);

  const other = tree.getByRole("link", { name: /Kurze Sätze/ });
  await expect(other).toBeHidden();
  await tree.getByText("Vom Wort zum Vers").click();
  await other.click();
  await expect(page).toHaveURL(`${section}/vom-wort-zum-vers/kurze-saetze`);
});

test("Admin sieht Entwürfe im Baum", async ({ page }) => {
  await signInAs(page, e2eAccounts.admin);
  await page.goto(`${section}/vom-wort-zum-vers/woerter-fluessig-lesen`);
  const tree = page.getByRole("navigation", { name: "Kursinhalt" });
  await expect(
    tree.getByRole("link", { name: /Sūrat al-Fātiḥa\s*Entwurf/ }),
  ).toBeVisible();
});

test("Besucher sehen Titel mit Schloss, aber keinen Fortschritt", async ({
  page,
}) => {
  await page.goto(`${signs}/tanwin`);
  const tree = page.getByRole("navigation", { name: "Kursinhalt" });
  await expect(tree.getByRole("link", { name: /Lange Vokale/ })).toBeVisible();
  await expect(tree.getByText("abgeschlossen")).toHaveCount(0);
});

test("Level-Seite: Lektionen als Karten, kein Baum – Buchstaben in Lektion 1", async ({
  page,
}) => {
  const level1 = `${section}/das-arabische-alphabet`;
  await page.goto(level1);
  await expect(
    page.getByRole("navigation", { name: "Kursinhalt" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Die Buchstaben" }),
  ).toHaveCount(0);
  const lessons = page.getByRole("region", { name: "Lektionen" });
  const first = lessons.getByRole("link", { name: /^Lektion 1 / });
  await expect(first).toContainText("Das Alphabet: Schrift und Leserichtung");
  await expect(first).toContainText("Alle 28 Buchstaben anhören");

  await first.click();
  await expect(page).toHaveURL(`${level1}/schrift-und-leserichtung`);
  await expect(
    page.getByRole("navigation", { name: "Kursinhalt" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Die Buchstaben" }),
  ).toBeVisible();
  const legend = page.getByRole("list", { name: "Legende" });
  await expect(legend).toContainText("Dunkle Buchstaben");
  await expect(legend).toContainText("Helle Buchstaben");
});
