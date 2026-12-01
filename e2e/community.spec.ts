import { type Browser, expect, type Page, test } from "@playwright/test";
import { e2eAccounts, e2eFeedPost } from "./accounts";
import { testFiles } from "./fixtures";
import { signIn, signInAs, signUp, testPassword, uniqueEmail } from "./helpers";

// Lern-Feed, Paket 2: Fragen/Kommentare (mit Lehrer-Antwort samt Video),
// Melden → Moderation → Benachrichtigung, „Frage der Woche“ und
// Benachrichtigung bei neuen Beiträgen gefolgter Lehrer.
// Frische Konten für Studenten – so stören sich die Tests nicht mit feed.spec.ts.
test.describe.configure({ mode: "serial" });

const question = "Warum hat die Shadda kein Sukun?";
const studentName = "Fragende Studentin";
const studentEmail = uniqueEmail("frage");
const reporterEmail = uniqueEmail("meldung");
const pollTitle = "Frage der Woche: Welches Zeichen verdoppelt?";
let postId = "";

async function newPage(browser: Browser): Promise<Page> {
  const context = await browser.newContext();
  return context.newPage();
}

async function as(
  browser: Browser,
  account: { email: string; password: string },
): Promise<Page> {
  const page = await newPage(browser);
  await signInAs(page, account);
  return page;
}

const commentBy = (page: Page, name: string) =>
  page.getByRole("article", { name: `Kommentar von ${name}` });

test("Studentin fragt, bearbeitet – und kann nichts anhängen", async ({
  page,
}) => {
  await signUp(page, studentName, studentEmail);
  // Für den letzten Test: der Lehrerin folgen.
  await page.goto(`/lehrer/${e2eFeedPost.channelSlug}`);
  await page.getByRole("button", { name: "Folgen" }).click();
  await expect(page.getByRole("button", { name: "Gefolgt" })).toBeEnabled();

  await page.goto("/entdecken");
  await page.getByRole("link", { name: e2eFeedPost.title }).first().click();
  await expect(page).toHaveURL(/\/beitraege\/[0-9a-f-]{36}$/);
  postId = page.url().split("/").pop()!;

  // Studenten laden niemals hoch – nicht einmal das Feld gibt es.
  await expect(
    page.getByLabel("Video, Bild oder Audio anhängen (optional)"),
  ).toHaveCount(0);

  await page.getByLabel("Deine Frage oder dein Kommentar").fill("Warum Shadda");
  await page.getByRole("button", { name: "Senden" }).click();
  const mine = commentBy(page, studentName);
  await expect(mine).toContainText("Warum Shadda");

  await mine.getByRole("button", { name: "Bearbeiten" }).click();
  await mine.getByLabel("Kommentar bearbeiten").fill(question);
  await mine.getByRole("button", { name: "Speichern" }).click();
  await expect(mine).toContainText(question);
  await expect(mine).toContainText("bearbeitet");

  await page.reload();
  await expect(commentBy(page, studentName)).toContainText(question);

  // Die API liefert dasselbe – und erlaubt Studenten keine Anhänge.
  const comments = await (
    await page.request.get(`/api/v1/posts/${postId}/comments`)
  ).json();
  expect(
    comments.comments.some(
      (comment: { body: string }) => comment.body === question,
    ),
  ).toBe(true);
  expect(comments.canAttachMedia).toBe(false);
});

test("Lehrerin antwortet mit Video – Studentin wird benachrichtigt", async ({
  page,
  browser,
}) => {
  await signInAs(page, e2eAccounts.teacher);
  // Die Lehrerin wurde über die neue Frage benachrichtigt.
  await page.goto("/benachrichtigungen");
  await expect(
    page.getByRole("link", {
      name: new RegExp(`${studentName} hat unter „${e2eFeedPost.title}“`),
    }),
  ).toBeVisible();

  await page.goto(`/beitraege/${postId}`);
  const studentComment = commentBy(page, studentName);
  await studentComment.getByRole("button", { name: "Antworten" }).click();
  await studentComment
    .getByLabel(`Antwort an ${studentName}`)
    .fill("Weil der erste Buchstabe schon im zweiten steckt – siehe Video.");
  await studentComment
    .getByLabel("Video, Bild oder Audio anhängen (optional)")
    .setInputFiles(testFiles.mp4);
  await studentComment.getByRole("button", { name: "Antworten" }).click();

  const answer = commentBy(page, e2eAccounts.teacher.name);
  await expect(answer).toContainText("siehe Video");
  await expect(answer.locator("video")).toHaveCount(1, { timeout: 30_000 });
  await answer
    .getByRole("button", { name: "Als Antwort des Lehrers markieren" })
    .click();
  // Erst vom Server bestätigt, wenn der Knopf umgeschaltet hat (nicht
  // "networkidle": Im Produktions-Build lädt Next.js Links vorab).
  await expect(
    answer.getByRole("button", { name: "Markierung entfernen" }),
  ).toBeVisible();
  await expect(
    answer.getByText("Antwort des Lehrers", { exact: true }),
  ).toBeVisible();

  // Studentin: Glocke zeigt die Antwort, nach dem Öffnen ist sie gelesen.
  const reader = await newPage(browser);
  await signIn(reader, studentEmail, testPassword);
  await expect(
    reader.getByRole("link", { name: /Benachrichtigungen \(\d+ neu\)/ }),
  ).toBeVisible();
  await reader.goto("/benachrichtigungen");
  const reply = reader.getByRole("link", {
    name: new RegExp(`E2E Lehrerin hat dir unter „${e2eFeedPost.title}“`),
  });
  await expect(reply).toBeVisible();
  // Gelesen gespeichert: Die Glocke springt auf 0 – der Eintrag bleibt aber
  // als neu hervorgehoben, solange man auf der Seite ist.
  await expect(
    reader.getByRole("link", { name: "Benachrichtigungen", exact: true }),
  ).toBeVisible();
  await expect(reply).toContainText("Neu:");
  await reader.goto("/profil");
  await expect(
    reader.getByRole("link", { name: "Benachrichtigungen", exact: true }),
  ).toBeVisible();

  // Das Video in der Antwort ist für die Studentin abrufbar.
  await reader.goto(`/beitraege/${postId}`);
  await expect(
    commentBy(reader, e2eAccounts.teacher.name).locator("video"),
  ).toHaveCount(1);
  await reader.context().close();
});

