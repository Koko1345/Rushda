import "server-only";
import { signedPronunciationUrls } from "@/server/services/pronunciation-urls";
import {
  arabicLetters,
  isHeavyLetter,
  letterForms,
} from "@/shared/arabic-letters";
import {
  alphabetPronunciationTexts,
  basicSyllables,
  basicSyllableTransliterations,
} from "@/shared/harakat";
import { letterDetails } from "@/shared/letter-details";
import { makharij } from "@/shared/makharij";
import type { Alphabet } from "@/shared/schemas/alphabet";

// Buchstaben-Übersicht. Für ALLE sichtbar, auch ohne Anmeldung (so freigegeben:
// ein "Vorgeschmack" auf den Bereich Arabisch lesen) – deshalb kein `actor`.

export async function getAlphabet(): Promise<Alphabet> {
  const letters = arabicLetters.map((letter) => {
    const transliterations = basicSyllableTransliterations(letter);
    return {
      ...letter,
      heavy: isHeavyLetter(letter),
      details: letterDetails[letter.id] ?? {
        articulation: letter.hint,
        confusions: [],
        notes: [],
      },
      makhraj: makharij[letter.id] ?? null,
      forms: letterForms(letter),
      syllables: basicSyllables(letter.char).map((text, index) => ({
        text,
        transliteration: transliterations[index]!,
      })),
    };
  });
  const audio = await signedPronunciationUrls(alphabetPronunciationTexts());
  return { letters, audio };
}
