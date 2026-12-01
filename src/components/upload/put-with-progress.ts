/**
 * Lädt eine Datei per PUT direkt in den Speicher (presigned URL) – mit
 * Fortschrittsanzeige. fetch() meldet beim Hochladen keinen Fortschritt,
 * XMLHttpRequest schon.
 * Doku: https://developer.mozilla.org/docs/Web/API/XMLHttpRequest/upload
 */
export function putWithProgress(
  url: string,
  file: File,
  contentType: string,
  onProgress: (percent: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error(`Speicher antwortet mit ${xhr.status}`));
    xhr.onerror = () =>
      reject(new Error("Verbindung zum Speicher fehlgeschlagen"));
    xhr.send(file);
  });
}
