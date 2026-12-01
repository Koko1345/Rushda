import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Markdown } from "@/components/markdown/markdown";
import { pronunciationKey } from "@/shared/harakat";

const render = (markdown: string) =>
  renderToStaticMarkup(<Markdown>{markdown}</Markdown>);

describe("Markdown", () => {
  it("markiert ein arabisches Wort mitten im deutschen Satz", () => {
    const html = render("Das Wort كِتَاب heißt Buch.");
    expect(html).toContain(
      '<span lang="ar" dir="rtl" class="arabic">كِتَاب</span>',
    );
    expect(html).toContain("Das Wort ");
  });

  it("setzt bei rein arabischem Absatz die Attribute am Absatz selbst", () => {
    const html = render("بِسْمِ اللَّهِ");
    expect(html).toMatch(/<p[^>]*lang="ar"[^>]*dir="rtl"/);
    expect(html).not.toContain("<span");
  });

  it("```buchstaben-formen``` zeigt alle 28 Buchstaben in drei Stellungen", () => {
    const html = render("Vorher\n\n```buchstaben-formen\n```\n\nNachher");
    expect(html).toContain('aria-label="Buchstaben in ihren Stellungen"');
    expect(html.match(/<li /g)).toHaveLength(28);
    expect(html).toContain("ـبـ");
    expect(html).not.toContain("<pre");
  });

  it("```harakat-tabelle``` zeigt neun Beispiele zum Anhören", () => {
    const html = renderToStaticMarkup(
      <Markdown
        audio={{ [pronunciationKey("وَ")]: "https://example.test/wa.mp3" }}
      >
        {"```harakat-tabelle\n```"}
      </Markdown>,
    );
    expect(html.match(/anhören/g)).toHaveLength(9);
    // Nur „wa“ hat hier eine Aufnahme, die anderen sind deaktiviert.
    expect(html.match(/noch keine Aufnahme/g)).toHaveLength(8);
    expect(html).toContain("Fatḥa");
    expect(html).not.toContain("<pre");
  });

  it("```laute-vergleich``` zeigt acht Paare zum Anhören", () => {
    const html = renderToStaticMarkup(
      <Markdown
        audio={{ [pronunciationKey("صَ")]: "https://example.test/sa.mp3" }}
      >
        {"```laute-vergleich\n```"}
      </Markdown>,
    );
    // 8 Paare = 16 Kärtchen; nur „ṣa“ hat hier eine Aufnahme.
    expect(html.match(/anhören/g)).toHaveLength(16);
    expect(html.match(/noch keine Aufnahme/g)).toHaveLength(15);
    expect(html).toContain("ṣa anhören");
    expect(html).not.toContain("<pre");
  });

  it("```woerter``` zeigt die Wörter mit Bedeutung zum Anhören", () => {
    const html = renderToStaticMarkup(
      <Markdown
        audio={{ [pronunciationKey("مِنْ")]: "https://example.test/min.mp3" }}
      >
        {"```woerter\nمِنْ | min | von\nقُلْ | qul | sag!\n```"}
      </Markdown>,
    );
    expect(html.match(/anhören/g)).toHaveLength(2);
    expect(html.match(/noch keine Aufnahme/g)).toHaveLength(1);
    expect(html).toContain("sag!");
    expect(html).toMatch(/lang="ar"[^>]*>مِنْ</);
    expect(html).not.toContain("<pre");
  });

  it("andere Code-Blöcke bleiben Code", () => {
    const html = render("```js\nlet a = 1;\n```");
    expect(html).toContain("<pre><code");
  });

  it("markiert arabische Überschriften und Tabellenzellen", () => {
    const html = render(
      "# العقيدة\n\n| Buchstabe | Name |\n|---|---|\n| ب | Bā |",
    );
    expect(html).toMatch(/<h2[^>]*lang="ar"/);
    expect(html).toMatch(/<td[^>]*lang="ar"[^>]*>ب<\/td>/);
  });

  it("behält die eigene Gestaltung neben der Klasse 'arabic' und gibt kein node-Attribut aus", () => {
    const html = render("بِسْمِ اللَّهِ");
    expect(html).toContain('class="my-4 leading-8 arabic"');
    expect(html).not.toContain("node=");
  });

  it("lässt Code unverändert", () => {
    expect(render("`كتاب`")).not.toContain('lang="ar"');
  });

  it("führt HTML im Markdown nicht aus (Schutz vor Skripten)", () => {
    const html = render(
      '<script>alert("x")</script>\n\n<img src=x onerror=alert(1)>',
    );
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<img");
  });

  it("entfernt gefährliche javascript:-Links", () => {
    const html = render("[klick](javascript:alert(1))");
    expect(html).not.toContain("javascript:");
  });
});
