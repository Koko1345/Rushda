import type { MakharijStance } from "@/shared/makharij";

// Geometrie der Makhārij-Zeichnung (Querschnitt durch Kopf, Mund und Rachen),
// übernommen aus dem „Makhārij-Atlas“ (Artifact). Reine Funktionen: aus einer
// Stellung werden SVG-Pfade – auf dem Server berechnet, kein JavaScript im
// Browser nötig. Schematisch, kein anatomisch exaktes Bild.

type Point = [number, number];
/** [x, y] oder [x, y, "glow"] (weicher Schein statt Punkt). */
type Mark = [number, number] | [number, number, "glow"];

type Front = {
  open: number;
  w: number;
  round: number;
  tip: number;
  tuck: number;
};

type Stance = {
  tongue: Point[];
  jaw: number;
  velum: number;
  uy: number;
  ly: number;
  pr: number;
  tuck: number;
  glottis: number;
  front: Front;
  flow: ("mouth" | "nose")[];
  marks: Mark[];
  fric: Point | null;
};

// Zungenformen: Oberfläche von der Spitze nach hinten (Unterseite fest).
const T: Record<string, Point[]> = {
  rest: [
    [160, 318],
    [180, 302],
    [220, 290],
    [270, 284],
    [315, 292],
    [341, 318],
    [350, 360],
    [346, 410],
  ],
  nun: [
    [156, 262],
    [172, 254],
    [212, 268],
    [264, 279],
    [312, 291],
    [340, 318],
    [350, 360],
    [346, 410],
  ],
  lam: [
    [162, 256],
    [180, 258],
    [214, 274],
    [264, 281],
    [312, 291],
    [340, 318],
    [350, 360],
    [346, 410],
  ],
  ra: [
    [170, 254],
    [184, 264],
    [214, 279],
    [264, 283],
    [312, 291],
    [340, 318],
    [350, 360],
    [346, 410],
  ],
  ta: [
    [153, 266],
    [170, 262],
    [210, 272],
    [262, 280],
    [312, 291],
    [340, 318],
    [350, 360],
    [346, 410],
  ],
  tta: [
    [153, 266],
    [170, 262],
    [200, 270],
    [245, 268],
    [300, 258],
    [335, 266],
    [352, 300],
    [347, 410],
  ],
  sad: [
    [154, 300],
    [166, 282],
    [195, 268],
    [245, 268],
    [300, 258],
    [335, 266],
    [352, 300],
    [347, 410],
  ],
  sin: [
    [154, 300],
    [166, 281],
    [195, 269],
    [245, 280],
    [300, 292],
    [338, 318],
    [350, 360],
    [346, 410],
  ],
  dad: [
    [160, 300],
    [176, 279],
    [206, 262],
    [250, 256],
    [300, 256],
    [335, 266],
    [352, 300],
    [347, 410],
  ],
  tha: [
    [135, 297],
    [150, 299],
    [180, 300],
    [230, 292],
    [285, 290],
    [325, 300],
    [346, 334],
    [347, 405],
  ],
  zza: [
    [135, 297],
    [150, 299],
    [180, 296],
    [235, 276],
    [295, 260],
    [333, 268],
    [350, 302],
    [347, 405],
  ],
  jim: [
    [163, 312],
    [186, 286],
    [222, 248],
    [262, 250],
    [305, 276],
    [338, 312],
    [350, 360],
    [346, 410],
  ],
  shin: [
    [163, 312],
    [186, 288],
    [222, 254],
    [262, 255],
    [305, 278],
    [338, 312],
    [350, 360],
    [346, 410],
  ],
  kaf: [
    [162, 318],
    [195, 300],
    [240, 278],
    [280, 258],
    [305, 253],
    [330, 268],
    [350, 320],
    [347, 405],
  ],
  qaf: [
    [162, 320],
    [200, 306],
    [250, 290],
    [298, 266],
    [332, 250],
    [352, 268],
    [356, 320],
    [348, 405],
  ],
  ghain: [
    [162, 320],
    [200, 306],
    [250, 292],
    [298, 272],
    [334, 259],
    [354, 276],
    [357, 325],
    [348, 405],
  ],
  ain: [
    [160, 318],
    [185, 306],
    [230, 297],
    [278, 298],
    [318, 314],
    [350, 345],
    [365, 385],
    [352, 420],
  ],
  alif: [
    [168, 334],
    [200, 328],
    [250, 324],
    [298, 325],
    [332, 340],
    [348, 372],
    [348, 405],
    [345, 428],
  ],
  ya: [
    [163, 312],
    [186, 282],
    [222, 257],
    [265, 258],
    [308, 283],
    [338, 318],
    [350, 360],
    [346, 410],
  ],
  wu: [
    [166, 325],
    [200, 316],
    [245, 300],
    [288, 273],
    [322, 271],
    [346, 305],
    [352, 350],
    [347, 410],
  ],
};
const TONGUE_BOTTOM: Point[] = [
  [330, 447],
  [268, 418],
  [205, 372],
];

