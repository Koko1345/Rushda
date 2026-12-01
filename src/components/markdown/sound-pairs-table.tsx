import { SyllableChip } from "@/components/audio/syllable-chip";
import { soundPairs } from "@/shared/content-blocks";
import { pronunciationKey } from "@/shared/harakat";
import type { AudioMap } from "@/shared/schemas/pronunciations";

// Ähnliche Laute paarweise zum Anhören (سَ sa – صَ ṣa …), damit man den
// Unterschied direkt vergleichen kann. Im Lektionstext eingefügt über den
// Block ```laute-vergleich```.

const cell = "border-b border-line px-2 py-2.5 text-start align-middle sm:px-4";
const head =
  "border-b border-line bg-surface-muted px-2 py-2.5 text-start font-medium text-ink sm:px-4";

export function SoundPairsTable({ audio = {} }: { audio?: AudioMap }) {
  return (
    <div className="card my-6 overflow-x-auto">
      <table className="w-full border-collapse text-[0.95em]">
        <thead>
          <tr>
            <th className={head}>Laut 1</th>
            <th className={head}>Laut 2</th>
            <th className={head}>Unterschied</th>
          </tr>
        </thead>
        <tbody>
          {soundPairs().map((pair) => (
            <tr key={`${pair.first.char}-${pair.second.char}`}>
              {[pair.first, pair.second].map((side) => (
                <td key={side.char} className={`${cell} w-0`}>
                  <SyllableChip
                    text={side.text}
                    transliteration={side.transliteration}
                    src={audio[pronunciationKey(side.text)]}
                  />
                </td>
              ))}
              <td className={cell}>
                <DifferenceText text={pair.difference} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Arabische Buchstaben im deutschen Satz mit lang/dir markieren. */
function DifferenceText({ text }: { text: string }) {
  return (
    <>
      {text.split(/([؀-ۿ]+)/).map((part, index) =>
        /[؀-ۿ]/.test(part) ? (
          <span
            key={index}
            lang="ar"
            dir="rtl"
            className="arabic text-[1.4em] leading-none"
          >
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
}
