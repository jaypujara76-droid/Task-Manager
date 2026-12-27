import {
  attachmentTaskIdSchema,
  attachmentIdSchema,
  initiateAttachmentInputSchema,
  initiateAttachmentResponseSchema,
  readyAttachmentSchema,
  attachmentListResponseSchema,
  attachmentDownloadResponseSchema,
  deleteAttachmentResponseSchema,
  type InitiateAttachmentInput,
  type AttachmentContentType,
} from "@task-manager/shared";

import { apiClient } from "./api-client";

function getAttachmentsPath(taskId: number): string {
  const validatedTaskId = attachmentTaskIdSchema.parse(taskId);

  return `/tasks/${validatedTaskId}/attachments`;
}

function getAttachmentPath(taskId: number, attachmentId: string): string {
  const validatedAttachmentId = attachmentIdSchema.parse(attachmentId);

  return `${getAttachmentsPath(taskId)}/${validatedAttachmentId}`;
}

export async function initiateAttachmentUpload(taskId: number, input: InitiateAttachmentInput) {
  const validatedInput = initiateAttachmentInputSchema.parse(input);

  return apiClient(`${getAttachmentsPath(taskId)}/initiate`, initiateAttachmentResponseSchema, {
    method: "POST",
    body: JSON.stringify(validatedInput),
    cache: "no-store",
  });
}
export async function uploadAttachmentFile(
  uploadUrl: string,
  file: File,
  contentType: AttachmentContentType,
): Promise<void> {
  const url = new URL(uploadUrl);

  const isLocalStorage =
    url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);

  if ((url.protocol !== "https:" && !isLocalStorage) || url.username || url.password) {
    throw new Error("Invalid attachment upload URL.");
  }

  if (file.type !== contentType) {
    throw new Error("File content type does not match.");
  }

  let response: Response;

  try {
    response = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Type": contentType,
      },
      body: file,
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
    });
  } catch {
    throw new Error("Unable to upload the file to object storage.");
  }

  if (!response.ok) {
    throw new Error(`File upload failed with status ${response.status}.`);
  }
}
export async function confirmAttachmentUpload(taskId: number, attachmentId: string) {
  return apiClient(`${getAttachmentPath(taskId, attachmentId)}/confirm`, readyAttachmentSchema, {
    method: "POST",
    cache: "no-store",
  });
}
export async function getAttachments(taskId: number) {
  return apiClient(getAttachmentsPath(taskId), attachmentListResponseSchema, {
    method: "GET",
    cache: "no-store",
  });
}
export async function getAttachmentDownloadUrl(taskId: number, attachmentId: string) {
  return apiClient(
    `${getAttachmentPath(taskId, attachmentId)}/download`,
    attachmentDownloadResponseSchema,
    {
      method: "GET",
      cache: "no-store",
    },
  );
}
export async function deleteAttachment(taskId: number, attachmentId: string) {
  return apiClient(getAttachmentPath(taskId, attachmentId), deleteAttachmentResponseSchema, {
    method: "DELETE",
  });
}
