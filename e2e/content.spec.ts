import { expect, type Page, test } from "@playwright/test";
import { e2eAccounts, e2eAlphabetLessons, e2eDraftCourse } from "./accounts";
import { signInAs } from "./helpers";

// "Fertig, wenn" von Phase 2 (docs/ROADMAP.md):
// Man kann sich als Student von der Startseite bis in eine Lektion durchklicken,
// und ein Lehrer kann nur seine zugewiesenen Kurse bearbeiten.
// Die Test-Datenbank enthält die Startdaten (pnpm db:seed) und die Konten aus
// e2e/accounts.ts; die Lehrerin ist "Das arabische Alphabet" zugewiesen.

const alphabet = "/bereiche/arabisch-lesen/das-arabische-alphabet";

async function openAlphabetCourseFromHome(page: Page) {
  await page.goto("/");
  // Im Abschnitt "Bereiche" – auch Feed-Karten verlinken auf Bereiche.
  await page
    .getByRole("region", { name: "Was möchtest du lernen?" })
    .getByRole("link", { name: /Arabisch/ })
    .click();
  // Arabisch hat die Unterbereiche Lesen und Verstehen.
  await expect(page).toHaveURL("/bereiche/arabisch");
  await page
    .getByRole("region", { name: "Unterbereiche" })
    .getByRole("link", { name: /Lesen/ })
    .click();
  await expect(page).toHaveURL("/bereiche/arabisch-lesen");
  await page.getByRole("link", { name: /Das arabische Alphabet/ }).click();
  await expect(page).toHaveURL(alphabet);
}

test.describe("Besucher ohne Anmeldung", () => {
  test("Startseite: drei Bereiche, „Exklusive Inhalte“ noch ohne Link", async ({
    page,
  }) => {
    await page.goto("/");
    const region = page.getByRole("region", {
      name: "Was möchtest du lernen?",
    });
    await expect(region.getByRole("listitem")).toHaveCount(3);
    await expect(region.getByRole("link", { name: /Arabisch/ })).toContainText(
      "Lesen · Verstehen",
    );
    await expect(
      region.getByRole("link", { name: /Wissen – ʿIlm/ }),
    ).toHaveAttribute("href", "/bereiche/wissen");
    const exclusive = region
      .getByRole("listitem")
      .filter({ hasText: "Exklusive Inhalte" });
    await expect(exclusive).toContainText("Bald verfügbar");
    await expect(exclusive.getByRole("link")).toHaveCount(0);
    expect((await page.goto("/bereiche/exklusive-inhalte"))?.status()).toBe(
      404,
    );
  });

  test("Arabisch: Lesen mit den Levels, Verstehen noch „Bald verfügbar“", async ({
    page,
  }) => {
    await page.goto("/bereiche/arabisch");
    const subsections = page.getByRole("region", { name: "Unterbereiche" });
    await expect(subsections.getByRole("listitem")).toHaveCount(2);
    await expect(
      subsections.getByRole("link", { name: /Lesen/ }),
    ).toContainText("3 Level");
    const understanding = subsections
      .getByRole("listitem")
      .filter({ hasText: "Verstehen" });
    await expect(understanding).toContainText("Bald verfügbar");
    await expect(understanding.getByRole("link")).toHaveCount(0);
    expect((await page.goto("/bereiche/arabisch-verstehen"))?.status()).toBe(
      404,
    );

    // Pfad-Navigation und Zurück-Link nennen den übergeordneten Bereich.
    await page.goto(alphabet);
    const crumbs = page.getByRole("navigation", { name: "Pfad" });
    await expect(
      crumbs.getByRole("link", { name: "Arabisch" }),
    ).toHaveAttribute("href", "/bereiche/arabisch");
    await page.goto("/bereiche/arabisch-lesen");
    await expect(
      page.getByRole("link", { name: "Arabisch" }).first(),
    ).toHaveAttribute("href", "/bereiche/arabisch");
  });

  test("liest Probelektionen ganz, sonst nur den Anfang", async ({ page }) => {
    await openAlphabetCourseFromHome(page);

    await page
      .getByRole("region", { name: "Lektionen" })
      .getByRole("link", { name: /Schrift und Leserichtung/ })
      .click();
    await expect(page.getByText("Was du in diesem Kurs lernst")).toBeVisible();
    await expect(page.getByText("Lies die ganze Lektion")).toHaveCount(0);

    await page.goto(`${alphabet}/buchstaben-verbinden`);
    await expect(page.getByText("Lies die ganze Lektion")).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Kostenlos registrieren" }),
    ).toBeVisible();
    // Der Rest der Lektion ist nicht nur versteckt, sondern gar nicht da.
    await expect(page.getByText("nur nach links verbunden")).toHaveCount(0);
  });
});

