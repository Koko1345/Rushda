"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavLink } from "@/components/layout/mobile-menu";

/** Ist dieser Menüpunkt die aktuelle Seite (oder eine Unterseite davon)? */
export function isCurrentNav(href: string, pathname: string) {
  const path = href.split("#")[0]!;
  if (path === "/" || path === "") return false; // „Bereiche“ ist nur eine Sprungmarke
  return pathname === path || pathname.startsWith(`${path}/`);
}

/**
 * Menüpunkte der Kopfzeile. Die aktuelle Seite bekommt `aria-current="page"` –
 * Screenreader sagen das an, und das Farbschema kann sie hervorheben.
 */
export function NavLinks({
  links,
  className,
}: {
  links: NavLink[];
  className: string;
}) {
  const pathname = usePathname();
  return links.map((link) => (
    <Link
      key={link.href}
      href={link.href}
      aria-current={isCurrentNav(link.href, pathname) ? "page" : undefined}
      className={className}
    >
      {link.label}
    </Link>
  ));
}
