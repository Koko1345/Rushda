// Aussprache der Buchstaben-Übersicht per Sprachausgabe (ElevenLabs):
// 28 Buchstabennamen und je drei Silben (Fatha, Kasra, Ḍamma) = 112 Aufnahmen.
//
// Ablauf:
// 1. Erzeugen: je Buchstabe der Name (z. B. „بَاء“) und die Silbenreihe
//    „بَ ، بِ ، بُ“ – die Reihe spricht das Modell deutlich besser als einzelne
//    Silben. Die Reihe wird an den Pausen in drei Dateien geschnitten.
// 2. Prüfen: Die Spracherkennung von ElevenLabs („Scribe“) muss den Namen bzw.
//    „ba, bi, bu“ hören. Was nicht besteht, wird NICHT eingefügt – das nimmt
//    besser ein Lehrer auf (Liste am Ende).
// 3. Einfügen: in die Aussprache-Bibliothek. Platzhalter-Töne (pnpm dev:audio)
//    werden ersetzt, echte Aufnahmen bleiben unangetastet.
// Alles Erzeugte liegt im Ordner .tts-cache/ (wird bei einem neuen Lauf
// wiederverwendet – es wird nichts doppelt bezahlt).
//
// Aufruf im Projektordner (Docker muss laufen, ELEVENLABS_API_KEY in .env):
//   pnpm audio:tts                 erzeugen, prüfen, einfügen
//   pnpm audio:tts --nur-erzeugen  nur erzeugen und prüfen (nichts einfügen)
// Nur für die Entwicklung – in Produktion lädt der Admin Aufnahmen hoch.
// Doku: https://elevenlabs.io/docs/api-reference/text-to-speech/convert

import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { db } from "@/server/db";
import { pronunciations } from "@/server/db/schema";
import { deleteObject, objectKey, putObject } from "@/server/storage";
import { arabicLetters } from "@/shared/arabic-letters";
import { basicSyllables, pronunciationKey } from "@/shared/harakat";
import { placeholderMarker } from "@/shared/schemas/pronunciations";
import {
  nameHeard,
  pcmSeconds,
  pcmToWav,
  splitAtPauses,
  syllablesHeard,
  ttsSampleRate,
} from "./lib/tts-audio";

/** Stimme „Omar – Premium Arabic Voice“ (Hocharabisch), vom Nutzer gewählt. */
const voiceId = process.env.ELEVENLABS_VOICE_ID ?? "xvhpbk8otnNHtT3fjCpr";
const modelId = "eleven_v3";
const cacheDir = ".tts-cache/alphabet";
const maxAttempts = 3;

/** Buchstabennamen mit Harakat – so spricht das Modell sie richtig. */
const spokenNames: Record<string, string> = {
  alif: "أَلِف",
  ba: "بَاء",
  ta: "تَاء",
  tha: "ثَاء",
  jim: "جِيم",
  hha: "حَاء",
  kha: "خَاء",
  dal: "دَال",
  dhal: "ذَال",
  ra: "رَاء",
  zay: "زَاي",
  sin: "سِين",
  shin: "شِين",
  sad: "صَاد",
  dad: "ضَاد",
  tta: "طَاء",
  zza: "ظَاء",
  ain: "عَيْن",
  ghain: "غَيْن",
  fa: "فَاء",
  qaf: "قَاف",
  kaf: "كَاف",
  lam: "لَام",
  mim: "مِيم",
  nun: "نُون",
  ha: "هَاء",
  waw: "وَاو",
  ya: "يَاء",
};

function apiKey(): string {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) throw new Error("ELEVENLABS_API_KEY fehlt in der .env");
  return key;
}

