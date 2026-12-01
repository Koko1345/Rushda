import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { StarPattern } from "@/components/ui/ornament";

/** Hinweis auf die Buchstaben-Übersicht (für alle sichtbar, auch ohne Konto). */
export function AlphabetTeaser() {
  return (
    <Link
      href="/buchstaben"
      className="group relative flex items-center gap-5 overflow-hidden rounded-2xl border border-line bg-brand-soft p-5 transition hover:border-brand/40 sm:p-6"
    >
      <StarPattern />
      <span
        lang="ar"
        dir="rtl"
        className="arabic relative shrink-0 text-4xl leading-[1.6] text-brand-strong sm:text-5xl"
      >
        أ ب ت
      </span>
      <span className="relative flex flex-1 flex-col gap-1">
        <span className="font-display text-xl font-medium text-ink">
          Buchstaben-Übersicht
        </span>
        <span className="text-sm text-ink-muted">
          Alle 28 Buchstaben mit ihren Formen – zum Anhören und Nachsprechen.
        </span>
      </span>
      <Icon
        name="arrowRight"
        className="relative h-5 w-5 text-brand transition group-hover:translate-x-1 rtl:rotate-180"
      />
    </Link>
  );
}
