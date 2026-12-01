// Komposition „رُشْدَا“ (Rushda, mit Alif am Ende) im Diwani-Geist, gezeichnet
// mit der Breitfeder aus `qalam.ts`. Koordinaten in einem 1000×1000-Feld.
// Lesereihenfolge von rechts: ر – ش – د – ا (ر und د verbinden sich nicht nach
// links, deshalb drei Teile, die frei angeordnet werden dürfen).
import { dotToSvg, type Point, type Stroke, strokeToSvg } from "./qalam";

/** Grundbreite der Feder. */
export const PEN_WIDTH = 70;

/** Kleines Diwani-Schmuckzeichen: Häkchen mit auslaufendem Strich. */
const hook = ([x, y]: Point, s = 1): Stroke => ({
  segs: [
    [
      [x, y],
      [x - 4 * s, y - 14 * s],
      [x + 10 * s, y - 20 * s],
      [x + 12 * s, y - 8 * s],
    ],
    [
      [x + 12 * s, y - 8 * s],
      [x + 6 * s, y + 6 * s],
      [x - 14 * s, y + 18 * s],
      [x - 34 * s, y + 26 * s],
    ],
  ],
  w: 0.24 * s,
  taper: [0.15, 0.35],
});

const letters: Stroke[] = [
  // ا – hoch, leicht gebogen, oben mit Ansatz
  {
    segs: [
      [
        [330, 140],
        [312, 300],
        [292, 520],
        [282, 690],
      ],
    ],
    w: 1,
    taper: [0.05, 0.25],
  },
  {
    segs: [
      [
        [372, 138],
        [362, 126],
        [344, 124],
        [331, 142],
      ],
    ],
    w: 0.5,
    taper: [0.35, 0.1],
  },
  // ر – Kopf oben rechts, dann langer Schwung unter dem ganzen Wort
  {
    segs: [
      [
        [842, 300],
        [866, 380],
        [852, 490],
        [800, 585],
      ],
      [
        [800, 585],
        [700, 735],
        [460, 805],
        [230, 805],
      ],
      [
        [230, 805],
        [165, 805],
        [128, 785],
        [112, 745],
      ],
    ],
    w: 1.1,
    taper: [0.05, 0.1],
  },
  // ش – drei weiche Zähne, dann Verbindung nach links zum د
  {
    segs: [
      [
        [700, 440],
        [704, 480],
        [700, 528],
        [688, 545],
      ],
      [
        [688, 545],
        [672, 562],
        [646, 560],
        [640, 536],
      ],
      [
        [640, 536],
        [636, 505],
        [640, 470],
        [644, 452],
      ],
      [
        [644, 452],
        [648, 500],
        [644, 540],
        [628, 552],
      ],
      [
        [628, 552],
        [608, 566],
        [585, 560],
        [580, 536],
      ],
      [
        [580, 536],
        [577, 505],
        [580, 474],
        [584, 456],
      ],
      [
        [584, 456],
        [588, 510],
        [584, 556],
        [552, 568],
      ],
      [
        [552, 568],
        [510, 582],
        [450, 580],
        [412, 566],
      ],
    ],
    w: 0.85,
    taper: [0.08, 0.03],
  },
  // د – aus der Verbindung hinauf, Kopf nach links oben
  {
    segs: [
      [
        [414, 568],
        [450, 530],
        [462, 476],
        [440, 430],
      ],
      [
        [440, 430],
        [428, 404],
        [404, 394],
        [378, 400],
      ],
    ],
    w: 0.9,
    taper: [0.04, 0.3],
  },
  // Damma über ر
  {
    segs: [
      [
        [872, 200],
        [900, 174],
        [930, 192],
        [906, 222],
      ],
      [
        [906, 222],
        [884, 250],
        [850, 272],
        [818, 278],
      ],
    ],
    w: 0.48,
    taper: [0.2, 0.35],
  },
  // Sukun über ش
  {
    segs: [
      [
        [612, 286],
        [642, 262],
        [676, 284],
        [656, 310],
      ],
      [
        [656, 310],
        [636, 334],
        [600, 322],
        [612, 286],
      ],
    ],
    w: 0.4,
    taper: [0.05, 0.05],
  },
  // Fatha über د
  {
    segs: [
      [
        [500, 342],
        [474, 352],
        [448, 362],
        [414, 376],
      ],
    ],
    w: 0.55,
    taper: [0.15, 0.35],
  },
];

/** Schmuckzeichen in den Lücken – berühren keine Buchstaben. */
const ornaments: Stroke[] = [
  hook([575, 200], 1.25),
  hook([205, 300], 1.15),
  hook([205, 520], 1.15),
  hook([945, 400], 1.15),
  hook([945, 600], 1.1),
  hook([575, 690], 1.25),
  hook([395, 700], 1.1),
  hook([215, 705], 1.0),
];

/** Drei Punkte des ش als Dreieck. */
const dots: Point[] = [
  [662, 396],
  [614, 396],
  [638, 352],
];

/** Die ganze Komposition als SVG-Inhalt (ohne Farbe – die setzt die Gruppe). */
export function rushdaSvg({ withOrnaments = true } = {}): string {
  const strokes = withOrnaments ? [...letters, ...ornaments] : letters;
  return (
    strokes.map((stroke) => strokeToSvg(stroke, PEN_WIDTH)).join("") +
    dots.map((point) => dotToSvg(point, 44)).join("")
  );
}
