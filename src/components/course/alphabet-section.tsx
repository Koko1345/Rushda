import Link from "next/link";
import { LetterGrid } from "@/components/alphabet/letter-grid";
import type { loadAlphabet } from "@/server/page-data";

/**
 * „Die Buchstaben“: alle 28 Buchstaben zum Antippen (Ton) mit ⓘ zur
 * Buchstabenseite. Steht je nach `coursePageLayout` auf der Level-Seite von
 * Level 1 ("list") oder in dessen erster Lektion ("cards").
 */
export function AlphabetSection({
  alphabet,
}: {
  alphabet: Awaited<ReturnType<typeof loadAlphabet>>;
}) {
  return (
    <section aria-labelledby="buchstaben" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="buchstaben" className="section-title">
          Die Buchstaben
        </h2>
        <Link href="/buchstaben" className="link text-sm">
          Zur Buchstaben-Übersicht
        </Link>
      </div>
      <p className="text-ink-muted">
        Tippe auf einen Buchstaben, um seinen Namen zu hören – über das ⓘ unten
        kommst du zu seinen Formen und mehr Infos.
      </p>
      {/* Legende: Farbe der stark betonten (dunkel klingenden) Buchstaben
          gegenüber den übrigen (hell klingenden). */}
      <ul
        aria-label="Legende"
        className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink-muted"
      >
        <li className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="h-3.5 w-3.5 shrink-0 rounded-full bg-mark"
          />
          <span>
            <span className="font-medium text-ink">Dunkle Buchstaben</span> –
            stark betont (
            <span lang="ar" dir="rtl" className="arabic text-base text-mark">
              {alphabet.letters
                .filter((letter) => letter.heavy)
                .map((letter) => letter.char)
                .join(" ")}
            </span>
            )
          </span>
        </li>
        <li className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="h-3.5 w-3.5 shrink-0 rounded-full bg-ink"
          />
          <span>
            <span className="font-medium text-ink">Helle Buchstaben</span> –
            alle anderen
          </span>
        </li>
      </ul>
      <LetterGrid
        letters={alphabet.letters}
        audio={alphabet.audio}
        className="grid-cols-4 gap-2 sm:grid-cols-7"
      />
    </section>
  );
}
