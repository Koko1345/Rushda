import { expect, type Page } from "@playwright/test";

/** Eindeutige Test-E-Mail, damit sich Testläufe nicht in die Quere kommen. */
export function uniqueEmail(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
}

export const testPassword = "E2E-Testpasswort-123";

export async function signUp(page: Page, name: string, email: string) {
  await page.goto("/registrieren");
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel(/^Passwort \(mind/).fill(testPassword);
  await page.getByLabel("Passwort wiederholen").fill(testPassword);
  await page.getByRole("button", { name: "Registrieren" }).click();
  await expect(page).toHaveURL("/profil");
}

export async function signIn(page: Page, email: string, password: string) {
  await page.goto("/anmelden");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page).toHaveURL("/profil");
}

/** Meldet ein festes Testkonto an (siehe e2e/accounts.ts). */
export async function signInAs(
  page: Page,
  account: { email: string; password: string },
) {
  await signIn(page, account.email, account.password);
}

/**
 * Zeichnet auf, welche Töne die Seite abspielt: `HTMLMediaElement.play` wird
 * umwickelt und merkt sich Adresse und ob der Ton bis zum Ende lief.
 * Muss VOR `page.goto` aufgerufen werden.
 */
export async function trackAudio(page: Page) {
  await page.addInitScript(() => {
    type Entry = { src: string; ended: boolean };
    const log: Entry[] = [];
    (window as unknown as { __audio: Entry[] }).__audio = log;
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      const entry = { src: this.currentSrc || this.src, ended: false };
      log.push(entry);
      this.addEventListener("ended", () => (entry.ended = true), {
        once: true,
      });
      return play.call(this);
    };
  });
  return {
    /** Wie viele Töne vollständig abgespielt wurden. */
    endedCount: () =>
      page.evaluate(
        () =>
          (
            window as unknown as { __audio: { ended: boolean }[] }
          ).__audio.filter((entry) => entry.ended).length,
      ),
  };
}
