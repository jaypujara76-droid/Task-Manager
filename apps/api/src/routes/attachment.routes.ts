import { Router } from "express";
import { z } from "zod";

import { authenticate } from "../middlewares/authenticate.middleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { BadRequestError } from "../errors/BadRequestError.js";

import {
  initiateAttachmentUpload,
  confirmAttachmentUpload,
  listAttachments,
  getAttachmentDownloadUrl,
  deleteAttachment,
} from "../services/attachment.service.js";

const router = Router();

// Validate task ID.
const taskIdSchema = z.coerce.number().int().positive().max(2147483647);

// Validate attachment ID.
const attachmentIdSchema = z.uuid();

// Validate upload initiation request body.
const initiateUploadSchema = z.strictObject({
  filename: z.string().min(1).max(255),
  contentType: z.string().min(1).max(100),
  size: z.number().int().positive(),
});
function parseTaskId(value: unknown): number {
  const result = taskIdSchema.safeParse(value);

  if (!result.success) {
    throw new BadRequestError("Invalid task ID.");
  }

  return result.data;
}

function parseAttachmentId(value: unknown): string {
  const result = attachmentIdSchema.safeParse(value);

  if (!result.success) {
    throw new BadRequestError("Invalid attachment ID.");
  }

  return result.data;
}
// POST /:taskId/attachments/initiate
router.post(
  "/:taskId/attachments/initiate",
  authenticate,
  asyncHandler(async (req, res) => {
    const taskId = parseTaskId(req.params.taskId);
    const currentUser = req.user!;

    const result = initiateUploadSchema.safeParse(req.body);

    if (!result.success) {
      throw new BadRequestError("Invalid attachment upload details.", result.error.issues);
    }

    const response = await initiateAttachmentUpload(taskId, currentUser, result.data);

    res.setHeader("Cache-Control", "no-store");

    res.status(201).json(response);
  }),
);
// POST /:taskId/attachments/:attachmentId/confirm
router.post(
  "/:taskId/attachments/:attachmentId/confirm",
  authenticate,
  asyncHandler(async (req, res) => {
    const taskId = parseTaskId(req.params.taskId);

    const attachmentId = parseAttachmentId(req.params.attachmentId);

    const currentUser = req.user!;

    const attachment = await confirmAttachmentUpload(taskId, attachmentId, currentUser);

    res.status(200).json(attachment);
  }),
);
// GET /:taskId/attachments
router.get(
  "/:taskId/attachments",
  authenticate,
  asyncHandler(async (req, res) => {
    const taskId = parseTaskId(req.params.taskId);
    const currentUser = req.user!;

    const attachments = await listAttachments(taskId, currentUser);

    res.setHeader("Cache-Control", "no-store");

    res.status(200).json(attachments);
  }),
);
// GET /:taskId/attachments/:attachmentId/download
router.get(
  "/:taskId/attachments/:attachmentId/download",
  authenticate,
  asyncHandler(async (req, res) => {
    const taskId = parseTaskId(req.params.taskId);

    const attachmentId = parseAttachmentId(req.params.attachmentId);

    const currentUser = req.user!;

    const response = await getAttachmentDownloadUrl(taskId, attachmentId, currentUser);

    res.setHeader("Cache-Control", "no-store");

    res.status(200).json(response);
  }),
);
// DELETE /:taskId/attachments/:attachmentId
router.delete(
  "/:taskId/attachments/:attachmentId",
  authenticate,
  asyncHandler(async (req, res) => {
    const taskId = parseTaskId(req.params.taskId);

    const attachmentId = parseAttachmentId(req.params.attachmentId);

    const currentUser = req.user!;

    const response = await deleteAttachment(taskId, attachmentId, currentUser);

    res.status(200).json(response);
  }),
);

export default router;
