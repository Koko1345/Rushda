import "server-only";
import {
  CopyObjectCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  NotFound,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { storageConfig } from "./config";
import { SignedUrlCache } from "./url-cache";

// Zugriff auf den S3-kompatiblen Speicher. Der Bucket ist PRIVAT: Browser bekommen
// nur kurzlebige, signierte URLs, die der Server nach der Rechteprüfung ausgibt.
// Doku: https://docs.aws.amazon.com/AWSJavaScriptSDK/v3/latest/client/s3/

function createClient(endpoint: string) {
  const config = storageConfig();
  return new S3Client({
    endpoint,
    region: config.S3_REGION,
    credentials: {
      accessKeyId: config.S3_ACCESS_KEY_ID,
      secretAccessKey: config.S3_SECRET_ACCESS_KEY,
    },
    // Adressen wie http://host/bucket/key statt http://bucket.host/key
    // (Garage lokal kennt keine Bucket-Subdomains).
    forcePathStyle: true,
    // Zusätzliche Prüfsummen nur, wenn der Speicher sie verlangt – nicht alle
    // S3-kompatiblen Speicher unterstützen die neuen x-amz-checksum-Header.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
}

let serverClient: S3Client | undefined;
let publicClient: S3Client | undefined;

/** Client für Zugriffe vom Server aus. */
function client() {
  serverClient ??= createClient(storageConfig().S3_ENDPOINT);
  return serverClient;
}

/** Client nur zum Signieren von URLs, die der Browser aufruft. */
function signingClient() {
  const config = storageConfig();
  publicClient ??= config.S3_PUBLIC_ENDPOINT
    ? createClient(config.S3_PUBLIC_ENDPOINT)
    : client();
  return publicClient;
}

const bucket = () => storageConfig().S3_BUCKET;

/**
 * Speicherschlüssel: zufällige ID unter "pending/" (unfertig), "materials/"
 * (Lektionsdateien), "pronunciations/" (Aussprache-Bibliothek) oder "posts/"
 * (Medien von Beiträgen im Lern-Feed).
 */
export function objectKey(
  area: "pending" | "materials" | "pronunciations" | "posts",
  id: string,
): string {
  return `${storageConfig().S3_KEY_PREFIX}${area}/${id}`;
}

/**
 * Signierte URL für einen Upload per PUT. Typ und Größe sind Teil der Signatur:
 * Schickt der Browser etwas anderes, lehnt der Speicher den Upload ab.
 */
export async function presignUpload(
  key: string,
  file: { contentType: string; size: number },
  expiresInSeconds: number,
): Promise<string> {
  return getSignedUrl(
    signingClient(),
    new PutObjectCommand({
      Bucket: bucket(),
      Key: key,
      ContentType: file.contentType,
      ContentLength: file.size,
    }),
    {
      expiresIn: expiresInSeconds,
      // Diese Header NICHT in die URL verschieben, sondern mitsignieren.
      unhoistableHeaders: new Set(["content-type", "content-length"]),
      // Der S3-Presigner schließt "content-type" sonst IMMER von der Signatur aus
      // – dann könnte der Browser einen beliebigen Typ schicken. Hier erzwingen.
      signableHeaders: new Set(["content-type", "content-length"]),
    },
  );
}

/**
 * Signierte URL zum Ansehen/Herunterladen. Der Speicher liefert die Datei dann mit
 * dem hier festgelegten Typ und Dateinamen aus (nicht mit dem, was gespeichert ist).
 */
const downloadUrls = new SignedUrlCache();

export async function presignDownload(
  key: string,
  options: {
    contentType: string;
    filename: string;
    disposition: "inline" | "attachment";
    expiresInSeconds: number;
  },
): Promise<string> {
  // Dateiname nach RFC 6266/5987 (Umlaute und Arabisch erlaubt).
  const encoded = encodeURIComponent(options.filename);
  const disposition = `${options.disposition}; filename*=UTF-8''${encoded}`;
  // Zwischengespeichert (siehe url-cache.ts) – gleiche Angaben, gleiche URL.
  const cacheKey = [key, options.contentType, disposition].join("\n");
  return downloadUrls.get(cacheKey, options.expiresInSeconds, () =>
    getSignedUrl(
      signingClient(),
      new GetObjectCommand({
        Bucket: bucket(),
        Key: key,
        ResponseContentType: options.contentType,
        ResponseContentDisposition: disposition,
      }),
      { expiresIn: options.expiresInSeconds },
    ),
  );
}

/** Größe und Typ eines Objekts – `null`, wenn es nicht existiert. */
export async function headObject(
  key: string,
): Promise<{ size: number; contentType?: string } | null> {
  try {
    const result = await client().send(
      new HeadObjectCommand({ Bucket: bucket(), Key: key }),
    );
    return { size: result.ContentLength ?? 0, contentType: result.ContentType };
  } catch (error) {
    if (
      error instanceof NotFound ||
      (error as { name?: string }).name === "NotFound"
    ) {
      return null;
    }
    throw error;
  }
}

/** Liest die ersten `length` Bytes eines Objekts (HTTP-Range-Anfrage). */
export async function readObjectStart(
  key: string,
  length: number,
): Promise<Uint8Array> {
  const result = await client().send(
    new GetObjectCommand({
      Bucket: bucket(),
      Key: key,
      Range: `bytes=0-${length - 1}`,
    }),
  );
  return result.Body ? result.Body.transformToByteArray() : new Uint8Array();
}

/** Legt ein Objekt direkt vom Server aus an (nur für Skripte: Test- und Platzhalterdaten). */
export async function putObject(
  key: string,
  body: Uint8Array,
  contentType: string,
) {
  await client().send(
    new PutObjectCommand({
      Bucket: bucket(),
      Key: key,
      Body: body,
      ContentType: contentType,
    }),
  );
}

/** Kopiert ein Objekt innerhalb des Buckets (serverseitig, ohne Download). */
export async function copyObject(fromKey: string, toKey: string) {
  await client().send(
    new CopyObjectCommand({
      Bucket: bucket(),
      Key: toKey,
      CopySource: `${bucket()}/${fromKey}`,
    }),
  );
}

/** Löscht ein Objekt. Fehlt es schon, ist das kein Fehler. */
export async function deleteObject(key: string) {
  await client().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
}

/** Löscht alle Objekte unter einem Präfix (nur für Tests, z. B. "e2e/"). */
export async function deleteAllWithPrefix(prefix: string): Promise<number> {
  if (!prefix.endsWith("/") || prefix.length < 2) {
    throw new Error(`Unsicheres Präfix: "${prefix}"`);
  }
  let deleted = 0;
  let token: string | undefined;
  do {
    const page = await client().send(
      new ListObjectsV2Command({
        Bucket: bucket(),
        Prefix: prefix,
        ContinuationToken: token,
      }),
    );
    const keys = (page.Contents ?? []).flatMap((o) => (o.Key ? [o.Key] : []));
    if (keys.length > 0) {
      await client().send(
        new DeleteObjectsCommand({
          Bucket: bucket(),
          Delete: { Objects: keys.map((Key) => ({ Key })) },
        }),
      );
      deleted += keys.length;
    }
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
  return deleted;
}
