import type { ComponentProps } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { LetterFormsGrid } from "@/components/alphabet/letter-forms-grid";
import {
  harakatTableBlock,
  letterFormsBlock,
  soundPairsBlock,
  wordTableBlock,
  wordTableRows,
} from "@/shared/content-blocks";
import type { AudioMap } from "@/shared/schemas/pronunciations";
import { HarakatTable } from "./harakat-table";
import { SoundPairsTable } from "./sound-pairs-table";
import { WordTable } from "./word-table";
import { rehypeArabic } from "./rehype-arabic";

// Markdown → React. Sicher: react-markdown führt HTML im Text NICHT aus
// (kein dangerouslySetInnerHTML), Links mit "javascript:" werden entfernt.
// Doku: https://github.com/remarkjs/react-markdown

type Components = ComponentProps<typeof ReactMarkdown>["components"];

/**
 * react-markdown übergibt eigenen Komponenten zusätzlich `node` (den Baumknoten)
 * und ggf. eine `className` (z. B. "arabic" aus rehypeArabic). `node` darf nicht
 * ins HTML, und unsere Klassen sollen die vorhandenen ergänzen, nicht ersetzen.
 */
function attrs<P extends { node?: unknown; className?: string }>(
  base: string,
  props: P,
) {
  const { node, className, ...rest } = props;
  void node;
  return { ...rest, className: className ? `${base} ${className}` : base };
}

// Eigene Gestaltung je Element (statt eines zusätzlichen Typografie-Plugins).
// "# Überschrift" wird zu <h2>, weil <h1> der Lektionstitel der Seite ist.
const components: Components = {
  h1: (p) => (
    <h2
      {...attrs(
        "mt-10 mb-4 font-display text-2xl font-medium tracking-tight text-ink",
        p,
      )}
    />
  ),
  h2: (p) => (
    <h3 {...attrs("mt-8 mb-3 font-display text-xl font-medium text-ink", p)} />
  ),
  h3: (p) => <h4 {...attrs("mt-6 mb-2 text-lg font-semibold text-ink", p)} />,
  p: (p) => <p {...attrs("my-4 leading-8", p)} />,
  ul: (p) => (
    <ul
      {...attrs("my-4 list-disc space-y-1.5 ps-6 marker:text-accent-line", p)}
    />
  ),
  ol: (p) => (
    <ol
      {...attrs("my-4 list-decimal space-y-1.5 ps-6 marker:text-ink-subtle", p)}
    />
  ),
  a: (p) => <a {...attrs("link", p)} />,
  strong: (p) => <strong {...attrs("font-semibold text-ink", p)} />,
  blockquote: (p) => (
    <blockquote
      {...attrs(
        "my-6 rounded-e-2xl border-s-4 border-accent-line bg-accent-soft/60 px-5 py-3 text-ink",
        p,
      )}
    />
  ),
  table: (p) => (
    <div className="card my-6 overflow-x-auto">
      <table {...attrs("w-full border-collapse text-[0.95em]", p)} />
    </div>
  ),
  th: (p) => (
    <th
      {...attrs(
        "border-b border-line bg-surface-muted px-4 py-2.5 text-start font-medium text-ink",
        p,
      )}
    />
  ),
  td: (p) => (
    <td {...attrs("border-b border-line px-4 py-2.5 text-start", p)} />
  ),
  code: (p) => (
    <code
      {...attrs("rounded-xl bg-surface-muted px-1.5 py-0.5 text-[0.9em]", p)}
    />
  ),
  hr: (p) => <hr {...attrs("my-8 border-line", p)} />,
};

/**
 * Besondere Blöcke (Kennungen in src/shared/content-blocks.ts): Ein Code-Block
 * ```buchstaben-formen```, ```harakat-tabelle```, ```laute-vergleich``` oder ```woerter``` fügt an der Stelle eine
 * Komponente ein – auch Lehrer können sie so in einen Text setzen. Aufnahmen
 * (`audio`) liefert der Server mit der Lektion.
 */
function withBlocks(audio: AudioMap | undefined): Components {
  return {
    ...components,
    pre: (p) => {
      const language = codeLanguage(p.node);
      if (language === letterFormsBlock) return <LetterFormsGrid />;
      if (language === harakatTableBlock) return <HarakatTable audio={audio} />;
      if (language === soundPairsBlock)
        return <SoundPairsTable audio={audio} />;
      if (language === wordTableBlock)
        return (
          <WordTable rows={wordTableRows(codeText(p.node))} audio={audio} />
        );
      const { node, ...rest } = p;
      void node;
      return <pre {...rest} />;
    },
  };
}

/** Text eines Code-Blocks aus dem Baumknoten von <pre>. */
function codeText(node: unknown): string {
  const collect = (n: unknown): string => {
    const item = n as { type?: string; value?: unknown; children?: unknown[] };
    if (item?.type === "text" && typeof item.value === "string") {
      return item.value;
    }
    return (item?.children ?? []).map(collect).join("");
  };
  return collect(node);
}

/** Sprache eines Code-Blocks (```sprache) aus dem Baumknoten von <pre>. */
function codeLanguage(node: unknown): string | null {
  const code = (
    node as
      | {
          children?: {
            tagName?: string;
            properties?: { className?: unknown };
          }[];
        }
      | undefined
  )?.children?.[0];
  if (code?.tagName !== "code") return null;
  const classes = Array.isArray(code.properties?.className)
    ? (code.properties.className as unknown[])
    : [];
  const language = classes.find(
    (name): name is string =>
      typeof name === "string" && name.startsWith("language-"),
  );
  return language ? language.slice("language-".length) : null;
}

export function Markdown({
  children,
  audio,
}: {
  children: string;
  /** Aufnahmen für Blöcke mit Ton (z. B. ```harakat-tabelle```). */
  audio?: AudioMap;
}) {
  return (
    <div className="text-[1.0625rem] text-ink/90 [&>*:first-child]:mt-0">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeArabic]}
        components={withBlocks(audio)}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