const base: Stance = {
  tongue: T.rest!,
  jaw: 1,
  velum: 0,
  uy: 287,
  ly: 294,
  pr: 0,
  tuck: 0,
  glottis: 1,
  front: { open: 0.25, w: 1, round: 0, tip: 0, tuck: 0 },
  flow: ["mouth"],
  marks: [],
  fric: null,
};
const S = (
  o: Partial<Omit<Stance, "front">> & { front?: Partial<Front> },
): Stance => ({ ...base, ...o, front: { ...base.front, ...o.front } });

const stances: Record<MakharijStance, Stance> = {
  ha: S({ marks: [[358, 505]], front: { open: 0.4 } }),
  ain: S({ tongue: T.ain, jaw: 2, marks: [[373, 385]], front: { open: 0.45 } }),
  hha: S({
    tongue: T.ain,
    jaw: 2,
    marks: [[373, 385]],
    fric: [372, 385],
    front: { open: 0.45 },
  }),
  ghain: S({ tongue: T.ghain, marks: [[338, 254]], front: { open: 0.38 } }),
  kha: S({
    tongue: T.ghain,
    marks: [[338, 254]],
    fric: [340, 256],
    front: { open: 0.38 },
  }),
  qaf: S({
    tongue: T.qaf,
    flow: [],
    marks: [[334, 248]],
    front: { open: 0.35, round: 0.2 },
  }),
  kaf: S({
    tongue: T.kaf,
    flow: [],
    marks: [[303, 251]],
    front: { open: 0.35 },
  }),
  jim: S({
    tongue: T.jim,
    flow: [],
    marks: [[240, 246]],
    front: { open: 0.3, w: 1.05 },
  }),
  shin: S({
    tongue: T.shin,
    marks: [[240, 252]],
    fric: [238, 252],
    front: { open: 0.3, w: 1.08 },
  }),
  ya: S({
    tongue: T.ya,
    jaw: 3,
    marks: [[240, 255]],
    front: { open: 0.3, w: 1.18 },
  }),
  dad: S({
    tongue: T.dad,
    marks: [[250, 254]],
    front: { open: 0.3, round: 0.15 },
  }),
  lam: S({ tongue: T.lam, marks: [[163, 255]], front: { open: 0.32 } }),
  nun: S({
    tongue: T.nun,
    velum: 1,
    flow: ["nose"],
    marks: [
      [157, 261],
      [230, 200, "glow"],
    ],
    front: { open: 0.28 },
  }),
  ra: S({ tongue: T.ra, marks: [[170, 252]], front: { open: 0.32 } }),
  ta: S({ tongue: T.ta, flow: [], marks: [[154, 264]], front: { open: 0.3 } }),
  tta: S({
    tongue: T.tta,
    flow: [],
    marks: [[154, 264]],
    pr: 2,
    front: { open: 0.3, round: 0.15 },
  }),
  sin: S({
    tongue: T.sin,
    marks: [[150, 292]],
    fric: [148, 290],
    front: { open: 0.22, w: 1.08 },
  }),
  sad: S({
    tongue: T.sad,
    marks: [[150, 292]],
    fric: [148, 290],
    pr: 2,
    front: { open: 0.25, round: 0.15 },
  }),
  tha: S({
    tongue: T.tha,
    jaw: 3,
    marks: [[140, 294]],
    fric: [128, 296],
    front: { open: 0.42, tip: 1 },
  }),
  zza: S({
    tongue: T.zza,
    jaw: 3,
    marks: [[140, 294]],
    fric: [128, 296],
    pr: 2,
    front: { open: 0.42, tip: 1, round: 0.15 },
  }),
  fa: S({
    tuck: 1,
    ly: 292,
    marks: [[141, 293]],
    fric: [124, 294],
    front: { open: 0.15, tuck: 1 },
  }),
  ba: S({
    uy: 291,
    ly: 290,
    jaw: 0,
    flow: [],
    marks: [[110, 290]],
    front: { open: 0 },
  }),
  mim: S({
    uy: 291,
    ly: 290,
    jaw: 0,
    velum: 1,
    flow: ["nose"],
    marks: [
      [110, 290],
      [230, 200, "glow"],
    ],
    front: { open: 0 },
  }),
  waw: S({
    tongue: T.wu,
    jaw: 2,
    pr: 11,
    uy: 288,
    ly: 293,
    marks: [[100, 291]],
    front: { open: 0.28, w: 0.58, round: 1 },
  }),
  alif: S({
    tongue: T.alif,
    jaw: 6,
    marks: [[260, 290, "glow"]],
    front: { open: 1, w: 0.95 },
  }),
};