test("Melden → Admin blendet aus → Verfasserin erfährt den Grund", async ({
  page,
  browser,
}) => {
  await signUp(page, "Meldender Student", reporterEmail);
  await page.goto(`/beitraege/${postId}`);
  const reported = commentBy(page, studentName);
  await reported.getByRole("button", { name: "Melden" }).click();
  await reported.getByLabel("Spam").check();
  await reported.getByLabel("Details (optional)").fill("Doppelt gepostet");
  await reported.getByRole("button", { name: "Meldung senden" }).click();
  await expect(reported.getByText(/Danke/)).toBeVisible();

  // Studenten kommen nicht auf die Moderationsseite.
  expect((await page.goto("/verwaltung/moderation"))?.status()).toBe(404);

  const admin = await as(browser, e2eAccounts.admin);
  await admin.goto("/verwaltung");
  await admin.getByRole("link", { name: /Moderation/ }).click();
  const item = admin.getByRole("article", {
    name: `Meldung zu ${e2eFeedPost.title}`,
  });
  await expect(item).toContainText(question);
  await expect(item).toContainText("Doppelt gepostet");
  // Ohne Grund geht Ausblenden nicht.
  await item.getByRole("button", { name: "Ausblenden" }).click();
  await expect(item.locator(".text-danger")).toBeVisible();
  await item
    .getByLabel("Grund (sieht der Verfasser)")
    .fill("Bitte nicht doppelt fragen");
  await item.getByRole("button", { name: "Ausblenden" }).click();
  await expect(admin.getByText("Keine offenen Meldungen.")).toBeVisible();
  await admin.context().close();

  // Andere sehen den Kommentar nicht mehr.
  await page.goto(`/beitraege/${postId}`);
  await expect(commentBy(page, studentName)).toHaveCount(0);

  // Die Verfasserin erfährt es mit Grund.
  const author = await newPage(browser);
  await signIn(author, studentEmail, testPassword);
  await author.goto("/benachrichtigungen");
  await expect(
    author.getByText(/ausgeblendet: Bitte nicht doppelt fragen/),
  ).toBeVisible();
  await author.context().close();
});

test("Frage der Woche: Lösung erst nach der Antwort; Gefolgten wird Bescheid gesagt", async ({
  page,
  browser,
}) => {
  await signInAs(page, e2eAccounts.teacher);
  await page.goto("/verwaltung/beitraege/neu");
  await page.getByLabel("Titel").fill(pollTitle);
  await page.getByRole("button", { name: "Entwurf speichern" }).click();
  await expect(page).toHaveURL(/\/verwaltung\/beitraege\/[0-9a-f-]{36}$/);
  const pollPostId = page.url().split("/").pop()!;

  await page
    .getByRole("button", { name: "Frage der Woche hinzufügen" })
    .click();
  await page.getByLabel("Antwort 1", { exact: true }).fill("Sukun");
  await page.getByLabel("Antwort 2", { exact: true }).fill("Shadda");
  await page.getByLabel("Antwort 2 ist richtig").check();
  await page
    .getByLabel(/^Erklärung/)
    .fill("Die Shadda steht für einen doppelten Buchstaben.");
  await page.getByRole("button", { name: "Frage speichern" }).click();
  await expect(page.getByText("Gespeichert.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Veröffentlichen" }).click();
  await expect(page.getByText("Veröffentlicht", { exact: true })).toBeVisible();

  // Vor der Antwort kennt der Browser die Lösung nicht.
  const reader = await newPage(browser);
  await signIn(reader, studentEmail, testPassword);
  const api = await (
    await reader.request.get(`/api/v1/posts/${pollPostId}`)
  ).json();
  expect(api.poll.correctOptionId).toBeNull();

  // Die Studentin folgt der Lehrerin → Benachrichtigung über den neuen Beitrag.
  await reader.goto("/benachrichtigungen");
  await reader
    .getByRole("link", { name: new RegExp(`veröffentlicht`) })
    .filter({ hasText: pollTitle })
    .click();
  await expect(reader).toHaveURL(`/beitraege/${pollPostId}`);
  expect(await reader.content()).not.toContain("doppelten Buchstaben");

  await reader.getByRole("button", { name: "Sukun" }).click();
  await expect(reader.getByText("✓ richtig")).toBeVisible();
  await expect(reader.getByText("deine Antwort")).toBeVisible();
  await expect(reader.getByText(/doppelten Buchstaben/)).toBeVisible();
  await reader.reload();
  await expect(reader.getByRole("button", { name: "Sukun" })).toHaveCount(0);
  await expect(reader.getByText("1 Antwort")).toBeVisible();
  await reader.context().close();

  // Nach der ersten Antwort ist die Frage fest.
  await page.reload();
  await expect(
    page.getByText(/die Frage lässt sich nicht mehr ändern/),
  ).toBeVisible();
});
