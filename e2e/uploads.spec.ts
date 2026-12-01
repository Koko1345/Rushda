import { expect, type Page, test } from "@playwright/test";
import { e2eAccounts } from "./accounts";
import { testFiles } from "./fixtures";
import { signInAs } from "./helpers";

// "Fertig, wenn" von Phase 3 (docs/ROADMAP.md):
// Admin und zugewiesener Lehrer können PDF, MP3 und MP4 hochladen, Studenten
// sehen sie, können aber nicht hochladen, und eine umbenannte .exe-als-.pdf
// wird abgelehnt.
// Die Tests bauen aufeinander auf (gleiche Lektion) → nacheinander ausführen.
test.describe.configure({ mode: "serial" });

const course = "/bereiche/arabisch-lesen/das-arabische-alphabet";
const lessonPath = `${course}/aufgaben-zu-den-buchstaben`;

/** ID einer Lektion über die öffentliche API (mit den Cookies der Seite). */
async function lessonId(page: Page, slug: string) {
  const response = await page.request.get(
    `/api/v1/sections/arabisch-lesen/courses/das-arabische-alphabet/lessons/${slug}`,
  );
  expect(response.ok()).toBe(true);
  return (await response.json()).id as string;
}

const uploadInput = (page: Page) => page.getByLabel("Dateien hinzufügen");
const materialList = (page: Page) =>
  page.getByRole("list", { name: "Dateien" });

test("Admin lädt PDF, MP3 und MP4 hoch", async ({ page }) => {
  await signInAs(page, e2eAccounts.admin);
  await page.goto(
    `/verwaltung/lektionen/${await lessonId(page, "aufgaben-zu-den-buchstaben")}`,
  );

  await uploadInput(page).setInputFiles([
    testFiles.pdf,
    testFiles.mp3,
    testFiles.mp4,
  ]);
  await expect(page.getByText("fertig", { exact: true })).toHaveCount(3, {
    timeout: 30_000,
  });
  const list = materialList(page);
  await expect(list.getByText("arbeitsblatt.pdf")).toBeVisible();
  await expect(list.getByText("aussprache.mp3")).toBeVisible();
  await expect(list.getByText("erklaerung.mp4")).toBeVisible();
});

test("eine in .pdf umbenannte .exe wird abgelehnt", async ({ page }) => {
  await signInAs(page, e2eAccounts.admin);
  await page.goto(
    `/verwaltung/lektionen/${await lessonId(page, "aufgaben-zu-den-buchstaben")}`,
  );

  await uploadInput(page).setInputFiles(testFiles.exeAsPdf);
  await expect(page.getByText(/passt nicht zum Dateityp/)).toBeVisible({
    timeout: 30_000,
  });
  // Es bleiben die drei Dateien aus dem vorigen Test – die .exe ist nicht dabei.
  await expect(materialList(page).getByText("rechnung.pdf")).toHaveCount(0);
  await expect(materialList(page).getByRole("listitem")).toHaveCount(3);
});

test("eine Studentin sieht und öffnet die Dateien – kann aber nichts hochladen", async ({
  page,
}) => {
  await signInAs(page, e2eAccounts.student);
  await page.goto(lessonPath);

  const files = page.getByRole("region", { name: "Dateien" });
  await expect(files.locator("audio")).toHaveCount(1);
  await expect(files.locator("video")).toHaveCount(1);

  // Das PDF erscheint als Blätter (pdf.js): zwei Seiten, wirklich gezeichnet.
  const viewer = files.locator("[data-pdf-status]");
  await expect(viewer).toHaveAttribute("data-pdf-status", "ready", {
    timeout: 20_000,
  });
  await expect(viewer).toHaveAttribute("data-pdf-pages", "2");
  await expect(viewer.getByText("Seite 1 von 2")).toBeVisible();
  const firstPage = viewer.getByRole("img", { name: "Seite 1" });
  await expect
    .poll(() =>
      firstPage.evaluate((canvas: HTMLCanvasElement) => {
        // Gibt es dunkle Pixel (= Text)? Dann wurde die Seite gezeichnet.
        const context = canvas.getContext("2d")!;
        const { data } = context.getImageData(
          0,
          0,
          canvas.width,
          canvas.height,
        );
        for (let i = 0; i < data.length; i += 4) {
          if (data[i]! < 100 && data[i + 3]! > 0) return true;
        }
        return false;
      }),
    )
    .toBe(true);

  // Die PDF-Adresse ist signiert und liefert die echte Datei.
  const pdfUrl = await files
    .getByRole("link", { name: "Öffnen" })
    .first()
    .getAttribute("href");
  expect(pdfUrl).toContain("X-Amz-Signature=");
  const pdf = await page.request.get(pdfUrl!);
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");

  // Ohne Signatur kommt niemand an die Datei (privater Bucket).
  const unsigned = await page.request.get(pdfUrl!.split("?")[0]!);
  expect(unsigned.status()).toBe(403);

  // Kein Upload-Feld, kein Zugang zum Editor.
  await expect(page.getByLabel("Dateien hinzufügen")).toHaveCount(0);
  const editor = await page.goto(
    `/verwaltung/lektionen/${await lessonId(page, "aufgaben-zu-den-buchstaben")}`,
  );
  expect(editor?.status()).toBe(404);
});

test("Besucher sehen bei gesperrten Lektionen nur die Anzahl der Dateien", async ({
  page,
}) => {
  await page.goto(lessonPath);
  await expect(page.getByText(/dazu gehören hier 3 Dateien/)).toBeVisible();
  await expect(
    page.locator("audio, video, canvas, [data-pdf-status]"),
  ).toHaveCount(0);
  // Keine signierten Adressen im ausgelieferten HTML.
  expect(await page.content()).not.toContain("X-Amz-Signature");
});

test("die zugewiesene Lehrerin lädt in ihrem Kurs hoch und löscht wieder", async ({
  page,
}) => {
  await signInAs(page, e2eAccounts.teacher);
  await page.goto(
    `/verwaltung/lektionen/${await lessonId(page, "kurze-vokale")}`,
  );

  await uploadInput(page).setInputFiles(testFiles.pdf);
  await expect(page.getByText("fertig", { exact: true })).toBeVisible({
    timeout: 30_000,
  });
  const list = materialList(page);
  await expect(list.getByRole("listitem")).toHaveCount(1);

  page.once("dialog", (dialog) => dialog.accept());
  await list
    .getByRole("button", { name: "„arbeitsblatt.pdf“ löschen" })
    .click();
  await expect(page.getByText("Noch keine Dateien.")).toBeVisible();
});