test.describe("Student", () => {
  test("klickt sich von der Startseite bis in eine Lektion und liest sie ganz", async ({
    page,
  }) => {
    await signInAs(page, e2eAccounts.student);
    await openAlphabetCourseFromHome(page);

    await page
      .getByRole("region", { name: "Lektionen" })
      .getByRole("link", { name: /Buchstaben an verschiedenen Stellen/ })
      .click();
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Buchstaben an verschiedenen Stellen",
      }),
    ).toBeVisible();
    await expect(page.getByText("nur nach links verbunden")).toBeVisible();
    await expect(page.getByText("Lies die ganze Lektion")).toHaveCount(0);
    // Arabischer Text ist markiert (CLAUDE.md).
    await expect(page.locator('td[lang="ar"][dir="rtl"]').first()).toHaveText(
      "ب",
    );
  });

  test("sieht keine Entwürfe – weder in Listen noch per direkter Adresse", async ({
    page,
  }) => {
    await signInAs(page, e2eAccounts.student);

    await page.goto(alphabet);
    await expect(page.getByText(e2eAlphabetLessons.draft.title)).toHaveCount(0);
    expect(
      (
        await page.goto(`${alphabet}/${e2eAlphabetLessons.draft.slug}`)
      )?.status(),
    ).toBe(404);

    await page.goto("/bereiche/arabisch-lesen");
    await expect(page.getByText(e2eDraftCourse.title)).toHaveCount(0);
    expect(
      (
        await page.goto(`/bereiche/arabisch-lesen/${e2eDraftCourse.slug}`)
      )?.status(),
    ).toBe(404);
  });
});

