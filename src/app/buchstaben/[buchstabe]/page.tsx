import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MakharijDiagram } from "@/components/alphabet/makharij-diagram";
import { AudioButton } from "@/components/audio/audio-button";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { buttonStyles } from "@/components/button";
import { ArabicText, MixedText } from "@/components/mixed-text";
import { loadAlphabet } from "@/server/page-data";
import {
  arabicLetters,
  heavyLetterHint,
  isHeavyLetter,
  letterPositions,
  positionLabels,
} from "@/shared/arabic-letters";

/** „خ ص ض ط ظ غ ق“ in Alphabet-Reihenfolge. */
const heavyLetterChars = arabicLetters
  .filter(isHeavyLetter)
  .map((letter) => letter.char)
  .join(" ");
import { pronunciationKey } from "@/shared/harakat";

type Props = PageProps<"/buchstaben/[buchstabe]">;

async function loadLetter(id: string) {
  const { letters, audio } = await loadAlphabet();
  const index = letters.findIndex((letter) => letter.id === id);
  if (index === -1) {
    notFound();
  }
  return {
    letter: letters[index]!,
    previous: letters[index - 1],
    next: letters[index + 1],
    position: index + 1,
    total: letters.length,
    audio,
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { letter } = await loadLetter((await params).buchstabe);
  return { title: `${letter.name} ${letter.char} – Buchstaben – Rushda` };
}

export default async function LetterPage({ params }: Props) {
  const { letter, previous, next, position, total, audio } = await loadLetter(
    (await params).buchstabe,
  );
  const sound = (text: string) => audio[pronunciationKey(text)];

  return (
    <article className="mx-auto flex w-full max-w-3xl flex-col gap-8">
      <Breadcrumbs
        items={[
          { label: "Start", href: "/" },
          { label: "Buchstaben", href: "/buchstaben" },
          { label: letter.name, href: `/buchstaben/${letter.id}` },
        ]}
      />

      <header className="relative flex flex-col items-center gap-2 overflow-hidden rounded-3xl border border-line bg-surface px-6 py-10 text-center shadow-soft">
        <p className="eyebrow relative">
          Buchstabe {position} von {total}
        </p>
        <ArabicText size="display" className="relative text-ink">
          {letter.char}
        </ArabicText>
        <h1 className="relative flex items-center gap-3 font-display text-3xl font-medium text-ink">
          {letter.name}
          <ArabicText className="text-2xl font-normal text-brand-strong">
            {letter.nameAr}
          </ArabicText>
        </h1>
        <AudioButton
          src={sound(letter.char)}
          label={`Name von ${letter.name} anhören`}
          size="lg"
          className="relative"
        />
        <p className="relative max-w-md text-ink-muted">
          Laut: <strong>{letter.transliteration}</strong> – {letter.hint}
        </p>
        {letter.heavy && (
          <p className="relative max-w-md rounded-xl bg-accent-soft px-3 py-2 text-sm text-ink">
            <strong className="text-mark">Stark betont:</strong>{" "}
            {heavyLetterHint}. Einer von sieben solchen Buchstaben:{" "}
            <ArabicText>{heavyLetterChars}</ArabicText>.
          </p>
        )}
      </header>

      <section aria-labelledby="aussprache" className="flex flex-col gap-3">
        <h2 id="aussprache" className="section-title">
          So sprichst du ihn
        </h2>
        <p className="card p-5 text-ink">
          <MixedText text={letter.details.articulation} />
        </p>
      </section>

      {letter.makhraj && (
        <section aria-labelledby="makhraj" className="flex flex-col gap-3">
          <h2 id="makhraj" className="section-title">
            Wo entsteht der Laut?
          </h2>
          <MakharijDiagram char={letter.char} makhraj={letter.makhraj} />
        </section>
      )}

      <section aria-labelledby="formen" className="flex flex-col gap-3">
        <h2 id="formen" className="section-title">
          Formen
        </h2>
        <p className="text-sm text-ink-muted">
          {letter.connectsToNext
            ? "Der Buchstabe verbindet sich nach beiden Seiten und hat deshalb vier Formen."
            : "Dieser Buchstabe verbindet sich nie mit dem folgenden – am Anfang sieht er aus wie allein, in der Mitte wie am Ende."}
        </p>
        {/* Von rechts nach links: allein, Anfang, Mitte, Ende. */}
        <ol dir="rtl" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {letterPositions.map((position) => (
            <li
              key={position}
              dir="ltr"
              className="flex flex-col items-center rounded-2xl border border-line bg-surface p-4 shadow-soft"
            >
              <ArabicText size="xl">{letter.forms[position]}</ArabicText>
              <span className="text-sm text-ink-muted">
                {positionLabels[position]}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="silben" className="flex flex-col gap-3">
        <h2 id="silben" className="section-title">
          Mit Harakat
        </h2>
        <p className="text-sm text-ink-muted">
          Fatha (a), Kasra (i) und Damma (u) – höre und sprich nach.
        </p>
        <ul dir="rtl" className="grid grid-cols-3 gap-3">
          {letter.syllables.map((syllable) => (
            <li
              key={syllable.text}
              dir="ltr"
              className="flex flex-col items-center gap-1 rounded-2xl border border-line bg-surface p-4 shadow-soft"
            >
              <ArabicText size="xl">{syllable.text}</ArabicText>
              <span className="text-sm font-medium text-ink-muted">
                {syllable.transliteration}
              </span>
              <AudioButton
                src={sound(syllable.text)}
                label={`${syllable.transliteration} anhören`}
              />
            </li>
          ))}
        </ul>
      </section>

      {/* Zwei Spalten nur, wenn es beides gibt – sonst volle Breite. */}
      <div
        className={`grid gap-6 ${
          letter.details.confusions.length > 0 &&
          letter.details.notes.length > 0
            ? "md:grid-cols-2"
            : ""
        }`}
      >
        {letter.details.confusions.length > 0 && (
          <section
            aria-labelledby="verwechseln"
            className="flex flex-col gap-3"
          >
            <h2 id="verwechseln" className="section-title">
              Nicht verwechseln mit
            </h2>
            <ul className="card flex flex-col gap-2 p-5 text-ink">
              {letter.details.confusions.map((item) => (
                <li key={item} className="leading-relaxed">
                  <MixedText text={item} />
                </li>
              ))}
            </ul>
          </section>
        )}
        {letter.details.notes.length > 0 && (
          <section
            aria-labelledby="gut-zu-wissen"
            className="flex flex-col gap-3"
          >
            <h2 id="gut-zu-wissen" className="section-title">
              Gut zu wissen
            </h2>
            <ul className="card flex list-disc flex-col gap-2 p-5 ps-9 text-ink">
              {letter.details.notes.map((note) => (
                <li key={note} className="leading-relaxed">
                  <MixedText text={note} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <nav
        aria-label="Buchstaben"
        className="flex items-center justify-between gap-4 border-t border-line pt-6 text-sm"
      >
        {previous ? (
          <Link
            href={`/buchstaben/${previous.id}`}
            className={buttonStyles("ghost")}
          >
            ← {previous.name}
          </Link>
        ) : (
          <Link href="/buchstaben" className={buttonStyles("ghost")}>
            ← Übersicht
          </Link>
        )}
        {next ? (
          <Link
            href={`/buchstaben/${next.id}`}
            className={buttonStyles("primary")}
          >
            Weiter: {next.name} →
          </Link>
        ) : (
          <Link href="/buchstaben" className={buttonStyles("primary")}>
            Geschafft – zur Übersicht
          </Link>
        )}
      </nav>
    </article>
  );
}
