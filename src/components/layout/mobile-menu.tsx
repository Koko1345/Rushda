"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { signOutAction } from "@/app/actions/auth";
import { Icon, type IconName } from "@/components/ui/icon";

export type NavLink = { href: string; label: string; icon: IconName };

/**
 * Menü für schmale Bildschirme: Knopf öffnet eine Liste unter der Kopfzeile.
 * Schließt sich beim Klick auf einen Eintrag und mit Escape.
 */
export function MobileMenu({
  links,
  signedIn,
}: {
  links: NavLink[];
  signedIn: boolean;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="xl:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? "Menü schließen" : "Menü öffnen"}
        onClick={() => setOpen(!open)}
        className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-ink transition hover:bg-surface-muted"
      >
        <Icon name={open ? "close" : "menu"} />
      </button>
      {open && (
        <nav
          id={panelId}
          aria-label="Hauptmenü"
          className="absolute inset-x-0 top-full z-40 border-b border-line bg-surface px-4 pt-2 pb-4 shadow-lift"
        >
          <ul className="flex flex-col">
            {links.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-3 py-3 text-base text-ink hover:bg-surface-muted"
                >
                  <Icon name={link.icon} className="h-5 w-5 text-brand" />
                  {link.label}
                </Link>
              </li>
            ))}
            {signedIn && (
              <li>
                <form action={signOutAction}>
                  <button
                    type="submit"
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-base text-ink-muted hover:bg-surface-muted"
                  >
                    <Icon name="logout" className="h-5 w-5" />
                    Abmelden
                  </button>
                </form>
              </li>
            )}
          </ul>
        </nav>
      )}
    </div>
  );
}
