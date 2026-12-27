import { randomUUID } from "node:crypto";

import prisma from "../lib/prisma.js";
import { env } from "../config/env.js";
import { isStorageConfigured } from "../config/s3.js";

import { AppError } from "../errors/AppError.js";
import { BadRequestError } from "../errors/BadRequestError.js";
import { NotFoundError } from "../errors/NotFoundError.js";

import {
  generateUploadUrl,
  generateDownloadUrl,
  getObjectMetadata,
  copyObject,
  readObjectHeader,
  deleteObject,
} from "./storage.service.js";

import { logger } from "../config/logger.js";

import {
  isAllowedFileType,
  isValidFileSize,
  isValidFilename,
  isMatchingFileType,
} from "./file-validation.service.js";

type CurrentUser = {
  userId: number;
  role: "admin" | "user";
};

type InitiateUploadInput = {
  filename: string;
  contentType: string;
  size: number;
};

function validateObjectMetadata(
  metadata: {
    size: number | undefined;
    contentType: string | undefined;
  },
  expectedSize: number,
  expectedContentType: string,
): void {
  if (metadata.size === undefined || !isValidFileSize(metadata.size)) {
    throw new BadRequestError("Uploaded file has an invalid size.");
  }

  if (metadata.size !== expectedSize) {
    throw new BadRequestError("Uploaded file size does not match the declared size.");
  }

  if (metadata.contentType !== expectedContentType) {
    throw new BadRequestError("Uploaded file type does not match the declared type.");
  }
}

// Ensure object storage is available.
function ensureStorageConfigured(): void {
  if (!isStorageConfigured()) {
    throw new AppError("Object storage is currently unavailable.", 503);
  }
}

// Attempt cleanup without hiding the original error.
async function cleanupObject(key: string): Promise<void> {
  try {
    await deleteObject(key);
  } catch {
    logger.warn({ operation: "attachment-cleanup" }, "Unable to clean up attachment object.");
  }
}
// Verify that the user owns the task or is an admin.
async function verifyTaskAccess(taskId: number, currentUser: CurrentUser) {
  if (!Number.isSafeInteger(taskId) || taskId <= 0) {
    throw new BadRequestError("Invalid task ID.");
  }

  const task = await prisma.task.findFirst({
    where: {
      id: taskId,
      ...(currentUser.role !== "admin" && {
        userId: currentUser.userId,
      }),
    },
    select: {
      id: true,
      userId: true,
    },
  });

  if (!task) {
    throw new NotFoundError("Task not found.");
  }

  return task;
}