test.describe("Lehrerin", () => {
  test("bearbeitet ihren Kurs: Lektion anlegen und veröffentlichen", async ({
    page,
    browser,
  }) => {
    await signInAs(page, e2eAccounts.teacher);
    await page.getByRole("link", { name: "Verwaltung" }).click();
    await expect(
      page.getByRole("heading", { name: "Meine Level" }),
    ).toBeVisible();
    // Nur die zugewiesenen Kurse.
    await expect(page.getByText(e2eDraftCourse.title)).toBeVisible();
    await expect(page.getByText("Fiqh", { exact: true })).toHaveCount(0);

    await page.getByRole("link", { name: /Das arabische Alphabet/ }).click();
    await page.getByRole("link", { name: "Neue Lektion" }).click();
    await page.getByLabel("Titel").fill("Lektion der Lehrerin");
    await page
      .getByLabel("Inhalt")
      .fill("Das Wort قلم bedeutet Stift.\n\nZweiter Absatz.");
    await page.getByRole("button", { name: "Anlegen" }).click();
    await expect(page).toHaveURL(/\/verwaltung\/lektionen\//);

    // Lehrer dürfen nicht löschen (CLAUDE.md).
    await expect(
      page.getByRole("button", { name: "Lektion löschen" }),
    ).toHaveCount(0);

    await page.getByRole("button", { name: "Veröffentlichen" }).click();
    await expect(
      page.getByText("Veröffentlicht", { exact: true }),
    ).toBeVisible();

    // Eine Studentin sieht die neue Lektion jetzt im Kurs.
    const studentContext = await browser.newContext();
    const studentPage = await studentContext.newPage();
    await signInAs(studentPage, e2eAccounts.student);
    await studentPage.goto(alphabet);
    await studentPage
      .getByRole("region", { name: "Lektionen" })
      .getByRole("link", { name: /Lektion der Lehrerin/ })
      .click();
    await expect(studentPage.getByText("bedeutet Stift.")).toBeVisible();
    await studentContext.close();
  });

  test("kommt an fremde Kurse nicht heran", async ({ page }) => {
    await signInAs(page, e2eAccounts.teacher);

    // IDs des fremden Fiqh-Levels und einer seiner Lektionen über die API holen.
    const course = await (
      await page.request.get("/api/v1/sections/wissen/courses/fiqh")
    ).json();
    expect(course.canEdit).toBe(false);
    const lessonId = course.lessons[0].id as string;

    for (const path of [
      `/verwaltung/kurse/${course.id}/lektionen`,
      `/verwaltung/kurse/${course.id}/lektionen/neu`,
      `/verwaltung/lektionen/${lessonId}`,
      // Kursdaten und Lehrer-Zuweisung sind auch im eigenen Kurs nur für Admins.
      `/verwaltung/kurse/${course.id}`,
    ]) {
      expect((await page.goto(path))?.status(), path).toBe(404);
    }

    // Auf der öffentlichen Seite des fremden Kurses gibt es keinen Bearbeiten-Link.
    await page.goto("/bereiche/wissen/fiqh");
    await expect(
      page.getByRole("link", { name: "Lektionen bearbeiten" }),
    ).toHaveCount(0);
  });

  test("sieht ihren unveröffentlichten Kurs (als Entwurf markiert)", async ({
    page,
  }) => {
    await signInAs(page, e2eAccounts.teacher);
    await page.goto("/bereiche/arabisch-lesen");
    // Text-Suche statt RegExp: die Klammern in "(E2E)" wären sonst eine Regex-Gruppe.
    const card = page.getByRole("link", { name: e2eDraftCourse.title });
    await expect(card).toBeVisible();
    // exact: sonst passt "Entwurf" auch auf den Titel "Entwurfskurs …".
    await expect(card.getByText("Entwurf", { exact: true })).toBeVisible();
  });

  test("verschiebt eine Lektion in ein anderes Level", async ({ page }) => {
    await signInAs(page, e2eAccounts.teacher);
    // Neue Lektion im Alphabet-Kurs – mit dem Slug, den im Entwurfskurs schon
    // die „Geheime Lektion“ trägt (so wird auch die Umbenennung geprüft).
    const course = await (
      await page.request.get(
        "/api/v1/sections/arabisch-lesen/courses/das-arabische-alphabet",
      )
    ).json();
    await page.goto(`/verwaltung/kurse/${course.id}/lektionen/neu`);
    await page.getByLabel("Titel").fill("Wandernde Lektion");
    await page.getByLabel(/Slug/).fill(e2eDraftCourse.lessonSlug);
    await page.getByRole("button", { name: "Anlegen" }).click();
    await expect(page).toHaveURL(/\/verwaltung\/lektionen\//);

    // Nur Level desselben Bereichs, die die Lehrerin bearbeiten darf.
    const select = page.getByLabel("Neues Level");
    await expect(select.getByRole("option")).toHaveText([/Entwurfskurs/]);
    await select.selectOption({ index: 0 });
    await page.getByRole("button", { name: "Verschieben" }).click();
    await expect(page.getByText(/Verschoben/)).toBeVisible();
    await expect(
      page.getByText(/Jetzt in: Level \d+ · Entwurfskurs/),
    ).toBeVisible();

    // Neue Adresse im Entwurfskurs (Slug war vergeben → „-2“), alte gibt es nicht mehr.
    await expect(
      page.getByRole("link", { name: "Lektion ansehen" }),
    ).toHaveAttribute(
      "href",
      `/bereiche/arabisch-lesen/${e2eDraftCourse.slug}/${e2eDraftCourse.lessonSlug}-2`,
    );
    expect(
      (await page.goto(`${alphabet}/${e2eDraftCourse.lessonSlug}`))?.status(),
    ).toBe(404);
  });
});
