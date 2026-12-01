import { splitArabic } from "@/shared/arabic";

// rehype-Plugin für react-markdown: setzt lang="ar" dir="rtl" an arabischen Text.
// - Besteht ein Block (Absatz, Überschrift, Listenpunkt, Tabellenzelle …) nur aus
//   Arabisch, bekommt der Block selbst die Attribute (→ rechtsbündig).
// - Sonst werden arabische Stellen im Text in <span lang="ar" dir="rtl"> gepackt.
// Code-Blöcke bleiben unverändert.
// Doku zu rehype-Plugins: https://github.com/rehypejs/rehype/blob/main/doc/plugins.md

// Minimale Typen für den HTML-Baum ("hast"), nur was wir brauchen.
type HastText = { type: "text"; value: string };
type HastElement = {
  type: "element";
  tagName: string;
  properties: Record<string, unknown>;
  children: HastNode[];
};
type HastNode = HastText | HastElement | { type: string };
type HastParent = { children: HastNode[] };

const blockTags = new Set([
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "li",
  "td",
  "th",
  "blockquote",
]);
const skipTags = new Set(["code", "pre"]);

export const arabicProperties = {
  lang: "ar",
  dir: "rtl",
  className: ["arabic"],
};

function isText(node: HastNode): node is HastText {
  return node.type === "text";
}

function isElement(node: HastNode): node is HastElement {
  return node.type === "element";
}

// Text eines Knotens – ohne Code, der bleibt ja unverändert.
function textContent(node: HastNode): string {
  if (isText(node)) {
    return node.value;
  }
  if (isElement(node) && !skipTags.has(node.tagName)) {
    return node.children.map(textContent).join("");
  }
  return "";
}

/** Nur Arabisch (plus Leerzeichen, Ziffern, Satzzeichen)? */
function isArabicOnly(text: string): boolean {
  const parts = splitArabic(text);
  return (
    parts.some((part) => part.arabic) &&
    parts.every((part) => part.arabic || !/\p{L}/u.test(part.text))
  );
}

function wrapArabicRuns(parent: HastParent) {
  parent.children = parent.children.flatMap((child): HastNode[] => {
    if (isText(child)) {
      return splitArabic(child.value).map((part) =>
        part.arabic
          ? {
              type: "element",
              tagName: "span",
              properties: { ...arabicProperties },
              children: [{ type: "text", value: part.text }],
            }
          : { type: "text", value: part.text },
      );
    }
    if (isElement(child) && !skipTags.has(child.tagName)) {
      transform(child);
    }
    return [child];
  });
}

function transform(node: HastParent) {
  for (const child of node.children) {
    if (!isElement(child) || skipTags.has(child.tagName)) {
      continue;
    }
    if (blockTags.has(child.tagName) && isArabicOnly(textContent(child))) {
      Object.assign(child.properties, arabicProperties);
      continue;
    }
    if (blockTags.has(child.tagName)) {
      wrapArabicRuns(child);
    } else {
      transform(child);
    }
  }
}

export function rehypeArabic() {
  return (tree: HastParent) => {
    transform(tree);
  };
}
