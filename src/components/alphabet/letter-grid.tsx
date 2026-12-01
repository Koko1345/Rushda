import { LetterTile } from "@/components/alphabet/letter-tile";
import { pronunciationKey } from "@/shared/harakat";
import type { Alphabet } from "@/shared/schemas/alphabet";

/**
 * Die 28 Buchstaben als Kacheln – auf der Buchstaben-Übersicht und in Level 1
 * von „Arabisch lesen“. Antippen spielt den Namen ab, der Info-Knopf führt
 * zur Buchstabenseite (`LetterTile`).
 * `className` setzt Spaltenzahl und Abstand (je nach verfügbarer Breite).
 */
export function LetterGrid({
  letters,
  audio,
  className = "grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-7",
}: Alphabet & { className?: string }) {
  return (
    // dir="rtl": Die Reihenfolge der Kacheln folgt der Leserichtung.
    <ol dir="rtl" aria-label="Buchstaben" className={`grid ${className}`}>
      {letters.map((letter) => (
        <LetterTile
          key={letter.id}
          // Nur was die Kachel braucht – sie läuft im Browser.
          letter={{
            id: letter.id,
            char: letter.char,
            name: letter.name,
            heavy: letter.heavy,
          }}
          src={audio[pronunciationKey(letter.char)]}
        />
      ))}
    </ol>
  );
}
