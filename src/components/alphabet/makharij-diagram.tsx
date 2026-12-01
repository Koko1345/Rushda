import { MixedText } from "@/components/mixed-text";
import { type Makhraj, makharijRegions } from "@/shared/makharij";
import { makharijDrawing } from "./makharij-geometry";

// „Wo entsteht der Laut?“ – Querschnitt durch Kopf, Mund und Rachen mit der
// Stellung für EINEN Buchstaben (Zunge, Lippen, Gaumensegel, Luftstrom,
// goldener Punkt = Ort des Lauts) und eine kleine Ansicht von vorn.
// Server-Komponente: alles wird beim Rendern berechnet; Bewegung (Luftstrom,
// Puls) und der Umschalter „Beschriftung“ laufen rein über CSS
// (`.makharij` in globals.css). Gezeichnet nach dem „Makhārij-Atlas“.

const labels: {
  line: string;
  x: number;
  y: number;
  text: string;
  end?: boolean;
}[] = [
  { line: "M300 196 H510", x: 516, y: 200, text: "Nasenraum" },
  {
    line: "M250 238 C300 270 420 262 510 262",
    x: 516,
    y: 266,
    text: "harter Gaumen",
  },
  {
    line: "M322 250 C360 280 460 300 510 302",
    x: 516,
    y: 306,
    text: "Gaumensegel",
  },
  { line: "M381 360 H510", x: 516, y: 364, text: "Rachen" },
  {
    line: "M360 410 C420 420 470 420 510 420",
    x: 516,
    y: 424,
    text: "Kehldeckel",
  },
  { line: "M374 505 H510", x: 516, y: 509, text: "Stimmritze" },
  { line: "M104 282 H50", x: 44, y: 286, text: "Lippen", end: true },
  {
    line: "M142 276 C120 250 80 240 50 240",
    x: 44,
    y: 244,
    text: "Schneidezähne",
    end: true,
  },
  {
    line: "M162 256 C150 210 90 196 50 196",
    x: 44,
    y: 200,
    text: "Zahndamm",
    end: true,
  },
];

