/* eslint-disable @typescript-eslint/no-unused-vars -- Entwurfs-Skript: frühere Konzeptvarianten bleiben zum Nachvollziehen stehen */
// Drei Logo-Konzepte für Rushda (Skill logo-design, Phase 4): erst schwarz, dazu Farbvarianten.
// Ausgabe: docs/logo-entwuerfe/skill/*.svg
import { mkdirSync, writeFileSync } from "node:fs";
import { strokeToSvg, type Stroke } from "../../../scripts/calligraphy/qalam";
import { rushdaSvg } from "../../../scripts/calligraphy/rushda";

const OUT = "docs/logo-entwuerfe/skill"; // Aufruf im Projektordner: pnpm exec tsx docs/logo-entwuerfe/skill/generate-concepts.ts
mkdirSync(OUT, { recursive: true });

const EMERALD = "#0F6E56";
const GOLD = "#B8862B";
const f = (n: number) => Number(n.toFixed(2)).toString();
const rad = (d: number) => (d * Math.PI) / 180;
type P = [number, number];
const pt = (cx: number, cy: number, r: number, deg: number): P => [cx + r * Math.cos(rad(deg)), cy + r * Math.sin(rad(deg))];
const poly = (ps: P[]) => "M" + ps.map(([x, y]) => `${f(x)} ${f(y)}`).join(" L") + " Z";

// ---- ر mit Damma (Breitfeder), 1000er-Feld, Mitte ca. (440, 480)
const ra: Stroke[] = [
  { segs: [[[560, 330], [600, 420], [596, 540], [540, 640]], [[540, 640], [480, 740], [380, 790], [270, 795]]], w: 1.25, taper: [0.06, 0.22] },
  { segs: [[[600, 170], [628, 144], [658, 162], [634, 192]], [[634, 192], [612, 220], [578, 242], [546, 248]]], w: 0.55, taper: [0.2, 0.35] },
];
const raAt = (cx: number, cy: number, size: number, pen: number) =>
  `<g transform="translate(${cx} ${cy}) scale(${size / 1000}) translate(-440 -480)">${ra.map((s) => strokeToSvg(s, pen)).join("")}</g>`;

// ---- A · Nuqta-Stern: acht Rauten (Nuqta) bilden den Stern, innen ein zweiter Stern als Gegenform.
const C: P = [128, 127]; // optische Mitte leicht über der geometrischen
function nuqtaStar(d: number) {
  const R = 118, side = R / (2 * Math.cos(rad(22.5)));
  return Array.from({ length: 8 }, (_, k) => {
    const a = -90 + 45 * k;
    const o = pt(0, 0, d, a); // Versatz nach außen = Fuge
    const mv = ([x, y]: P): P => [x + o[0], y + o[1]];
    return poly([mv(C), mv(pt(C[0], C[1], side, a - 22.5)), mv(pt(C[0], C[1], R - d, a)), mv(pt(C[0], C[1], side, a + 22.5))]);
  }).join(" ");
}
const centreDot = (s: number) => poly([[C[0], C[1] - s], [C[0] + s * 0.9, C[1]], [C[0], C[1] + s], [C[0] - s * 0.9, C[1]]]);

const RA_PATH = "M144 84 L156 91 C162 124 156 152 134 172 C118 186 98 194 74 196 C94 186 111 174 121 160 C133 142 137 118 135 99.6 Z";
const DAMMA_PATH = "M178 54 C186 54 190 62 185 68 C180 74 170 79 160 80 C168 75 174 70 176 66 C171 66 168 62 170 58 C171 55 174 54 178 54 Z";
// Verschiebt einen Pfad aus absoluten M/L/C-Befehlen (Zahlenpaare x y).
const shiftPath = (d: string, dx: number, dy: number) => {
  let i = 0;
  return d.replace(/-?\d+(\.\d+)?/g, (n) => f(Number(n) + (i++ % 2 === 0 ? dx : dy)));
};
// ---- B · Rāʾ-Stern: Achtstern, ر als Gegenform.
function octagram(cx: number, cy: number, R: number) {
  const r = (R * Math.cos(Math.PI / 4)) / Math.cos(Math.PI / 8);
  return poly(Array.from({ length: 16 }, (_, k) => pt(cx, cy, k % 2 ? r : R, -90 + 22.5 * k)));
}

