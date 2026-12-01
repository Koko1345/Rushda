import { MixedText } from "@/components/mixed-text";
import { highlightEnd, highlightStart } from "@/shared/schemas/search";

/**
 * Textausschnitt der Suche: Treffer stehen zwischen ⟦ und ⟧ und werden hier
 * als <mark> gezeigt. Bewusst kein HTML vom Server – React setzt nur Text,
 * so kann über Inhalte nichts eingeschleust werden.
 */
export function Highlight({ text }: { text: string }) {
  const parts: { text: string; hit: boolean }[] = [];
  let rest = text;
  while (rest.length > 0) {
    const start = rest.indexOf(highlightStart);
    if (start === -1) {
      parts.push({ text: rest, hit: false });
      break;
    }
    const end = rest.indexOf(highlightEnd, start + 1);
    if (end === -1) {
      parts.push({ text: rest.replace(highlightStart, ""), hit: false });
      break;
    }
    if (start > 0) parts.push({ text: rest.slice(0, start), hit: false });
    parts.push({ text: rest.slice(start + 1, end), hit: true });
    rest = rest.slice(end + 1);
  }
  return (
    <>
      {parts.map((part, index) =>
        part.hit ? (
          <mark key={index} className="rounded bg-accent-soft px-0.5 text-ink">
            <MixedText text={part.text} />
          </mark>
        ) : (
          <MixedText key={index} text={part.text} />
        ),
      )}
    </>
  );
}
