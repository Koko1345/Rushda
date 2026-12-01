import { SyllableChip } from "@/components/audio/syllable-chip";
import { harakatTableExamples } from "@/shared/content-blocks";
import { pronunciationKey } from "@/shared/harakat";
import type { AudioMap } from "@/shared/schemas/pronunciations";

// Tabelle der kurzen Vokale mit Beispielen (Bā, Wāw, Yā) zum Anhören.
// Im Lektionstext eingefügt über den Block ```harakat-tabelle```.

const rows = [
  {
    sign: "ـَ",
    name: "Fatḥa",
    position: "ein Strich darüber",
    sound: "a",
  },
  {
    sign: "ـِ",
    name: "Kasra",
    position: "ein Strich darunter",
    sound: "i",
  },
  {
    sign: "ـُ",
    name: "Ḍamma",
    position: "ein kleines Wāw darüber",
    sound: "u",
  },
];

const cell = "border-b border-line px-2 py-2.5 text-start align-middle sm:px-4";
// Auf dem Handy ohne „Lage“ – sonst ist die Tabelle breiter als der Bildschirm.
const wideOnly = "hidden sm:table-cell";
const head =
  "border-b border-line bg-surface-muted px-2 py-2.5 text-start font-medium text-ink sm:px-4";

export function HarakatTable({ audio = {} }: { audio?: AudioMap }) {
  const examples = harakatTableExamples();
  return (
    <div className="card my-6 overflow-x-auto">
      <table className="w-full border-collapse text-[0.95em]">
        <thead>
          <tr>
            <th className={head}>Zeichen</th>
            <th className={head}>Name</th>
            <th className={`${head} ${wideOnly}`}>Lage</th>
            <th className={head}>Laut</th>
            <th className={head}>Beispiele</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row.name}>
              <td className={cell}>
                <span lang="ar" dir="rtl" className="arabic">
                  {row.sign}
                </span>
              </td>
              <td className={cell}>
                <strong className="font-semibold text-ink">{row.name}</strong>
              </td>
              <td className={`${cell} ${wideOnly}`}>{row.position}</td>
              <td className={cell}>{row.sound}</td>
              <td className={cell}>
                <div className="flex flex-wrap gap-1.5 sm:flex-nowrap">
                  {examples[index]!.map((example) => (
                    <SyllableChip
                      key={example.text}
                      text={example.text}
                      transliteration={example.transliteration}
                      src={audio[pronunciationKey(example.text)]}
                    />
                  ))}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