export function MakharijDiagram({
  char,
  makhraj,
}: {
  char: string;
  makhraj: Makhraj;
}) {
  const d = makharijDrawing(makhraj.stance);
  const region = makharijRegions[makhraj.region];
  const clipId = `makharij-mouth-${makhraj.stance}`;
  const toggleId = `makharij-labels-${makhraj.stance}`;

  return (
    <figure className="makharij card grid gap-4 p-4 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] md:p-5">
      <div className="flex min-w-0 flex-col gap-2">
        <svg
          viewBox="-95 30 735 540"
          role="img"
          aria-label={`Querschnitt durch Kopf, Mund und Rachen: ${char} entsteht an der Stelle „${makhraj.place}“.`}
          className="h-auto w-full"
        >
          {/* Kopf */}
          <path
            fill="var(--anatomy-tissue)"
            stroke="var(--anatomy-tissue-line)"
            strokeWidth="1.5"
            d="M150 40 C110 60 118 120 128 150 C120 175 100 190 88 205 C84 213 92 222 112 222 C116 232 116 242 118 250 L130 300 L128 340 L150 420 L245 452 C250 480 252 520 254 570 L470 570 C470 480 480 400 490 330 C505 240 495 150 450 95 C400 40 260 20 150 40 Z"
          />
          {/* Nasen- und Mundraum, Rachen */}
          <path
            fill="var(--surface)"
            stroke="var(--anatomy-tissue-line)"
            d="M110 216 C118 200 128 188 142 181 C190 160 260 160 305 168 C335 174 358 190 368 222 L362 230 C340 232 320 233 300 234 L150 232 C132 230 120 226 112 222 Z"
          />
          <path
            fill="var(--surface)"
            stroke="var(--anatomy-tissue-line)"
            d="M152 261 C165 251 190 245 230 243 C265 242 290 245 304 248 L340 238 L362 230 L368 222 C378 228 381 240 382 258 C385 320 383 420 377 500 L374 570 L342 570 L343 512 C342 485 337 462 326 449 L268 418 L205 372 L178 344 L161 331 L152 297 L146 293 Z"
          />
          <path
            fill="var(--surface)"
            d="M112 286 L148 286 L158 332 L112 336 Z"
          />
          <g transform={d.jaw}>
            <path
              fill="var(--anatomy-tissue)"
              stroke="var(--anatomy-tissue-line)"
              strokeWidth="1.5"
              d="M120 300 C106 312 104 326 118 336 C124 342 120 350 114 364 C108 384 116 404 140 416 C180 432 220 444 262 452 C290 457 315 454 330 447 L268 418 L205 372 L178 344 L161 331 L150 298 Z"
            />
          </g>
          <path
            d={d.tongue}
            fill="var(--anatomy-tongue)"
            stroke="var(--anatomy-tongue-line)"
            strokeWidth="1.5"
          />
          <g transform={d.jaw}>
            <path
              fill="var(--anatomy-teeth)"
              stroke="var(--anatomy-teeth-line)"
              strokeWidth="1.2"
              d="M147 330 C144 318 143 306 145 297 L152 296 C156 306 159 318 161 331 Z"
            />
            <path
              d={d.lipLow}
              fill="var(--anatomy-lip)"
              stroke="var(--anatomy-tongue-line)"
              strokeOpacity="0.5"
            />
          </g>
          {/* Gaumensegel: oben = Nase zu, gesenkt = Nase offen */}
          <path
            d={d.velum}
            fill="none"
            stroke="var(--anatomy-tissue-line)"
            strokeWidth="16"
            strokeLinecap="round"
          />
          <path
            d={d.velum}
            fill="none"
            stroke="var(--anatomy-tissue)"
            strokeWidth="13"
            strokeLinecap="round"
          />
          <path
            fill="var(--anatomy-teeth)"
            stroke="var(--anatomy-teeth-line)"
            strokeWidth="1.2"
            d="M152 260 C146 270 141 282 139 293 L146 293 C149 283 153 273 159 264 Z"
          />
          <path
            d={d.lipUp}
            fill="var(--anatomy-lip)"
            stroke="var(--anatomy-tongue-line)"
            strokeOpacity="0.5"
          />
          <path
            fill="none"
            stroke="var(--anatomy-tissue-line)"
            strokeWidth="6"
            strokeLinecap="round"
            d="M343 446 C347 430 353 414 365 402"
          />
          {/* Stimmlippen */}
          <g
            stroke="var(--anatomy-tongue-line)"
            strokeWidth="5"
            strokeLinecap="round"
          >
            <line
              x1={d.vocalFolds.left[0]}
              x2={d.vocalFolds.left[1]}
              y1="505"
              y2="505"
            />
            <line
              x1={d.vocalFolds.right[0]}
              x2={d.vocalFolds.right[1]}
              y1="505"
              y2="505"
            />
          </g>
          {/* Luftstrom und Ort des Lauts */}
          {d.flows.map((path) => (
            <path key={path} className="makharij-air" d={path} />
          ))}
          {d.marks.map((mark) =>
            mark.kind === "glow" ? (
              <ellipse
                key={`${mark.x}-${mark.y}`}
                className="makharij-glow"
                cx={mark.x}
                cy={mark.y}
                rx={mark.rx}
                ry={mark.ry}
              />
            ) : (
              <g key={`${mark.x}-${mark.y}`}>
                <circle
                  className="makharij-ring"
                  cx={mark.x}
                  cy={mark.y}
                  r="12"
                />
                <circle
                  className="makharij-dot"
                  cx={mark.x}
                  cy={mark.y}
                  r="6"
                />
              </g>
            ),
          )}
          {d.friction.map((path) => (
            <path key={path} className="makharij-friction" d={path} />
          ))}
          <g className="makharij-labels">
            {labels.map((label) => (
              <g key={label.text}>
                <path className="makharij-label-line" d={label.line} />
                <text
                  className="makharij-label"
                  x={label.x}
                  y={label.y}
                  textAnchor={label.end ? "end" : undefined}
                >
                  {label.text}
                </text>
              </g>
            ))}
            <text
              className="makharij-label makharij-label-strong"
              x="250"
              y="368"
            >
              Zunge
            </text>
          </g>
        </svg>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1 text-xs text-ink-muted">
          <span className="flex flex-wrap gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="makharij-swatch-air" />
              Luftstrom
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="makharij-swatch-point" />
              Hier entsteht der Laut
            </span>
          </span>
          <label
            htmlFor={toggleId}
            className="makharij-toggle inline-flex items-center gap-1.5"
          >
            <input
              id={toggleId}
              type="checkbox"
              defaultChecked
              className="makharij-labels-toggle h-4 w-4 accent-[var(--brand-fill)]"
            />
            Beschriftung
          </label>
        </div>
      </div>

      <figcaption className="flex min-w-0 flex-col gap-3">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="eyebrow">
              {region.name} · {region.term}
            </p>
            <p className="mt-1 font-display text-xl font-medium text-ink">
              {makhraj.place}
            </p>
            <p className="font-display text-sm text-accent italic">
              {makhraj.term}
            </p>
          </div>
          <div className="flex flex-none flex-col items-center gap-1 text-xs text-ink-subtle">
            <svg
              viewBox="0 0 160 100"
              aria-hidden="true"
              className="h-16 w-26 rounded-xl border border-line bg-surface-muted"
            >
              <defs>
                <clipPath id={clipId}>
                  <path d={d.front.mouth} />
                </clipPath>
              </defs>
              <path d={d.front.lipUp} fill="var(--anatomy-lip)" />
              <path d={d.front.lipLow} fill="var(--anatomy-lip)" />
              <path d={d.front.mouth} fill="var(--anatomy-mouth)" />
              <g clipPath={`url(#${clipId})`}>
                <rect
                  x="40"
                  width="80"
                  fill="var(--anatomy-teeth)"
                  {...d.front.teethUp}
                />
                <rect
                  x="40"
                  width="80"
                  fill="var(--anatomy-teeth)"
                  {...d.front.teethLow}
                />
                {d.front.tongue.visible && (
                  <ellipse
                    cx="80"
                    rx="20"
                    cy={d.front.tongue.cy}
                    ry={d.front.tongue.ry}
                    fill="var(--anatomy-tongue)"
                  />
                )}
              </g>
              {d.front.tuck > 0 && (
                <rect
                  x="64"
                  y="44"
                  width="32"
                  height="7"
                  rx="2"
                  fill="var(--anatomy-teeth)"
                  stroke="var(--anatomy-teeth-line)"
                  strokeWidth="0.8"
                />
              )}
            </svg>
            von vorn
          </div>
        </div>
        <p className="leading-relaxed text-ink">
          <MixedText text={makhraj.description} />
        </p>
        {makhraj.note && (
          <p className="rounded-xl bg-accent-soft px-3 py-2 text-sm text-ink">
            {makhraj.note}
          </p>
        )}
        <p className="text-xs text-ink-subtle">
          Schematische Zeichnung zum Verstehen, kein anatomisch exaktes Bild –
          nach der klassischen Einteilung der Makhārij, von einem Lehrer zu
          prüfen.
        </p>
      </figcaption>
    </figure>
  );
}
