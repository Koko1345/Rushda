// Erzeugt das Hintergrundmuster des Farbschemas „Nacht“: die Komposition
// „رُشْدَا“ groß, schräg und versetzt als nahtlose Kachel (wie ein Stoffmuster).
// Aufruf im Projektordner: pnpm calligraphy:pattern
// Ergebnis: public/patterns/rushda.svg (weiß – die Deckkraft setzt das CSS).
import { mkdirSync, writeFileSync } from "node:fs";
import { rushdaSvg } from "./rushda";

/** Kachelgröße – das Muster wiederholt sich alle TILE Einheiten. */
const TILE = 2000;
/** Abstand der Kompositionen im Raster (TILE muss ein Vielfaches sein). */
const STEP = 1000;
const SCALE = 1.7;
const ROTATE = -30;

// Raster mit versetzten Reihen. Damit die Kachel nahtlos ist, werden auch die
// Kompositionen jenseits der Ränder gezeichnet; der viewBox schneidet ab.
const uses: string[] = [];
for (let row = -2; row * STEP < TILE + STEP; row++) {
  const offset = Math.abs(row) % 2 === 1 ? STEP / 2 : 0;
  for (let col = -2; col * STEP < TILE + STEP; col++) {
    const x = col * STEP + offset;
    const y = row * STEP;
    uses.push(
      `<use href="#w" transform="translate(${x} ${y}) rotate(${ROTATE} 500 500) translate(500 500) scale(${SCALE}) translate(-500 -500)"/>`,
    );
  }
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${TILE} ${TILE}" width="${TILE}" height="${TILE}"><defs><g id="w" fill="#ffffff">${rushdaSvg({ withOrnaments: false })}</g></defs>${uses.join("")}</svg>`;

mkdirSync("public/patterns", { recursive: true });
writeFileSync("public/patterns/rushda.svg", svg, "utf8");
console.log(
  `public/patterns/rushda.svg geschrieben (${Math.round(svg.length / 1024)} KB, ${uses.length} Kompositionen)`,
);