// ---- C · Leitstern: acht Strahlen, jeder in zwei Facetten geteilt; der Nordstrahl ist länger (Gold).
function guideRays(_gap: number) {
  const Rk = (k: number) => (k === 0 ? 100 : k % 2 === 0 ? 100 : 80);
  const pts: P[] = [];
  for (let k = 0; k < 8; k++) {
    const a = -90 + 45 * k;
    pts.push(pt(C[0], C[1], Rk(k), a), pt(C[0], C[1], 46, a + 22.5));
  }
  const rest = poly(pts);
  // Nordstrahl: von den Tälern bis y=4, Spitze 45° schräg abgeschnitten (Qalam-Schnitt), mit Spalt.
  const l = pt(C[0], C[1], 46, -112.5), r = pt(C[0], C[1], 46, -67.5);
  const north = `M${f(l[0])} ${f(l[1])} L${f(C[0] - 7)} 22 L${f(C[0] + 9)} 6 L${f(r[0])} ${f(r[1])} L${f(C[0])} ${f(C[1] - 6)} Z`;
  return { north, rest };
}

// ---- Schriftzug für Lockups: Feder-Kalligrafie (Pfade) + „RUSHDA“ (noch <text>, nur Erkundung!)
const wordmark = (fill: string, ink: string) =>
  `<g transform="translate(300 18) scale(0.205)" fill="${fill}">${rushdaSvg({ withOrnaments: false })}</g>` +
  `<text x="304" y="232" font-family="Literata, Georgia, serif" font-weight="600" font-size="40" letter-spacing="13" fill="${ink}">RUSHDA</text>`;

const svg = (body: string, vb = "0 0 256 256", title = "Rushda logo") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${vb.split(" ")[2]}" height="256" role="img" aria-labelledby="title"><title id="title">${title}</title>${body}</svg>\n`;

type Colors = { main: string; accent: string; paper: string };
const BLACK: Colors = { main: "#111111", accent: "#111111", paper: "#FFFFFF" };
const COLOR: Colors = { main: EMERALD, accent: GOLD, paper: "#FAF6EE" };

const symbols: Record<string, (c: Colors) => string> = {
  a: (c) => `<g id="symbol"><path fill="${c.main}" d="${nuqtaStar(9)}"/><path fill="${c.accent}" d="${centreDot(13)}"/></g>`,
  b: (c) => `<g id="symbol"><path fill="${c.main}" fill-rule="evenodd" d="${octagram(128, 128, 122)} ${shiftPath(RA_PATH, -4, 2)} ${shiftPath(DAMMA_PATH, -4, 2)}"/></g>`,
  c: (c) => {
    const S = 80, sq = `M${128 - S} ${128 - S} H${128 + S} V${128 + S} H${128 - S} Z`;
    const d = S * Math.SQRT2;
    const dm = `M128 ${f(128 - d)} L${f(128 + d)} 128 L128 ${f(128 + d)} L${f(128 - d)} 128 Z`;
    const band = (path: string, color: string) =>
      `<path d="${path}" fill="none" stroke="${c.paper}" stroke-width="30" stroke-linejoin="miter"/><path d="${path}" fill="none" stroke="${color}" stroke-width="19" stroke-linejoin="miter"/>`;
    // Kreuzungen der Quadratseiten mit den Rautenseiten; jede zweite liegt die Raute oben.
    const lo = 128 - S, hi = 128 + S, k = 256 - d - lo; // x+y=256-d auf der oberen Seite
    const cross: P[] = [[k, lo], [256 - k, lo], [hi, k], [hi, 256 - k], [256 - k, hi], [k, hi], [lo, 256 - k], [lo, k]];
    const clips = cross.filter((_, i) => i % 2 === 1).map(([x, y]) => `<circle cx="${f(x)}" cy="${f(y)}" r="17"/>`).join("");
    return `<defs><clipPath id="over">${clips}</clipPath></defs><g id="symbol">${band(dm, c.main)}${band(sq, c.main)}<g clip-path="url(#over)">${band(dm, c.main)}</g><path fill="${c.accent}" d="${centreDot(14)}"/></g>`;
  },
};

for (const [id, draw] of Object.entries(symbols)) {
  writeFileSync(`${OUT}/${id}-symbol.svg`, svg(draw(BLACK)));
  writeFileSync(`${OUT}/${id}-symbol-color.svg`, svg(draw(COLOR)));
  writeFileSync(`${OUT}/${id}-lockup.svg`, svg(draw(BLACK) + wordmark("#111111", "#111111"), "0 0 600 256"));
  writeFileSync(`${OUT}/${id}-lockup-color.svg`, svg(draw(COLOR) + wordmark(EMERALD, "#23211D"), "0 0 600 256"));
}
console.log("ok");
