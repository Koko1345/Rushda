/**
 * Kurzer Auszug aus Markdown für Vorschauen (z. B. im Feed): Formatierung wird
 * entfernt, Absätze werden zu Leerzeichen, abgeschnitten wird an einer
 * Wortgrenze mit „…“.
 */
export function markdownExcerpt(markdown: string, maxLength = 280): string {
  const plain = markdown
    .replace(/```[\s\S]*?```/g, " ") // Code-Blöcke
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ") // Bilder
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // Links → Linktext
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, "") // Überschrift, Zitat, Liste
    .replace(/^\s*\|?[-:| ]+\|?\s*$/gm, " ") // Tabellen-Trennzeilen
    .replace(/[*_`~|]/g, "") // Hervorhebungen, Tabellenstriche
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length <= maxLength) {
    return plain;
  }
  const cut = plain.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > maxLength * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()} …`;
}
