import "server-only";
import {
  GetBucketCorsCommand,
  GetBucketLifecycleConfigurationCommand,
  PutBucketCorsCommand,
  PutBucketLifecycleConfigurationCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { storageConfig } from "./config";

// Einmalige Einrichtung des Buckets (pnpm storage:setup):
// 1. CORS: erlaubt dem Browser, von unserer Website aus direkt in den Bucket
//    hochzuladen (PUT) und Dateien abzurufen (GET). Doku:
//    https://developer.mozilla.org/de/docs/Web/HTTP/CORS
// 2. Ablaufregel: Unfertige Uploads unter ".../pending/" werden nach 1 Tag
//    automatisch gelöscht (falls jemand den Upload abbricht).

// Alle Präfixe, unter denen "pending"-Objekte liegen können (normal + E2E-Tests).
const pendingPrefixes = ["pending/", "e2e/pending/"];

function adminClient() {
  const config = storageConfig();
  return new S3Client({
    endpoint: config.S3_ENDPOINT,
    region: config.S3_REGION,
    credentials: {
      accessKeyId: config.S3_ACCESS_KEY_ID,
      secretAccessKey: config.S3_SECRET_ACCESS_KEY,
    },
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
}

export async function configureBucket() {
  const config = storageConfig();
  if (config.S3_CORS_ORIGINS.length === 0) {
    throw new Error(
      "S3_CORS_ORIGINS ist leer – trage die Adresse(n) der Website ein (siehe .env.example).",
    );
  }
  const client = adminClient();
  const Bucket = config.S3_BUCKET;

  await client.send(
    new PutBucketCorsCommand({
      Bucket,
      CORSConfiguration: {
        CORSRules: [
          {
            AllowedOrigins: config.S3_CORS_ORIGINS,
            AllowedMethods: ["PUT", "GET", "HEAD"],
            // "range": Der PDF-Betrachter (pdf.js) lädt große PDFs stückweise.
            AllowedHeaders: ["content-type", "range"],
            ExposeHeaders: [
              "ETag",
              "Content-Length",
              "Content-Range",
              "Accept-Ranges",
            ],
            MaxAgeSeconds: 3600,
          },
        ],
      },
    }),
  );

  await client.send(
    new PutBucketLifecycleConfigurationCommand({
      Bucket,
      LifecycleConfiguration: {
        Rules: pendingPrefixes.map((prefix, index) => ({
          ID: `abgebrochene-uploads-${index + 1}`,
          Status: "Enabled",
          Filter: { Prefix: prefix },
          Expiration: { Days: 1 },
          AbortIncompleteMultipartUpload: { DaysAfterInitiation: 1 },
        })),
      },
    }),
  );

  // Zur Kontrolle zurücklesen, was der Speicher jetzt eingestellt hat.
  const cors = await client.send(new GetBucketCorsCommand({ Bucket }));
  const lifecycle = await client.send(
    new GetBucketLifecycleConfigurationCommand({ Bucket }),
  );
  return {
    corsOrigins: cors.CORSRules?.flatMap((rule) => rule.AllowedOrigins ?? []),
    lifecycleRules: lifecycle.Rules?.map(
      (rule) =>
        `${rule.Filter?.Prefix ?? "?"} → nach ${rule.Expiration?.Days} Tag(en) löschen`,
    ),
  };
}
