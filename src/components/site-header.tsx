import Link from "next/link";
import { signOutAction } from "@/app/actions/auth";
import { buttonStyles } from "@/components/button";
import { DesignMenu } from "@/components/layout/design-menu";
import { MobileMenu, type NavLink } from "@/components/layout/mobile-menu";
import { NavLinks } from "@/components/layout/nav-links";
import { NotificationBell } from "@/components/layout/notification-bell";
import {
  DesignToggles,
  PaletteToggle,
  ThemeToggle,
} from "@/components/layout/theme-toggle";
import { Icon } from "@/components/ui/icon";
import { Logo } from "@/components/ui/logo";
import { getPageUser } from "@/server/auth/page";
import { hasRole } from "@/server/auth/permissions";
import { unreadNotificationCount } from "@/server/services/notifications";

const navLinkClass =
  "inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium whitespace-nowrap text-ink-muted transition hover:bg-surface-muted hover:text-ink";

export async function SiteHeader() {
  const user = await getPageUser();
  const unread = await unreadNotificationCount(user);

  // Dieselben Ziele für Desktop-Leiste und Handy-Menü.
  // Nur Anzeige – die echte Rechteprüfung passiert auf der Seite und im Service.
  const links: NavLink[] = [
    { href: "/#bereiche", label: "Bereiche", icon: "layers" },
    { href: "/entdecken", label: "Entdecken", icon: "sparkle" },
    { href: "/buchstaben", label: "Buchstaben", icon: "letters" },
  ];
  if (user) {
    links.push({ href: "/wiederholen", label: "Wiederholen", icon: "clock" });
  }
  if (hasRole(user, ["ADMIN", "TEACHER"])) {
    links.push({ href: "/verwaltung", label: "Verwaltung", icon: "settings" });
  }
  if (hasRole(user, ["ADMIN"])) {
    links.push({ href: "/admin/nutzer", label: "Nutzer", icon: "users" });
  }
  const mobileLinks: NavLink[] = user
    ? [...links, { href: "/profil", label: user.name, icon: "user" }]
    : [
        ...links,
        { href: "/anmelden", label: "Anmelden", icon: "user" },
        { href: "/registrieren", label: "Registrieren", icon: "sparkle" },
      ];

  const designControls = (
    <>
      <PaletteToggle />
      <DesignToggles />
    </>
  );

  return (
    <header className="site-header sticky top-0 z-30 border-b border-line bg-canvas/85 backdrop-blur supports-[backdrop-filter]:bg-canvas/75">
      <div className="relative mx-auto flex h-16 max-w-6xl items-center gap-1 px-4 sm:gap-2">
        <Link
          href="/"
          className="me-auto flex items-center rounded-xl py-1 pe-2"
        >
          <Logo size="header" />
        </Link>

        <nav
          aria-label="Hauptmenü"
          className="hidden items-center gap-1 xl:flex"
        >
          <NavLinks links={links} className={navLinkClass} />
        </nav>

        <Link
          href="/suche"
          aria-label="Suche"
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-ink-muted transition hover:bg-surface-muted hover:text-ink"
        >
          <Icon name="search" />
        </Link>
        {user && <NotificationBell unread={unread} />}
        {/* Test-Designs hinter einem Knopf – direkt wären sie zu breit. */}
        <DesignMenu>{designControls}</DesignMenu>
        <ThemeToggle />

        {/* Menüpunkte und Konto erst ab 1280 px – darunter im ☰-Menü (ein
            Admin hat sechs Menüpunkte, das passt vorher nicht). */}
        <div className="hidden items-center gap-2 xl:flex">
          {user ? (
            <>
              {/* Nur das Symbol (Name als Tooltip) – mit Namen ist die Zeile
                  bei einem Admin (sechs Menüpunkte) zu breit. */}
              <Link
                href="/profil"
                aria-label={`Profil: ${user.name}`}
                title={user.name}
                className={navLinkClass}
              >
                <Icon name="user" className="h-4 w-4" />
              </Link>
              <form action={signOutAction}>
                <button type="submit" className={navLinkClass}>
                  Abmelden
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/anmelden" className={navLinkClass}>
                Anmelden
              </Link>
              <Link
                href="/registrieren"
                className={buttonStyles("primary", "sm")}
              >
                Registrieren
              </Link>
            </>
          )}
        </div>

        <MobileMenu links={mobileLinks} signedIn={user !== null} />
      </div>
    </header>
  );
}