const PIVOT: Point = [340, 235];
const f1 = (n: number) => n.toFixed(1);

function rotate([x, y]: Point, deg: number): Point {
  const a = (-deg * Math.PI) / 180;
  const dx = x - PIVOT[0];
  const dy = y - PIVOT[1];
  return [
    PIVOT[0] + dx * Math.cos(a) - dy * Math.sin(a),
    PIVOT[1] + dx * Math.sin(a) + dy * Math.cos(a),
  ];
}

/** Glatte Kurve durch alle Punkte (Catmull-Rom → kubische Bézier). */
function spline(pts: Point[], closed: boolean): string {
  const n = pts.length;
  const p = (i: number) =>
    closed ? pts[(i + n) % n]! : pts[Math.max(0, Math.min(n - 1, i))]!;
  let d = `M${f1(pts[0]![0])} ${f1(pts[0]![1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${f1(c1[0]!)} ${f1(c1[1]!)} ${f1(c2[0]!)} ${f1(c2[1]!)} ${f1(p2[0])} ${f1(p2[1])}`;
  }
  return d + (closed ? "Z" : "");
}

function roofY(x: number): number {
  const roof: Point[] = [
    [150, 262],
    [170, 251],
    [200, 246],
    [230, 243],
    [270, 243],
    [300, 247],
    [372, 248],
  ];
  for (let i = 1; i < roof.length; i++) {
    const [x1, y1] = roof[i]!;
    if (x <= x1) {
      const [x0, y0] = roof[i - 1]!;
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  }
  return 248;
}

function flowPath(kind: "mouth" | "nose", s: Stance): string {
  if (kind === "nose") {
    return "M358 552 C360 470 364 360 367 290 C369 250 362 224 330 210 C280 194 190 194 120 206 C108 208 96 212 76 216";
  }
  const tg = s.tongue;
  const root = tg[6]!;
  const pts: Point[] = [
    [360, 552],
    [361, 470],
    [(root[0] + 381) / 2, root[1]],
  ];
  for (const i of [5, 4, 3, 2, 1]) {
    const [x, y] = tg[i]!;
    const r = roofY(x);
    pts.push([x, Math.max(r + 3, (y + r) / 2)]);
  }
  const lipMid = (s.uy + rotate([116, s.ly], s.jaw)[1]) / 2;
  pts.push(
    [128, Math.max(lipMid, roofY(150) + 22)],
    [96, lipMid],
    [70, lipMid],
  );
  return spline(pts, false);
}

export type MakharijDrawing = ReturnType<typeof makharijDrawing>;

/** Alle SVG-Angaben für eine Stellung (Querschnitt + Ansicht von vorn). */
export function makharijDrawing(stance: MakharijStance) {
  const s = stances[stance];
  const tip = s.tongue[0]!;
  const tongue = spline(
    [
      ...s.tongue,
      ...TONGUE_BOTTOM,
      [Math.max(tip[0] + 10, 176), Math.min(Math.max(tip[1] + 16, 336), 352)],
    ],
    true,
  );
  const { pr, uy, ly, tuck: t } = s;
  const lipUp = `M118 249 C110 256 ${103 - pr} 265 ${104 - pr} 276 C${105 - pr} 282 ${109 - pr * 0.8} ${uy} ${116 - pr * 0.5} ${uy} C125 ${uy} 134 ${uy - 3} 141 ${uy - 6} C143 278 147 268 152 261 Z`;
  const ex = 116 - pr * 0.5 + t * 22;
  const ey = ly - t;
  const lipLow = `M${ex} ${ey} C${ex - 8} ${ey} ${102 - pr + t * 12} ${ly + 8} ${103 - pr + t * 9} ${ly + 18} C${104 - pr + t * 6} ${ly + 30} 112 338 122 340 L147 330 C145 318 144 ${ly + 8} ${ex + 12 - t * 6} ${ey + 2} Z`;
  const v = s.velum;
  const velum = `M290 242 Q${340 - 10 * v} ${240 + 9 * v} ${368 - 32 * v} ${241 + 51 * v}`;
  const half = 13.5 - 7 * s.glottis;

  // Ansicht von vorn
  const f = s.front;
  const a = 34 * f.w;
  const b = 1 + 17 * f.open;
  const th = 6 + 6 * f.round;
  const mouth = `M${80 - a} 50 Q80 ${50 - 2 * b} ${80 + a} 50 Q80 ${50 + 2 * b} ${80 - a} 50 Z`;
  const oa = a + 8 + 4 * (1 - f.round);
  const lowTeeth = Math.max(0, b * 0.55);

  return {
    jaw: `rotate(${-s.jaw} ${PIVOT[0]} ${PIVOT[1]})`,
    tongue,
    lipUp,
    lipLow,
    velum,
    vocalFolds: { left: [345, 345 + half], right: [372, 372 - half] },
    flows: s.flow.map((kind) => flowPath(kind, s)),
    marks: s.marks.map(([x, y, kind]) =>
      kind === "glow"
        ? {
            kind: "glow" as const,
            x,
            y,
            rx: x > 240 ? 60 : 70,
            ry: x > 240 ? 34 : 24,
          }
        : { kind: "point" as const, x, y },
    ),
    friction: s.fric
      ? [0, 1, 2].map(
          (k) =>
            `M${s.fric![0] - 10 - k * 9} ${s.fric![1] - 7 + k * 2} q3 -4 6 0 t6 0`,
        )
      : [],
    front: {
      mouth,
      lipUp: `M${80 - oa} 50 C${80 - oa * 0.8} ${50 - b - th - 4} ${80 - 14} ${50 - b - th - 6} 80 ${50 - b - th - 2} C${80 + 14} ${50 - b - th - 6} ${80 + oa * 0.8} ${50 - b - th - 4} ${80 + oa} 50 Z`,
      lipLow: `M${80 - oa} 50 C${80 - oa * 0.7} ${50 + b + th + 9} ${80 + oa * 0.7} ${50 + b + th + 9} ${80 + oa} 50 Z`,
      teethUp: { y: 50 - 2 * b, height: Math.max(0, b * 0.75) },
      teethLow: {
        y: 50 + 2 * b - lowTeeth,
        height: lowTeeth * (f.open > 0.5 ? 1 : 0.4),
      },
      tongue: {
        cy: 50 + b * 0.55 - f.tip * b * 0.3,
        ry: 5 + b * 0.4 + f.tip * 4,
        visible: f.open > 0.2,
      },
      tuck: f.tuck,
    },
  };
}
