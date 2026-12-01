// Ein gemeinsamer Abspieler für alle Aussprache-Knöpfe der Seite: Startet ein
// neuer Ton, verstummt der vorige – sonst reden beim schnellen Tippen auf dem
// Handy mehrere Aufnahmen durcheinander.
// Wichtig für iPhones: Abspielen muss direkt aus einem Klick/Tippen heraus
// starten, sonst blockiert Safari den Ton (Autoplay-Regel).
// Doku: https://developer.mozilla.org/docs/Web/API/HTMLAudioElement

type Active = { audio: HTMLAudioElement; stop: () => void };
let active: Active | null = null;

/** Hält den gerade laufenden Ton an (falls einer läuft). */
export function stopAudio() {
  active?.stop();
}

/**
 * Spielt `src` ab. Das Versprechen erfüllt sich mit "ended" (zu Ende gespielt)
 * oder "stopped" (von einem anderen Ton abgelöst oder angehalten).
 */
export function playAudio(
  src: string,
  onPlaying?: () => void,
): Promise<"ended" | "stopped"> {
  stopAudio();
  return new Promise((resolve, reject) => {
    const audio = new Audio(src);
    const entry: Active = {
      audio,
      stop: () => {
        audio.pause();
        finish();
        resolve("stopped");
      },
    };
    const finish = () => {
      if (active === entry) {
        active = null;
      }
    };
    active = entry;
    audio.addEventListener("playing", () => onPlaying?.());
    audio.addEventListener("ended", () => {
      finish();
      resolve("ended");
    });
    audio.addEventListener("error", () => {
      finish();
      reject(new Error("Die Aufnahme konnte nicht geladen werden."));
    });
    audio.play().catch((error: unknown) => {
      finish();
      reject(error instanceof Error ? error : new Error(String(error)));
    });
  });
}
