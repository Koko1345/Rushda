// Screenshots der wichtigsten Seiten – hell und dunkel, Handy und Desktop –
// zum Prüfen der Gestaltung. Läuft gegen einen laufenden Server.
// Aufruf im Projektordner (Server muss laufen, z. B. `pnpm dev`):
//   pnpm exec tsx scripts/screenshots.ts [Basis-URL] [Ausgabeordner] [Pfade…]
// Mit SCREENSHOT_EMAIL / SCREENSHOT_PASSWORD wird vorher angemeldet,
// mit SCREENSHOT_PALETTE=nacht das Farbschema „Nacht“ gezeigt.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, devices } from "@playwright/test";

const [base = "http://localhost:3000", out = "screenshots", ...paths] =
  process.argv.slice(2);
const targets = paths.length > 0 ? paths : ["/"];

async function main() {
  mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  for (const [deviceName, device] of [
    ["desktop", devices["Desktop Chrome"]],
    ["handy", devices["Pixel 7"]],
  ] as const) {
    for (const scheme of ["light", "dark"] as const) {
      const context = await browser.newContext({
        ...device,
        colorScheme: scheme,
        locale: "de-DE",
      });
      const palette = process.env.SCREENSHOT_PALETTE;
      if (palette) {
        // Vor jedem Seitenaufruf setzen – wie eine gespeicherte Wahl.
        await context.addInitScript((value) => {
          localStorage.setItem("palette", value);
        }, palette);
      }
      const page = await context.newPage();
      if (process.env.SCREENSHOT_EMAIL) {
        await page.goto(`${base}/anmelden`);
        await page.getByLabel("E-Mail").fill(process.env.SCREENSHOT_EMAIL);
        await page
          .getByLabel("Passwort", { exact: true })
          .fill(process.env.SCREENSHOT_PASSWORD ?? "");
        await page.getByRole("button", { name: "Anmelden" }).click();
        await page.waitForURL("**/profil");
      }
      for (const path of targets) {
        await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
        await page.evaluate(() => document.fonts.ready);
        const name = `${path.replace(/[^a-z0-9]+/gi, "_") || "_"}-${deviceName}-${scheme}${palette ? `-${palette}` : ""}.png`;
        await page.screenshot({ path: join(out, name), fullPage: true });
        console.log(`✓ ${name}`);
      }
      await context.close();
    }
  }
  await browser.close();
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
