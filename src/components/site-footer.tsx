import Link from "next/link";
import { LogoMark } from "@/components/ui/logo";

export function SiteFooter() {
  return (
    <footer className="site-footer mt-16 border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-ink-muted sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <LogoMark className="h-7" />
          <span className="font-display text-base text-ink">Rushda</span>
        </div>
        <nav aria-label="Fußzeile" className="flex flex-wrap gap-x-5 gap-y-2">
          <Link href="/#bereiche" className="hover:text-ink">
            Bereiche
          </Link>
          <Link href="/entdecken" className="hover:text-ink">
            Entdecken
          </Link>
          <Link href="/buchstaben" className="hover:text-ink">
            Buchstaben
          </Link>
        </nav>
      </div>
    </footer>
  );
}
