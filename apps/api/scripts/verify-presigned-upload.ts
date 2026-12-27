import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

import {
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";

import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

config({
  path: fileURLToPath(new URL("../../../.env", import.meta.url)),
});

async function verifyPresignedUpload() {
  const { env } = await import("../src/config/env.js");
  const { s3Client } = await import("../src/config/s3.js");

  if (!s3Client || !env.S3_BUCKET || !env.S3_ENDPOINT) {
    throw new Error("Object storage is not configured.");
  }

  const bucket = env.S3_BUCKET;
  const key = `verification/${randomUUID()}.txt`;

  const content = "Hello from Task Manager!";
  const contentType = "text/plain";

  try {
    // 1. Generate a presigned upload URL.
    const uploadUrl = await getSignedUrl(
      s3Client,
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        ContentType: contentType,
      }),
      {
        expiresIn: env.UPLOAD_URL_TTL_SECONDS,
      },
    );

    console.log("PASS: Presigned upload URL generated");

    // 2. Upload directly to object storage.
    const uploadResponse = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Type": contentType,
      },
      body: content,
    });

    if (!uploadResponse.ok) {
      throw new Error(`Upload failed: ${uploadResponse.status}`);
    }

    console.log("PASS: File uploaded successfully");

    // 3. Verify uploaded object metadata.
    const metadata = await s3Client.send(
      new HeadObjectCommand({
        Bucket: bucket,
        Key: key,
      }),
    );

    if (
      metadata.ContentLength !== Buffer.byteLength(content) ||
      metadata.ContentType !== contentType
    ) {
      throw new Error("Uploaded file metadata does not match.");
    }

    console.log("PASS: File metadata verified");
    console.log("File size:", metadata.ContentLength, "bytes");
    console.log("Content type:", metadata.ContentType);

    // 4. Verify anonymous access is denied.
    const anonymousUrl = `${env.S3_ENDPOINT.replace(/\/$/, "")}/${bucket}/${key}`;

    const anonymousResponse = await fetch(anonymousUrl);

    if (![401, 403].includes(anonymousResponse.status)) {
      throw new Error(`Unexpected anonymous response: ${anonymousResponse.status}`);
    }

    console.log("PASS: Anonymous access rejected");

    // 5. Generate a presigned download URL.
    const downloadUrl = await getSignedUrl(
      s3Client,
      new GetObjectCommand({
        Bucket: bucket,
        Key: key,
      }),
      {
        expiresIn: env.UPLOAD_URL_TTL_SECONDS,
      },
    );

    console.log("PASS: Presigned download URL generated");

    // 6. Download the file.
    const downloadResponse = await fetch(downloadUrl);

    if (!downloadResponse.ok) {
      throw new Error(`Download failed: ${downloadResponse.status}`);
    }

    const downloadedContent = await downloadResponse.text();

    if (downloadedContent !== content) {
      throw new Error("Downloaded content does not match.");
    }

    console.log("PASS: File downloaded successfully");
    console.log("PASS: Downloaded content verified");
  } finally {
    try {
      // Remove the temporary verification object.
      await s3Client.send(
        new DeleteObjectCommand({
          Bucket: bucket,
          Key: key,
        }),
      );

      console.log("PASS: Temporary file deleted");
    } finally {
      s3Client.destroy();
    }
  }
}

verifyPresignedUpload().catch((error: unknown) => {
  console.error("Verification failed:", error instanceof Error ? error.name : "Unknown error");

  process.exitCode = 1;
});
