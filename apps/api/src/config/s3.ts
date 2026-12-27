import { S3Client } from "@aws-sdk/client-s3";

import { env } from "./env.js";

export const s3Client =
  env.NODE_ENV !== "test" &&
  env.S3_ENDPOINT &&
  env.S3_ACCESS_KEY_ID &&
  env.S3_SECRET_ACCESS_KEY &&
  env.S3_BUCKET
    ? new S3Client({
        endpoint: env.S3_ENDPOINT,

        region: env.S3_REGION,

        credentials: {
          accessKeyId: env.S3_ACCESS_KEY_ID,
          secretAccessKey: env.S3_SECRET_ACCESS_KEY,
        },

        forcePathStyle: true,

        maxAttempts: 3,

        requestChecksumCalculation: "WHEN_REQUIRED",
        responseChecksumValidation: "WHEN_REQUIRED",
      })
    : null;

export function isStorageConfigured(): boolean {
  return s3Client !== null;
}