async function speak(text: string, seed: number): Promise<Buffer> {
  const response = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=pcm_${ttsSampleRate}`,
    {
      method: "POST",
      headers: { "xi-api-key": apiKey(), "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        model_id: modelId,
        language_code: "ar",
        seed,
      }),
    },
  );
  if (!response.ok) {
    throw new Error(
      `Sprachausgabe ${response.status}: ${await response.text()}`,
    );
  }
  return Buffer.from(await response.arrayBuffer());
}

async function transcribe(wav: Buffer): Promise<string> {
  const form = new FormData();
  form.append("model_id", "scribe_v1");
  form.append("language_code", "ara");
  form.append(
    "file",
    new Blob([new Uint8Array(wav)], { type: "audio/wav" }),
    "a.wav",
  );
  const response = await fetch("https://api.elevenlabs.io/v1/speech-to-text", {
    method: "POST",
    headers: { "xi-api-key": apiKey() },
    body: form,
  });
  if (!response.ok) {
    throw new Error(
      `Spracherkennung ${response.status}: ${await response.text()}`,
    );
  }
  return ((await response.json()) as { text?: string }).text ?? "";
}

type Result = {
  text: string;
  file: string | null;
  ok: boolean;
  heard: string;
  /** Von einem Menschen angehört und freigegeben (`--freigeben=…`). */
  approved?: boolean;
};

/** Erzeugt (oder lädt aus dem Zwischenordner) Name + Silben eines Buchstabens. */
async function generateLetter(
  letter: (typeof arabicLetters)[number],
): Promise<Result[]> {
  const dir = join(cacheDir, letter.id);
  const manifest = join(dir, "ergebnis.json");
  if (existsSync(manifest)) {
    return JSON.parse(readFileSync(manifest, "utf8")) as Result[];
  }
  mkdirSync(dir, { recursive: true });
  const results: Result[] = [];

  // Name
  const spoken = spokenNames[letter.id]!;
  let nameResult: Result = {
    text: letter.char,
    file: null,
    ok: false,
    heard: "",
  };
  for (let attempt = 1; attempt <= maxAttempts && !nameResult.ok; attempt++) {
    const pcm = await speak(spoken, attempt);
    if (pcmSeconds(pcm) < 0.25) continue; // leer oder abgeschnitten
    const wav = pcmToWav(pcm);
    const heard = await transcribe(wav);
    const file = join(dir, "name.wav");
    writeFileSync(file, wav);
    nameResult = {
      text: letter.char,
      file,
      ok: nameHeard(spoken, heard),
      heard,
    };
  }
  results.push(nameResult);

  // Silben: „بَ ، بِ ، بُ“ → drei Dateien
  const syllables = basicSyllables(letter.char);
  const series = syllables.join(" ، ");
  let syllableResults: Result[] = syllables.map((text) => ({
    text,
    file: null,
    ok: false,
    heard: "",
  }));
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const pcm = await speak(series, attempt);
    const parts = splitAtPauses(pcm, 3);
    if (!parts) continue; // nicht genau drei Silben → neuer Versuch
    const heard = await transcribe(pcmToWav(pcm));
    const ok = syllablesHeard(letter.char, heard);
    syllableResults = parts.map((part, index) => {
      const file = join(dir, `silbe-${index + 1}.wav`);
      writeFileSync(file, pcmToWav(part));
      return { text: syllables[index]!, file, ok, heard };
    });
    writeFileSync(join(dir, "reihe.wav"), pcmToWav(pcm));
    if (ok) break;
  }
  results.push(...syllableResults);

  writeFileSync(manifest, JSON.stringify(results, null, 2));
  return results;
}

/** Fügt eine Aufnahme ein; ersetzt nur Platzhalter-Töne. */
/** Speicher-Präfix der Aufnahmen aus diesem Skript (statt Lehrer-Uploads). */
const ttsMarker = "tts-";

async function insertRecording(
  text: string,
  wav: Buffer,
  replaceTts: boolean,
): Promise<"neu" | "ersetzt" | "übersprungen"> {
  const key = pronunciationKey(text);
  const [existing] = await db
    .select({ id: pronunciations.id, storageKey: pronunciations.storageKey })
    .from(pronunciations)
    .where(eq(pronunciations.text, key));
  const replaceable =
    existing?.storageKey.includes(`/${placeholderMarker}`) ||
    (replaceTts && existing?.storageKey.includes(`/${ttsMarker}`));
  if (existing && !replaceable) {
    // Aufnahme eines Lehrers (oder schon eingefügt) – nicht anfassen.
    return "übersprungen";
  }
  const storageKey = objectKey("pronunciations", `${ttsMarker}${randomUUID()}`);
  await putObject(storageKey, new Uint8Array(wav), "audio/wav");
  const values = {
    storageKey,
    mimeType: "audio/wav",
    sizeBytes: wav.byteLength,
  };
  if (existing) {
    await db
      .update(pronunciations)
      .set(values)
      .where(eq(pronunciations.id, existing.id));
    await deleteObject(existing.storageKey).catch(() => {});
    return "ersetzt";
  }
  await db.insert(pronunciations).values({ text: key, ...values });
  return "neu";
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "Nur für die Entwicklung – in Produktion lädt der Admin hoch.",
    );
  }
  const onlyGenerate = process.argv.includes("--nur-erzeugen");
  // „--freigeben=ك,ز“: Ein Mensch hat die Aufnahme angehört und für gut
  // befunden, obwohl die Spracherkennung sie nicht bestätigt hat.
  const approve = new Set(
    (
      process.argv.find((arg) => arg.startsWith("--freigeben="))?.slice(12) ??
      ""
    )
      .split(",")
      .map((text) => pronunciationKey(text))
      .filter(Boolean),
  );
  const all: Result[] = [];
  for (const letter of arabicLetters) {
    const results = await generateLetter(letter);
    const newlyApproved = results.filter(
      (r) => approve.has(pronunciationKey(r.text)) && r.file && !r.approved,
    );
    if (newlyApproved.length > 0) {
      for (const result of newlyApproved) result.approved = true;
      writeFileSync(
        join(cacheDir, letter.id, "ergebnis.json"),
        JSON.stringify(results, null, 2),
      );
    }
    all.push(...results);
    const marks = results
      .map((r) => (r.ok ? "✓" : r.approved ? "☑" : "✗"))
      .join("");
    console.log(
      `${marks} ${letter.name.padEnd(8)} gehört: ${results
        .map((r) => r.heard)
        .filter((h, i, a) => a.indexOf(h) === i)
        .join(" | ")}`,
    );
  }

  const passed = all.filter((r) => (r.ok || r.approved) && r.file);
  const failed = all.filter((r) => !r.ok && !r.approved);
  const approvedCount = all.filter((r) => r.approved).length;
  console.log(
    `\n${passed.length} von ${all.length} Aufnahmen bestanden die Prüfung` +
      (approvedCount > 0
        ? ` (davon ${approvedCount} von Hand freigegeben).`
        : "."),
  );
  if (failed.length > 0) {
    console.log(
      `Besser von einem Lehrer aufnehmen: ${failed.map((r) => r.text).join(" ")}`,
    );
  }
  if (onlyGenerate) return;

  const counts = { neu: 0, ersetzt: 0, übersprungen: 0 };
  // „--ersetzen=ظَ,ظِ“: diese Texte auch dann neu einfügen, wenn schon eine
  // Aufnahme aus diesem Skript da ist (z. B. nach einem besseren Versuch).
  const replace = new Set(
    (process.argv.find((arg) => arg.startsWith("--ersetzen="))?.slice(11) ?? "")
      .split(",")
      .map((text) => pronunciationKey(text))
      .filter(Boolean),
  );
  for (const result of passed) {
    counts[
      await insertRecording(
        result.text,
        readFileSync(result.file!),
        replace.has(pronunciationKey(result.text)),
      )
    ]++;
  }
  console.log(
    `Eingefügt: ${counts.neu} neu, ${counts.ersetzt} ersetzt (Platzhalter oder ältere Sprachausgabe), ${counts.übersprungen} übersprungen (schon eine Aufnahme da – echte oder von einem früheren Lauf).`,
  );
}

main().then(
  () => process.exit(0),
  (error: unknown) => {
    console.error(
      `✗ ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exit(1);
  },
);
