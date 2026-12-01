import type { Metadata } from "next";
import Link from "next/link";
import { LetterGrid } from "@/components/alphabet/letter-grid";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { buttonStyles } from "@/components/button";
import { ArabicText } from "@/components/mixed-text";
import { loadAlphabet } from "@/server/page-data";

export const metadata: Metadata = {
  title: "Buchstaben-Übersicht – Rushda",
  description:
    "Alle 28 Buchstaben mit ihren Formen und Aussprache – zum Anhören und Üben.",
};

export default async function AlphabetPage() {
  const { letters, audio } = await loadAlphabet();
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
      <Breadcrumbs
        items={[
          { label: "Start", href: "/" },
          { label: "Buchstaben", href: "/buchstaben" },
        ]}
      />
      <header className="relative flex flex-col gap-3 overflow-hidden rounded-3xl border border-line bg-surface px-6 py-8 shadow-soft sm:px-10">
        <p className="eyebrow relative">Arabisch</p>
        <div className="relative flex flex-wrap items-baseline justify-between gap-x-6">
          <h1 className="page-title">Buchstaben-Übersicht</h1>
          <ArabicText className="relative text-3xl text-brand-strong">
            الحروف العربية
          </ArabicText>
        </div>
        <p className="relative max-w-2xl text-lg text-ink-muted">
          28 Buchstaben, gelesen von rechts nach links – deshalb beginnt die
          Liste rechts oben mit Alif. Tippe auf einen Buchstaben, um seinen
          Namen zu hören – über das ⓘ unten kommst du zu seinen Formen und mehr
          Infos.
        </p>
        <Link
          href={`/buchstaben/${letters[0]!.id}`}
          className={buttonStyles("primary", "md", "relative self-start")}
        >
          Der Reihe nach lernen
        </Link>
      </header>

      <LetterGrid letters={letters} audio={audio} />
    </div>
  );
}
