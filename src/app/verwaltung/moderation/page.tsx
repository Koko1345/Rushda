import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { formatPostDate } from "@/components/feed/post-parts";
import { MixedText } from "@/components/mixed-text";
import { requirePageRole } from "@/server/auth/page";
import { listOpenReports } from "@/server/services/reports";
import { reportReasonLabels } from "@/shared/schemas/community";
import { DecisionForm } from "./decision-form";

export async function generateMetadata(): Promise<Metadata> {
  await requirePageRole(["ADMIN"]);
  return { title: "Moderation – Rushda" };
}

export default async function ModerationPage() {
  const admin = await requirePageRole(["ADMIN"]);
  const items = await listOpenReports(admin);
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <Breadcrumbs
        items={[
          { label: "Verwaltung", href: "/verwaltung" },
          { label: "Moderation", href: "/verwaltung/moderation" },
        ]}
      />
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-medium tracking-tight text-ink">
          Moderation
        </h1>
        <p className="text-sm text-ink-muted">
          Gemeldete Beiträge und Kommentare. Beim Ausblenden bekommt der
          Verfasser deine Begründung als Benachrichtigung.
        </p>
      </header>

      {items.length === 0 ? (
        <p className="card p-6 text-ink-muted">Keine offenen Meldungen.</p>
      ) : (
        <ul aria-label="Offene Meldungen" className="flex flex-col gap-4">
          {items.map((item) => (
            <li key={`${item.kind}-${item.id}`}>
              <article
                aria-label={`Meldung zu ${item.title}`}
                className="card flex flex-col gap-3 p-5"
              >
                <header className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
                  <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-xs font-medium">
                    {item.kind === "post" ? "Beitrag" : "Kommentar"}
                  </span>
                  von {item.author} ·{" "}
                  <Link
                    href={`/beitraege/${item.postId}${item.kind === "comment" ? `#kommentar-${item.id}` : ""}`}
                    className="link"
                  >
                    <MixedText text={item.title} />
                  </Link>
                </header>
                {item.excerpt && (
                  <blockquote className="rounded-xl bg-surface-muted p-3 whitespace-pre-line text-ink">
                    <MixedText text={item.excerpt} />
                  </blockquote>
                )}
                <ul className="flex flex-col gap-1 text-sm">
                  {item.reports.map((report, index) => (
                    <li key={index} className="text-ink-muted">
                      <strong className="text-ink">
                        {reportReasonLabels[report.reason]}
                      </strong>{" "}
                      · {formatPostDate(report.createdAt.toISOString())}
                      {report.details && <> – „{report.details}“</>}
                    </li>
                  ))}
                </ul>
                <DecisionForm kind={item.kind} id={item.id} />
              </article>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
