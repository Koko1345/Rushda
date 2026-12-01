import Link from "next/link";
import { buttonStyles } from "@/components/button";
import { MixedText } from "@/components/mixed-text";
import { FitTextGroup } from "@/components/ui/fit-text";
import { Logo } from "@/components/ui/logo";
import type { SectionSummary } from "@/shared/schemas/catalog";

// Kleine Farbakzente der Karten im Wechsel (Design-Tokens).
const accents = ["text-brand", "text-accent", "text-brand-strong"];

/**
 * Oberer Teil der Startseite („Wähle deinen Weg“): in der Mitte das Logo
 * (`Logo` quer, groß), darunter die Bereiche als hohe Karten.
 * Für alle gleich; Besucher bekommen zusätzlich „Kostenlos starten“.
 */
export function PathPicker({
  sections,
  signedIn,
}: {
  sections: SectionSummary[];
  signedIn: boolean;
}) {
  // Nur eine Hauptüberschrift je Seite: Angemeldete haben sie im Dashboard.
  const Wordmark = signedIn ? "p" : "h1";
  return (
    <section
      id="bereiche"
      aria-label="Was möchtest du lernen?"
      className="path-hero flex min-h-[calc(100svh-10rem)] scroll-mt-24 flex-col items-center justify-center gap-10 py-6 text-center"
    >
      <div className="flex flex-col items-center gap-5">
        <Wordmark>
          <Logo size="hero" />
        </Wordmark>
        <p className="choose-label text-sm font-medium tracking-[0.35em] text-ink-muted uppercase">
          Wähle deinen Weg
        </p>
      </div>

      {sections.length === 0 ? (
        <p className="text-ink-muted">Hier entstehen bald die ersten Kurse.</p>
      ) : (
        // Gemeinsame Größe der arabischen Deko-Titel: gleiche Grundlinie in allen Karten.
        <FitTextGroup className="w-full">
          <ul className="flex w-full flex-wrap justify-center gap-5">
            {sections.map((section, index) => {
              // Weder Level noch Unterbereiche: Karte ohne Link.
              const comingSoon =
                section.courseCount === 0 &&
                section.subsectionTitles.length === 0;
              return (
                <li
                  key={section.id}
                  className="w-full max-w-[17rem] sm:w-[15.5rem]"
                >
                  {comingSoon ? (
                    // Noch kein sichtbares Level: Karte ohne Link (Seite wäre 404).
                    <div
                      aria-disabled="true"
                      className="path-card group relative flex h-full min-h-[19.5rem] flex-col gap-3 overflow-hidden rounded-2xl border border-line bg-surface p-6 text-start shadow-soft"
                    >
                      <span
                        className={`card-label text-xs font-semibold tracking-[0.16em] uppercase ${accents[index % accents.length]}`}
                      >
                        {comingSoon
                          ? "Bald verfügbar"
                          : section.subsectionTitles.length > 0
                            ? section.subsectionTitles.join(" · ")
                            : section.courseCount === 1
                              ? "1 Kurs"
                              : `${section.courseCount} Kurse`}
                      </span>
                      <span className="card-title font-display text-3xl leading-tight font-bold text-ink">
                        <MixedText text={section.title} />
                      </span>
                      <span className="text-sm text-ink-muted">
                        <MixedText text={section.description} />
                      </span>
                      {/* Großer arabischer Titel als ruhiges „Bild“ – im Textfluss am Ende
                    (überdeckt nie Text), mittig, in allen Karten gleich groß und
                    so klein, dass auch der längste nie abgeschnitten wird. */}
                      {section.titleAr && (
                        <span
                          aria-hidden="true"
                          lang="ar"
                          dir="rtl"
                          data-fit-text
                          style={{ fontSize: "var(--fit-size, 4rem)" }}
                          className="pointer-events-none mt-auto w-max max-w-none self-center leading-[1.25] whitespace-nowrap text-ink opacity-15"
                        >
                          {section.titleAr}
                        </span>
                      )}
                    </div>
                  ) : (
                    <Link
                      href={`/bereiche/${section.slug}`}
                      className="path-card group relative flex h-full min-h-[19.5rem] flex-col gap-3 overflow-hidden rounded-2xl border border-line bg-surface p-6 text-start shadow-soft transition duration-200 hover:-translate-y-1 hover:border-line-strong hover:shadow-lift"
                    >
                      <span
                        className={`card-label text-xs font-semibold tracking-[0.16em] uppercase ${accents[index % accents.length]}`}
                      >
                        {comingSoon
                          ? "Bald verfügbar"
                          : section.subsectionTitles.length > 0
                            ? section.subsectionTitles.join(" · ")
                            : section.courseCount === 1
                              ? "1 Kurs"
                              : `${section.courseCount} Kurse`}
                      </span>
                      <span className="card-title font-display text-3xl leading-tight font-bold text-ink">
                        <MixedText text={section.title} />
                      </span>
                      <span className="text-sm text-ink-muted">
                        <MixedText text={section.description} />
                      </span>
                      {/* Großer arabischer Titel als ruhiges „Bild“ – im Textfluss am Ende
                    (überdeckt nie Text), mittig, in allen Karten gleich groß und
                    so klein, dass auch der längste nie abgeschnitten wird. */}
                      {section.titleAr && (
                        <span
                          aria-hidden="true"
                          lang="ar"
                          dir="rtl"
                          data-fit-text
                          style={{ fontSize: "var(--fit-size, 4rem)" }}
                          className="pointer-events-none mt-auto w-max max-w-none self-center leading-[1.25] whitespace-nowrap text-ink opacity-15"
                        >
                          {section.titleAr}
                        </span>
                      )}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </FitTextGroup>
      )}

      {!signedIn && (
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/registrieren" className={buttonStyles("primary", "lg")}>
            Kostenlos starten
          </Link>
          <Link href="/buchstaben" className={buttonStyles("secondary", "lg")}>
            Buchstaben entdecken
          </Link>
        </div>
      )}
    </section>
  );
}
