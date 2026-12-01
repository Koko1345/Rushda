// Erzeugt ein kleines, gültiges PDF mit mehreren Seiten (je eine Textzeile) –
// als Testdatei für den PDF-Betrachter. Ein PDF besteht aus nummerierten
// "Objekten" und am Ende einer Tabelle ("xref") mit der Byte-Position jedes
// Objekts; die Positionen müssen genau stimmen, deshalb wird mitgezählt.
// Doku (Aufbau): https://opensource.adobe.com/dc-acrobat-sdk-docs/standards/pdfstandards/pdf/PDF32000_2008.pdf

export function simplePdf(pages: string[]): Uint8Array {
  const objects: string[] = [];
  const add = (body: string) => {
    objects.push(body);
    return objects.length; // Objektnummer
  };

  const catalog = add(""); // 1 – wird unten gefüllt
  const pagesObject = add(""); // 2
  const font = add(
    // WinAnsiEncoding: damit Umlaute (ä, ö, ü, ß) richtig erscheinen.
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
  );
  const pageIds: number[] = [];
  for (const [index, text] of pages.entries()) {
    const safe = text.replace(/[\\()]/g, (c) => `\\${c}`);
    const stream = `BT /F1 28 Tf 72 720 Td (${safe}) Tj ET\nBT /F1 12 Tf 72 690 Td (Seite ${index + 1}) Tj ET`;
    const content = add(
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    );
    pageIds.push(
      add(
        `<< /Type /Page /Parent ${pagesObject} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${font} 0 R >> >> /Contents ${content} 0 R >>`,
      ),
    );
  }
  objects[catalog - 1] = `<< /Type /Catalog /Pages ${pagesObject} 0 R >>`;
  objects[pagesObject - 1] =
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (const [index, body] of objects.entries()) {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  }
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new Uint8Array(Buffer.from(pdf, "latin1"));
}
