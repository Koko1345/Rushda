import {
  arabicLetters,
  letterForms,
  positionLabels,
} from "@/shared/arabic-letters";

const shownPositions = ["initial", "medial", "final"] as const;

/**
 * Alle 28 Buchstaben in ihren drei Stellungen (Anfang, Mitte, Ende) als
 * Karten – wie eine Lesetafel: rechts oben geht es los, in jeder Karte von
 * rechts nach links. Darüber steht, welcher Buchstabe es ist.
 * Im Lektionstext eingefügt über einen Code-Block ```buchstaben-formen```.
 */
export function LetterFormsGrid() {
  return (
    <div className="my-6 flex flex-col gap-3">
      <p className="text-sm text-ink-muted">
        In jeder Karte von rechts nach links: am Anfang · in der Mitte · am
        Ende.
      </p>
      <ol
        dir="rtl"
        aria-label="Buchstaben in ihren Stellungen"
        className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
      >
        {arabicLetters.map((letter) => {
          const forms = letterForms(letter);
          return (
            <li
              key={letter.id}
              className="flex flex-col items-center gap-2 rounded-2xl border border-line bg-surface-muted px-2 pt-2 pb-3"
            >
              {/* Trennlinie zwischen Buchstabe (oben) und seinen drei Formen. */}
              <p
                dir="ltr"
                className="flex w-full items-baseline justify-center gap-1.5 border-b border-line pb-1.5 text-sm font-medium text-ink-muted"
              >
                <span lang="ar" dir="rtl" className="arabic text-lg text-ink">
                  {letter.char}
                </span>
                {letter.name}
              </p>
              <p
                lang="ar"
                dir="rtl"
                className="arabic flex gap-x-2.5 text-3xl leading-[1.8] text-ink sm:gap-x-4"
              >
                {shownPositions.map((position) => (
                  <span key={position}>
                    <span className="sr-only" lang="de" dir="ltr">
                      {positionLabels[position]}:{" "}
                    </span>
                    {forms[position]}
                  </span>
                ))}
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
