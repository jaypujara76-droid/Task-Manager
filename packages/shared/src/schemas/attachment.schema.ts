import { z } from "zod";

// Supported attachment MIME types.
export const ATTACHMENT_CONTENT_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

// Default maximum upload size: 5 MiB.
export const DEFAULT_ATTACHMENT_MAX_SIZE_BYTES = 5 * 1024 * 1024;

// Supported file content types.
export const attachmentContentTypeSchema = z.enum(ATTACHMENT_CONTENT_TYPES);

// Attachment upload status.
export const attachmentStatusSchema = z.enum(["PENDING", "READY"]);

// Task ID validation.
export const attachmentTaskIdSchema = z.number().int().positive().max(2147483647);

// Attachment ID validation.
export const attachmentIdSchema = z.uuid();

// Upload initiation request.
export const initiateAttachmentInputSchema = z.strictObject({
  filename: z.string().min(1).max(255),
  contentType: attachmentContentTypeSchema,
  size: z.number().int().positive(),
});

// Common attachment metadata.
export const attachmentMetadataSchema = z.object({
  id: attachmentIdSchema,
  taskId: attachmentTaskIdSchema,
  filename: z.string(),
  contentType: attachmentContentTypeSchema,
  size: z.number().int().positive(),
  createdAt: z.iso.datetime(),
});

// Pending attachment.
export const pendingAttachmentSchema = attachmentMetadataSchema.extend({
  status: z.literal("PENDING"),
  expiresAt: z.iso.datetime(),
});

// Confirmed attachment.
export const readyAttachmentSchema = attachmentMetadataSchema.extend({
  status: z.literal("READY"),
  updatedAt: z.iso.datetime(),
});

// Attachment returned by the listing endpoint.
export const listedAttachmentSchema = readyAttachmentSchema.extend({
  uploadedById: z.number().int().positive(),
});

// Upload initiation response.
export const initiateAttachmentResponseSchema = z.object({
  attachment: pendingAttachmentSchema,
  uploadUrl: z.url(),
});

// Attachment list response.
export const attachmentListResponseSchema = z.array(listedAttachmentSchema);

// Download URL response.
export const attachmentDownloadResponseSchema = z.object({
  attachmentId: attachmentIdSchema,
  filename: z.string(),
  downloadUrl: z.url(),
  expiresIn: z.number().int().positive(),
});

// Attachment deletion response.
export const deleteAttachmentResponseSchema = z.object({
  message: z.string(),
});

// Inferred TypeScript types.
export type AttachmentContentType = z.infer<typeof attachmentContentTypeSchema>;

export type AttachmentStatus = z.infer<typeof attachmentStatusSchema>;

export type InitiateAttachmentInput = z.infer<typeof initiateAttachmentInputSchema>;

export type PendingAttachment = z.infer<typeof pendingAttachmentSchema>;

export type ReadyAttachment = z.infer<typeof readyAttachmentSchema>;

export type ListedAttachment = z.infer<typeof listedAttachmentSchema>;

export type InitiateAttachmentResponse = z.infer<typeof initiateAttachmentResponseSchema>;

export type AttachmentDownloadResponse = z.infer<typeof attachmentDownloadResponseSchema>;

export type DeleteAttachmentResponse = z.infer<typeof deleteAttachmentResponseSchema>;
