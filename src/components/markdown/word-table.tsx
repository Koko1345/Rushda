import { SyllableChip } from "@/components/audio/syllable-chip";
import type { WordTableRow } from "@/shared/content-blocks";
import { pronunciationKey } from "@/shared/harakat";
import type { AudioMap } from "@/shared/schemas/pronunciations";

// Wörter zum Anhören, bevor es an die Übungen geht: je Zeile das Wort als
// antippbares Kärtchen (wie in der Harakat-Tabelle) und seine Bedeutung.
// Im Lektionstext eingefügt über den Block ```woerter``` mit Zeilen
// „Arabisch | Umschrift | Bedeutung“.

const cell = "border-b border-line px-2 py-2.5 text-start align-middle sm:px-4";
const head =
  "border-b border-line bg-surface-muted px-2 py-2.5 text-start font-medium text-ink sm:px-4";

export function WordTable({
  rows,
  audio = {},
}: {
  rows: WordTableRow[];
  audio?: AudioMap;
}) {
  if (rows.length === 0) return null;
  return (
    <div className="card my-6 overflow-x-auto">
      <table className="w-full border-collapse text-[0.95em]">
        <thead>
          <tr>
            <th className={head}>Wort</th>
            <th className={head}>Bedeutung</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.text}>
              <td className={`${cell} w-0`}>
                <SyllableChip
                  text={row.text}
                  transliteration={row.transliteration}
                  src={audio[pronunciationKey(row.text)]}
                />
              </td>
              <td className={cell}>{row.meaning}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
