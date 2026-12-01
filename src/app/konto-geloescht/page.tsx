import type { Metadata } from "next";
import Link from "next/link";
import { buttonStyles } from "@/components/button";

export const metadata: Metadata = { title: "Konto gelöscht – Rushda" };

export default function AccountDeletedPage() {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-start gap-4 py-10">
      <p className="eyebrow">Konto</p>
      <h1 className="page-title">Dein Konto wurde gelöscht</h1>
      <p className="text-ink-muted">
        Deine Daten sind entfernt. Danke, dass du mit uns gelernt hast – du bist
        jederzeit wieder willkommen.
      </p>
      <Link href="/" className={buttonStyles("secondary")}>
        Zur Startseite
      </Link>
    </div>
  );
}
