import Link from "next/link";
import { Fragment } from "react";
import { MixedText } from "@/components/mixed-text";
import { Icon } from "@/components/ui/icon";

export type Crumb = { label: string; href: string };

/** Pfad-Navigation, z. B. Start › Wissen – ʿIlm › Fiqh. */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Pfad" className="text-sm text-ink-subtle">
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
        {items.map((item, index) => (
          <Fragment key={item.href}>
            {index > 0 && (
              <li aria-hidden="true">
                <Icon
                  name="chevronRight"
                  className="h-3.5 w-3.5 rtl:rotate-180"
                />
              </li>
            )}
            <li>
              {index === items.length - 1 ? (
                <span aria-current="page" className="text-ink-muted">
                  <MixedText text={item.label} />
                </span>
              ) : (
                <Link href={item.href} className="transition hover:text-ink">
                  <MixedText text={item.label} />
                </Link>
              )}
            </li>
          </Fragment>
        ))}
      </ol>
    </nav>
  );
}
