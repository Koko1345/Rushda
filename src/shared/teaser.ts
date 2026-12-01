export const teaserMaxLength = 300;

/**
 * Anfang einer Lektion für Besucher ohne Anmeldung: der erste Absatz, der keine
 * Überschrift ist, höchstens `teaserMaxLength` Zeichen (an einer Wortgrenze
 * gekürzt, mit "…"). Wird auf dem Server berechnet, damit der volle Inhalt den
 * Browser nie erreicht.
 */
export function lessonTeaser(markdown: string): string {
  const blocks = markdown
    .trim()
    .split(/\n\s*\n/)
    .map((block) => block.trim());
  const firstBlock = blocks.find((block) => !block.startsWith("#")) ?? "";
  if (firstBlock.length <= teaserMaxLength) {
    return firstBlock;
  }
  const cut = firstBlock.slice(0, teaserMaxLength);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 0 ? cut.slice(0, lastSpace) : cut).trimEnd()} …`;
}
