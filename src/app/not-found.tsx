import Link from "next/link";
import { buttonStyles } from "@/components/button";
import { StarOrnament } from "@/components/ui/ornament";

export default function NotFound() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
      <StarOrnament className="h-14 w-14 text-accent-line" />
      <p className="font-display text-6xl text-ink-subtle">404</p>
      <h1 className="font-display text-3xl font-medium text-ink">
        Seite nicht gefunden
      </h1>
      <p className="max-w-md text-ink-muted">
        Diese Seite gibt es nicht oder du hast keinen Zugriff darauf.
      </p>
      <Link href="/" className={buttonStyles("primary", "md", "mt-2")}>
        Zur Startseite
      </Link>
    </div>
  );
}
