import {
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  CopyObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";

import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { Readable } from "node:stream";
import { env } from "../config/env.js";
import { s3Client } from "../config/s3.js";

// Ensure object storage is configured before using it.
function getStorage() {
  if (!s3Client || !env.S3_BUCKET) {
    throw new Error("Object storage is not configured.");
  }

  return {
    client: s3Client,
    bucket: env.S3_BUCKET,
  };
}

// Generate a temporary URL for uploading a file.
export async function generateUploadUrl(key: string, contentType: string): Promise<string> {
  const { client, bucket } = getStorage();

  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    ContentType: contentType,
  });

  return getSignedUrl(client, command, {
    expiresIn: env.UPLOAD_URL_TTL_SECONDS,
    signableHeaders: new Set(["content-type"]),
  });
}

// Generate a temporary URL for downloading a file.
export async function generateDownloadUrl(key: string): Promise<string> {
  const { client, bucket } = getStorage();

  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: key,
    ResponseContentDisposition: "attachment",
    ResponseContentType: "application/octet-stream",
  });

  return getSignedUrl(client, command, {
    expiresIn: env.UPLOAD_URL_TTL_SECONDS,
  });
}

// Retrieve metadata without downloading the entire file.
export async function getObjectMetadata(key: string) {
  const { client, bucket } = getStorage();

  const response = await client.send(
    new HeadObjectCommand({
      Bucket: bucket,
      Key: key,
    }),
  );

  return {
    size: response.ContentLength,
    contentType: response.ContentType,
    etag: response.ETag,
  };
}

// Copy a temporary uploaded object to permanent storage.
export async function copyObject(sourceKey: string, destinationKey: string): Promise<void> {
  const { client, bucket } = getStorage();

  const encodedSource = sourceKey.split("/").map(encodeURIComponent).join("/");

  await client.send(
    new CopyObjectCommand({
      Bucket: bucket,
      CopySource: `${bucket}/${encodedSource}`,
      Key: destinationKey,
    }),
  );
}

// Read a small portion of a file for signature validation.
// Read a small portion of a file for signature validation.
export async function readObjectHeader(key: string): Promise<Uint8Array> {
  const { client, bucket } = getStorage();

  const response = await client.send(
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      Range: "bytes=0-15",
    }),
  );

  const body = response.Body;

  if (!body) {
    throw new Error("Unable to read stored file.");
  }

  // Never buffer an entire object if storage ignores Range.
  if (
    response.$metadata.httpStatusCode !== 206 ||
    response.ContentLength === undefined ||
    response.ContentLength > 16
  ) {
    if (body instanceof Readable) {
      body.destroy();
    }

    throw new Error("Invalid storage range response.");
  }

  return body.transformToByteArray();
}

// Delete an object from storage.
export async function deleteObject(key: string): Promise<void> {
  const { client, bucket } = getStorage();

  await client.send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: key,
    }),
  );
}
