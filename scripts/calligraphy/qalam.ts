// Breitfeder-Simulation (Qalam): Eine schräg gehaltene, breite Federspitze
// wird entlang von Bézier-Kurven gezogen. Die überstrichene Fläche ergibt den
// Strich – dick, wo die Bewegung quer zur Feder läuft, dünn, wo sie längs
// läuft. So entsteht der Dick-dünn-Wechsel echter Tinte von selbst.

export type Point = [number, number];
/** Kubische Bézier-Kurve: Start, zwei Kontrollpunkte, Ende. */
export type Segment = [Point, Point, Point, Point];
export type Stroke = {
  segs: Segment[];
  /** Federbreite relativ zur Grundbreite. */
  w?: number;
  /** Weiches Ansetzen/Abheben: Anteil des Strichs am Anfang/Ende. */
  taper?: [number, number];
};

/** Federwinkel 45° – kräftige Schwünge, feine Ausläufe. */
const NIB_ANGLE = (45 * Math.PI) / 180;
const SAMPLES_PER_SEGMENT = 28;

function bezier([a, b, c, d]: Segment, t: number): Point {
  const u = 1 - t;
  return [
    u * u * u * a[0] +
      3 * u * u * t * b[0] +
      3 * u * t * t * c[0] +
      t * t * t * d[0],
    u * u * u * a[1] +
      3 * u * u * t * b[1] +
      3 * u * t * t * c[1] +
      t * t * t * d[1],
  ];
}

const fmt = (value: number) => Number(value.toFixed(1)).toString();

/**
 * Ein Strich als SVG: der Umriss (obere Federkante vorwärts, untere rückwärts)
 * plus kleine Vierecke, die Stellen füllen, an denen sich die Kanten kreuzen.
 */
export function strokeToSvg(stroke: Stroke, baseWidth: number): string {
  const width = (stroke.w ?? 1) * baseWidth;
  const [t0, t1] = stroke.taper ?? [0.12, 0.18];
  const points: Point[] = [];
  for (const seg of stroke.segs) {
    for (let i = 0; i <= SAMPLES_PER_SEGMENT; i++) {
      points.push(bezier(seg, i / SAMPLES_PER_SEGMENT));
    }
  }
  const n = points.length;
  const dx = Math.cos(NIB_ANGLE) / 2;
  const dy = -Math.sin(NIB_ANGLE) / 2;
  const widthAt = (k: number) => {
    const t = k / (n - 1);
    const start = t < t0 ? 0.35 + 0.65 * Math.sin(((t / t0) * Math.PI) / 2) : 1;
    const end =
      t > 1 - t1 ? 0.25 + 0.75 * Math.sin((((1 - t) / t1) * Math.PI) / 2) : 1;
    return width * Math.min(start, end);
  };
  const upper: string[] = [];
  const lower: string[] = [];
  for (let k = 0; k < n; k++) {
    const [x, y] = points[k]!;
    const w = widthAt(k);
    upper.push(`${fmt(x + dx * w)},${fmt(y + dy * w)}`);
    lower.push(`${fmt(x - dx * w)},${fmt(y - dy * w)}`);
  }
  let quads = "";
  for (let k = 0; k < n - 1; k += 2) {
    const next = Math.min(k + 2, n - 1);
    quads += `<polygon points="${upper[k]} ${upper[next]} ${lower[next]} ${lower[k]}"/>`;
  }
  return `<polygon points="${[...upper, ...lower.reverse()].join(" ")}"/>${quads}`;
}

/** Qalam-Punkt: eine auf die Spitze gestellte Raute. */
export function dotToSvg([x, y]: Point, size: number): string {
  const s = size / 2;
  return `<polygon points="${fmt(x)},${fmt(y - s)} ${fmt(x + s * 0.9)},${fmt(y)} ${fmt(x)},${fmt(y + s)} ${fmt(x - s * 0.9)},${fmt(y)}"/>`;
}