// Initiate a new attachment upload.
export async function initiateAttachmentUpload(
  taskId: number,
  currentUser: CurrentUser,
  input: InitiateUploadInput,
) {
  await verifyTaskAccess(taskId, currentUser);

  ensureStorageConfigured();

  const { filename, contentType, size } = input;

  // Validate the declared MIME type.
  if (!isAllowedFileType(contentType)) {
    throw new BadRequestError("Unsupported file type.");
  }

  // Validate the declared file size.
  if (!isValidFileSize(size)) {
    throw new BadRequestError(
      `File size must be between 1 and ${env.UPLOAD_MAX_SIZE_BYTES} bytes.`,
    );
  }

  // Validate filename and extension.
  if (!isValidFilename(filename, contentType)) {
    throw new BadRequestError("Invalid filename or file extension.");
  }

  const attachmentId = randomUUID();

  const pendingKey = `pending/tasks/${taskId}/${attachmentId}`;

  const storageKey = `attachments/tasks/${taskId}/${attachmentId}`;

  const expiresAt = new Date(Date.now() + env.UPLOAD_URL_TTL_SECONDS * 1000);

  // Generate the URL before creating the database record.
  const uploadUrl = await generateUploadUrl(pendingKey, contentType);

  // Store attachment metadata in PostgreSQL.
  const attachment = await prisma.attachment.create({
    data: {
      id: attachmentId,
      taskId,
      uploadedById: currentUser.userId,
      filename,
      contentType,
      size,
      pendingKey,
      storageKey,
      status: "PENDING",
      expiresAt,
    },
    select: {
      id: true,
      taskId: true,
      filename: true,
      contentType: true,
      size: true,
      status: true,
      expiresAt: true,
      createdAt: true,
    },
  });

  return {
    attachment,
    uploadUrl,
  };
}
// Confirm and validate an uploaded attachment.
export async function confirmAttachmentUpload(
  taskId: number,
  attachmentId: string,
  currentUser: CurrentUser,
) {
  await verifyTaskAccess(taskId, currentUser);

  ensureStorageConfigured();

  const where = {
    id: attachmentId,
    taskId,
    ...(currentUser.role !== "admin" && {
      uploadedById: currentUser.userId,
    }),
  };

  // Retrieve the attachment belonging to this task.
  const attachment = await prisma.attachment.findFirst({
    where,
  });

  if (!attachment) {
    throw new NotFoundError("Attachment not found.");
  }

  // Only expose public attachment metadata.
  const publicSelect = {
    id: true,
    taskId: true,
    filename: true,
    contentType: true,
    size: true,
    status: true,
    createdAt: true,
    updatedAt: true,
  } as const;

  // Make repeated confirmation requests safe.
  if (attachment.status === "READY") {
    const confirmed = await prisma.attachment.findFirst({
      where: {
        ...where,
        status: "READY",
      },
      select: publicSelect,
    });

    if (!confirmed) {
      throw new NotFoundError("Attachment not found.");
    }

    return confirmed;
  }

  // Reject expired pending uploads.
  if (attachment.expiresAt.getTime() <= Date.now()) {
    throw new AppError("Attachment upload has expired.", 410);
  }

  // Check the temporary uploaded object.
  const pendingMetadata = await getObjectMetadata(attachment.pendingKey).catch((error: unknown) => {
    if (typeof error === "object" && error !== null && "$metadata" in error) {
      const metadata = error.$metadata;

      if (
        typeof metadata === "object" &&
        metadata !== null &&
        "httpStatusCode" in metadata &&
        metadata.httpStatusCode === 404
      ) {
        throw new BadRequestError("Uploaded file was not found. Upload the file first.");
      }
    }

    throw new AppError("Unable to verify uploaded file.", 503);
  });

  validateObjectMetadata(pendingMetadata, attachment.size, attachment.contentType);

  // Every confirmation attempt gets its own final key.
  const finalKey = `attachments/tasks/${taskId}/${attachmentId}/${randomUUID()}`;

  try {
    // Copy the temporary object to permanent storage.
    await copyObject(attachment.pendingKey, finalKey);

    // Validate the actual copied object.
    const finalMetadata = await getObjectMetadata(finalKey);

    validateObjectMetadata(finalMetadata, attachment.size, attachment.contentType);

    // Inspect the actual file signature.
    const header = await readObjectHeader(finalKey);

    if (!isMatchingFileType(header, attachment.contentType)) {
      throw new BadRequestError("Uploaded file content does not match its declared type.");
    }
  } catch (error) {
    // This key belongs only to this confirmation attempt.
    await cleanupObject(finalKey);

    if (error instanceof AppError) {
      throw error;
    }

    throw new AppError("Unable to validate uploaded attachment.", 503);
  }

  // Atomically confirm only a valid, unexpired PENDING record.
  const result = await prisma.attachment.updateMany({
    where: {
      ...where,
      status: "PENDING",
      expiresAt: {
        gt: new Date(),
      },
    },
    data: {
      status: "READY",
      storageKey: finalKey,
    },
  });

  if (result.count === 0) {
    // Another request may have confirmed this attachment.
    await cleanupObject(finalKey);

    const confirmed = await prisma.attachment.findFirst({
      where: {
        ...where,
        status: "READY",
      },
      select: publicSelect,
    });

    if (confirmed) {
      return confirmed;
    }

    throw new AppError("Attachment confirmation expired or conflicted.", 409);
  }

  // Remove the temporary uploaded object.
  await cleanupObject(attachment.pendingKey);

  const confirmed = await prisma.attachment.findFirst({
    where: {
      ...where,
      status: "READY",
    },
    select: publicSelect,
  });

  if (!confirmed) {
    throw new NotFoundError("Attachment not found.");
  }

  return confirmed;
}
// List all confirmed attachments belonging to a task.
export async function listAttachments(taskId: number, currentUser: CurrentUser) {
  await verifyTaskAccess(taskId, currentUser);

  const attachments = await prisma.attachment.findMany({
    where: {
      taskId,
      status: "READY",
    },
    select: {
      id: true,
      taskId: true,
      filename: true,
      contentType: true,
      size: true,
      status: true,
      uploadedById: true,
      createdAt: true,
      updatedAt: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  return attachments;
}
// Generate a secure download URL for a confirmed attachment.
export async function getAttachmentDownloadUrl(
  taskId: number,
  attachmentId: string,
  currentUser: CurrentUser,
) {
  await verifyTaskAccess(taskId, currentUser);

  ensureStorageConfigured();

  const attachment = await prisma.attachment.findFirst({
    where: {
      id: attachmentId,
      taskId,
      status: "READY",
    },
    select: {
      id: true,
      filename: true,
      storageKey: true,
    },
  });

  if (!attachment) {
    throw new NotFoundError("Attachment not found.");
  }

  const downloadUrl = await generateDownloadUrl(attachment.storageKey);

  return {
    attachmentId: attachment.id,
    filename: attachment.filename,
    downloadUrl,
    expiresIn: env.UPLOAD_URL_TTL_SECONDS,
  };
}
// Delete an attachment belonging to an authorized task.
export async function deleteAttachment(
  taskId: number,
  attachmentId: string,
  currentUser: CurrentUser,
) {
  await verifyTaskAccess(taskId, currentUser);

  ensureStorageConfigured();

  // Atomically delete and retrieve the current attachment.
  const attachment = await prisma.$transaction(async (tx) => {
    const existing = await tx.attachment.findFirst({
      where: {
        id: attachmentId,
        taskId,
      },
    });

    if (!existing) {
      throw new NotFoundError("Attachment not found.");
    }

    const result = await tx.attachment.deleteMany({
      where: {
        id: attachmentId,
        taskId,
        status: existing.status,
        storageKey: existing.storageKey,
      },
    });

    if (result.count === 0) {
      throw new AppError("Attachment changed. Please retry deletion.", 409);
    }

    return existing;
  });

  // Delete the permanent object if confirmed.
  if (attachment.status === "READY") {
    await cleanupObject(attachment.storageKey);
  }

  // Remove the temporary uploaded object.
  await cleanupObject(attachment.pendingKey);

  return {
    message: "Attachment deleted successfully.",
  };
}
// Clean up storage objects after their database records are deleted.
export async function cleanupTaskAttachments(
  attachments: {
    storageKey: string;
    pendingKey: string;
    status: "PENDING" | "READY";
  }[],
): Promise<void> {
  for (const attachment of attachments) {
    if (attachment.status === "READY") {
      await cleanupObject(attachment.storageKey);
    }

    await cleanupObject(attachment.pendingKey);
  }
}
