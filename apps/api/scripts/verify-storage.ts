import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import { HeadBucketCommand, S3Client } from "@aws-sdk/client-s3";

// Load environment variables from the monorepo root.
config({
  path: fileURLToPath(new URL("../../../.env", import.meta.url)),
});

async function verifyStorage() {
  const { env } = await import("../src/config/env.js");
  const { s3Client } = await import("../src/config/s3.js");

  if (!s3Client || !env.S3_BUCKET) {
    throw new Error("Object storage is not configured.");
  }

  const invalidClient = new S3Client({
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION,
    forcePathStyle: true,
    maxAttempts: 1,
    credentials: {
      accessKeyId: "invalid-access-key",
      secretAccessKey: "invalid-secret-key",
    },
  });

  try {
    // Verify authenticated bucket access.
    await s3Client.send(
      new HeadBucketCommand({
        Bucket: env.S3_BUCKET,
      }),
    );

    console.log("PASS: Storage connection successful");
    console.log(`PASS: Bucket '${env.S3_BUCKET}' exists`);
    console.log("PASS: Authenticated bucket access successful");

    // Verify that invalid credentials are rejected.
    let accessDenied = false;

    try {
      await invalidClient.send(
        new HeadBucketCommand({
          Bucket: env.S3_BUCKET,
        }),
      );
    } catch (error) {
      const status = (
        error as {
          $metadata?: { httpStatusCode?: number };
        }
      ).$metadata?.httpStatusCode;

      if (status !== 401 && status !== 403) {
        throw error;
      }

      accessDenied = true;
    }

    if (!accessDenied) {
      throw new Error("Storage accepted invalid credentials.");
    }

    console.log("PASS: Invalid credentials rejected");
  } finally {
    invalidClient.destroy();
    s3Client.destroy();
  }
}

verifyStorage().catch((error: unknown) => {
  console.error(
    "Storage verification failed:",
    error instanceof Error ? error.name : "Unknown error",
  );

  process.exitCode = 1;
});
