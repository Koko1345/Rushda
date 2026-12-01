// Erzeugt eine kurze WAV-Datei mit einem Sinuston – als PLATZHALTER für
// Aussprache-Aufnahmen (Entwicklung) und als echte, abspielbare Testdatei (E2E).
// Ein Ton ist KEINE Aussprache: Echte Aufnahmen kommen von einem Lehrer.
//
// WAV = 44 Byte Kopf ("RIFF" … "WAVE" "fmt " … "data") + rohe Abtastwerte.
// Doku: http://soundfile.sapp.org/doc/WaveFormat/

const sampleRate = 22_050;

/** Mono, 16 Bit. `frequency` in Hz, `seconds` Länge. */
export function sineWav(frequency: number, seconds = 0.4): Uint8Array {
  const samples = Math.round(sampleRate * seconds);
  const dataBytes = samples * 2;
  const buffer = Buffer.alloc(44 + dataBytes);

  buffer.write("RIFF", 0, "ascii");
  buffer.writeUInt32LE(36 + dataBytes, 4);
  buffer.write("WAVE", 8, "ascii");
  buffer.write("fmt ", 12, "ascii");
  buffer.writeUInt32LE(16, 16); // Größe des fmt-Blocks
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(1, 22); // Mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28); // Bytes pro Sekunde
  buffer.writeUInt16LE(2, 32); // Bytes pro Abtastwert
  buffer.writeUInt16LE(16, 34); // Bits pro Abtastwert
  buffer.write("data", 36, "ascii");
  buffer.writeUInt32LE(dataBytes, 40);

  const fade = Math.round(sampleRate * 0.03);
  for (let i = 0; i < samples; i++) {
    // Kurzes Ein- und Ausblenden – sonst knackt es.
    const envelope = Math.min(1, i / fade, (samples - i) / fade);
    const value = Math.sin((2 * Math.PI * frequency * i) / sampleRate);
    buffer.writeInt16LE(
      Math.round(value * envelope * 0.3 * 32_767),
      44 + i * 2,
    );
  }
  return new Uint8Array(buffer);
}
