import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  taskFindFirst: vi.fn(),
  attachmentCreate: vi.fn(),
  attachmentFindFirst: vi.fn(),
  attachmentFindMany: vi.fn(),
  attachmentUpdateMany: vi.fn(),
  attachmentDeleteMany: vi.fn(),
  transaction: vi.fn(),

  isStorageConfigured: vi.fn(),
  generateUploadUrl: vi.fn(),
  generateDownloadUrl: vi.fn(),
  getObjectMetadata: vi.fn(),
  copyObject: vi.fn(),
  readObjectHeader: vi.fn(),
  deleteObject: vi.fn(),

  warn: vi.fn(),
}));

vi.mock("../lib/prisma.js", () => ({
  default: {
    task: {
      findFirst: mocks.taskFindFirst,
    },
    attachment: {
      create: mocks.attachmentCreate,
      findFirst: mocks.attachmentFindFirst,
      findMany: mocks.attachmentFindMany,
      updateMany: mocks.attachmentUpdateMany,
      deleteMany: mocks.attachmentDeleteMany,
    },
    $transaction: mocks.transaction,
  },
}));

vi.mock("../config/env.js", () => ({
  env: {
    UPLOAD_MAX_SIZE_BYTES: 5242880,
    UPLOAD_URL_TTL_SECONDS: 300,
  },
}));

vi.mock("../config/s3.js", () => ({
  isStorageConfigured: mocks.isStorageConfigured,
}));

vi.mock("../services/storage.service.js", () => ({
  generateUploadUrl: mocks.generateUploadUrl,
  generateDownloadUrl: mocks.generateDownloadUrl,
  getObjectMetadata: mocks.getObjectMetadata,
  copyObject: mocks.copyObject,
  readObjectHeader: mocks.readObjectHeader,
  deleteObject: mocks.deleteObject,
}));

vi.mock("../config/logger.js", () => ({
  logger: {
    warn: mocks.warn,
  },
}));

import {
  initiateAttachmentUpload,
  confirmAttachmentUpload,
  listAttachments,
  getAttachmentDownloadUrl,
  deleteAttachment,
  cleanupTaskAttachments,
} from "../services/attachment.service.js";

const owner = {
  userId: 3,
  role: "user" as const,
};

const otherUser = {
  userId: 5,
  role: "user" as const,
};

const admin = {
  userId: 4,
  role: "admin" as const,
};

const taskId = 18;

const validInput = {
  filename: "test-image.png",
  contentType: "image/png",
  size: 169,
};

const attachmentId = "65276fd3-38de-4200-9074-bef9818aea82";

const pendingKey = `pending/tasks/${taskId}/${attachmentId}`;

const storageKey = `attachments/tasks/${taskId}/${attachmentId}`;

const validMetadata = {
  size: validInput.size,
  contentType: validInput.contentType,
};

const validPngHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function createPendingAttachment() {
  return {
    id: attachmentId,
    taskId,
    uploadedById: owner.userId,
    ...validInput,
    pendingKey,
    storageKey,
    status: "PENDING" as const,
    expiresAt: new Date(Date.now() + 300_000),
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

function createReadyAttachment() {
  return {
    id: attachmentId,
    taskId,
    ...validInput,
    status: "READY" as const,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

describe("Attachment Service", () => {
  beforeEach(() => {
    vi.resetAllMocks();

    mocks.taskFindFirst.mockResolvedValue({
      id: taskId,
      userId: owner.userId,
    });

    mocks.isStorageConfigured.mockReturnValue(true);

    mocks.generateUploadUrl.mockResolvedValue("https://storage.example.com/signed-upload");

    mocks.generateDownloadUrl.mockResolvedValue("https://storage.example.com/signed-download");

    mocks.attachmentCreate.mockImplementation(async ({ data }) => ({
      id: data.id,
      taskId: data.taskId,
      filename: data.filename,
      contentType: data.contentType,
      size: data.size,
      status: data.status,
      expiresAt: data.expiresAt,
      createdAt: new Date(),
    }));

    mocks.deleteObject.mockResolvedValue(undefined);
  });

  describe("initiateAttachmentUpload", () => {
    it("creates a pending attachment for the task owner", async () => {
      const result = await initiateAttachmentUpload(taskId, owner, validInput);

      expect(result.attachment).toMatchObject({
        taskId,
        filename: validInput.filename,
        contentType: validInput.contentType,
        size: validInput.size,
        status: "PENDING",
      });

      expect(result.uploadUrl).toBe("https://storage.example.com/signed-upload");

      expect(mocks.attachmentCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            taskId,
            uploadedById: owner.userId,
            status: "PENDING",
            pendingKey: expect.stringContaining(`pending/tasks/${taskId}/`),
          }),
        }),
      );
    });

    it("checks task ownership for regular users", async () => {
      await initiateAttachmentUpload(taskId, owner, validInput);

      expect(mocks.taskFindFirst).toHaveBeenCalledWith({
        where: {
          id: taskId,
          userId: owner.userId,
        },
        select: {
          id: true,
          userId: true,
        },
      });
    });

    it("allows administrators to upload to another user's task", async () => {
      await initiateAttachmentUpload(taskId, admin, validInput);

      expect(mocks.taskFindFirst).toHaveBeenCalledWith({
        where: {
          id: taskId,
        },
        select: {
          id: true,
          userId: true,
        },
      });

      expect(mocks.attachmentCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            uploadedById: admin.userId,
          }),
        }),
      );
    });

    it("rejects unauthorized task access", async () => {
      mocks.taskFindFirst.mockResolvedValue(null);

      await expect(initiateAttachmentUpload(taskId, otherUser, validInput)).rejects.toMatchObject({
        statusCode: 404,
      });

      expect(mocks.generateUploadUrl).not.toHaveBeenCalled();
      expect(mocks.attachmentCreate).not.toHaveBeenCalled();
    });

    it("rejects an invalid task ID", async () => {
      await expect(initiateAttachmentUpload(0, owner, validInput)).rejects.toMatchObject({
        statusCode: 400,
      });

      expect(mocks.taskFindFirst).not.toHaveBeenCalled();
    });

    it("rejects uploads when storage is unavailable", async () => {
      mocks.isStorageConfigured.mockReturnValue(false);

      await expect(initiateAttachmentUpload(taskId, owner, validInput)).rejects.toMatchObject({
        statusCode: 503,
      });

      expect(mocks.attachmentCreate).not.toHaveBeenCalled();
    });

    it("rejects unsupported file types", async () => {
      await expect(
        initiateAttachmentUpload(taskId, owner, {
          filename: "program.exe",
          contentType: "application/octet-stream",
          size: 169,
        }),
      ).rejects.toMatchObject({
        statusCode: 400,
      });

      expect(mocks.generateUploadUrl).not.toHaveBeenCalled();
    });

    it("rejects files larger than the configured limit", async () => {
      await expect(
        initiateAttachmentUpload(taskId, owner, {
          ...validInput,
          size: 5242881,
        }),
      ).rejects.toMatchObject({
        statusCode: 400,
      });

      expect(mocks.attachmentCreate).not.toHaveBeenCalled();
    });

    it("rejects empty files", async () => {
      await expect(
        initiateAttachmentUpload(taskId, owner, {
          ...validInput,
          size: 0,
        }),
      ).rejects.toMatchObject({
        statusCode: 400,
      });
    });

    it("rejects unsafe filenames", async () => {
      await expect(
        initiateAttachmentUpload(taskId, owner, {
          ...validInput,
          filename: "../../image.png",
        }),
      ).rejects.toMatchObject({
        statusCode: 400,
      });
    });

    it("rejects mismatched file extensions", async () => {
      await expect(
        initiateAttachmentUpload(taskId, owner, {
          ...validInput,
          filename: "image.pdf",
        }),
      ).rejects.toMatchObject({
        statusCode: 400,
      });
    });

    it("does not create metadata if URL generation fails", async () => {
      mocks.generateUploadUrl.mockRejectedValue(new Error("Storage unavailable"));

      await expect(initiateAttachmentUpload(taskId, owner, validInput)).rejects.toThrow(
        "Storage unavailable",
      );

      expect(mocks.attachmentCreate).not.toHaveBeenCalled();
    });
  });

  describe("confirmAttachmentUpload", () => {
    beforeEach(() => {
      mocks.attachmentFindFirst.mockResolvedValueOnce(createPendingAttachment());

      mocks.attachmentFindFirst.mockResolvedValue(createReadyAttachment());

      mocks.getObjectMetadata.mockResolvedValue(validMetadata);
      mocks.copyObject.mockResolvedValue(undefined);
      mocks.readObjectHeader.mockResolvedValue(validPngHeader);
      mocks.attachmentUpdateMany.mockResolvedValue({ count: 1 });
    });

    it("confirms a valid uploaded attachment", async () => {
      const result = await confirmAttachmentUpload(taskId, attachmentId, owner);

      expect(result.status).toBe("READY");

      expect(mocks.getObjectMetadata).toHaveBeenCalledWith(pendingKey);

      expect(mocks.copyObject).toHaveBeenCalledWith(
        pendingKey,
        expect.stringContaining(`attachments/tasks/${taskId}/${attachmentId}/`),
      );

      expect(mocks.copyObject).toHaveBeenCalledTimes(1);

      const finalKey = mocks.copyObject.mock.calls[0]?.[1];

      expect(finalKey).toEqual(expect.any(String));

      expect(mocks.getObjectMetadata).toHaveBeenCalledWith(finalKey);

      expect(mocks.readObjectHeader).toHaveBeenCalledWith(finalKey);

      expect(mocks.attachmentUpdateMany).toHaveBeenCalledWith({
        where: {
          id: attachmentId,
          taskId,
          uploadedById: owner.userId,
          status: "PENDING",
          expiresAt: {
            gt: expect.any(Date),
          },
        },
        data: {
          status: "READY",
          storageKey: finalKey,
        },
      });

      expect(mocks.deleteObject).toHaveBeenCalledWith(pendingKey);
    });

    it("rejects unauthorized task access", async () => {
      mocks.taskFindFirst.mockResolvedValue(null);

      await expect(confirmAttachmentUpload(taskId, attachmentId, otherUser)).rejects.toMatchObject({
        statusCode: 404,
      });

      expect(mocks.attachmentFindFirst).not.toHaveBeenCalled();
      expect(mocks.copyObject).not.toHaveBeenCalled();
    });

    it("rejects confirmation when storage is unavailable", async () => {
      mocks.isStorageConfigured.mockReturnValue(false);

      await expect(confirmAttachmentUpload(taskId, attachmentId, owner)).rejects.toMatchObject({
        statusCode: 503,
      });

      expect(mocks.copyObject).not.toHaveBeenCalled();
    });

    it("rejects an attachment that does not exist", async () => {
      mocks.attachmentFindFirst.mockReset();
      mocks.attachmentFindFirst.mockResolvedValue(null);

      await expect(confirmAttachmentUpload(taskId, attachmentId, owner)).rejects.toMatchObject({
        statusCode: 404,
      });

      expect(mocks.getObjectMetadata).not.toHaveBeenCalled();
    });

    it("checks the attachment uploader for regular users", async () => {
      await confirmAttachmentUpload(taskId, attachmentId, owner);

      expect(mocks.attachmentFindFirst).toHaveBeenNthCalledWith(1, {
        where: {
          id: attachmentId,
          taskId,
          uploadedById: owner.userId,
        },
      });
    });

    it("allows an administrator to confirm an attachment", async () => {
      const result = await confirmAttachmentUpload(taskId, attachmentId, admin);

      expect(result.status).toBe("READY");

      expect(mocks.attachmentFindFirst).toHaveBeenNthCalledWith(1, {
        where: {
          id: attachmentId,
          taskId,
        },
      });
    });

    it("returns an already confirmed attachment safely", async () => {
      const ready = createReadyAttachment();

      mocks.attachmentFindFirst.mockReset();
      mocks.attachmentFindFirst.mockResolvedValue(ready);

      const result = await confirmAttachmentUpload(taskId, attachmentId, owner);

      expect(result).toEqual(ready);

      expect(mocks.getObjectMetadata).not.toHaveBeenCalled();
      expect(mocks.copyObject).not.toHaveBeenCalled();
      expect(mocks.attachmentUpdateMany).not.toHaveBeenCalled();
    });

    it("rejects expired pending uploads", async () => {
      mocks.attachmentFindFirst.mockReset();

      mocks.attachmentFindFirst.mockResolvedValue({
        ...createPendingAttachment(),
        expiresAt: new Date(Date.now() - 1000),
      });

      await expect(confirmAttachmentUpload(taskId, attachmentId, owner)).rejects.toMatchObject({
        statusCode: 410,
      });

      expect(mocks.getObjectMetadata).not.toHaveBeenCalled();
    });

    it("rejects confirmation when the file was not uploaded", async () => {
      mocks.getObjectMetadata.mockRejectedValue({
        $metadata: {
          httpStatusCode: 404,
        },
      });

      await expect(confirmAttachmentUpload(taskId, attachmentId, owner)).rejects.toMatchObject({
        statusCode: 400,
      });

      expect(mocks.copyObject).not.toHaveBeenCalled();
    });

    it("returns 503 when storage metadata cannot be retrieved", async () => {
      mocks.getObjectMetadata.mockRejectedValue(new Error("Storage unavailable"));

      await expect(confirmAttachmentUpload(taskId, attachmentId, owner)).rejects.toMatchObject({
        statusCode: 503,
      });

      expect(mocks.copyObject).not.toHaveBeenCalled();
    });

    it("rejects uploaded files with mismatched sizes", async () => {
      mocks.getObjectMetadata.mockResolvedValue({
        ...validMetadata,
        size: validInput.size + 100,
      });

      await expect(confirmAttachmentUpload(taskId, attachmentId, owner)).rejects.toMatchObject({
        statusCode: 400,
      });

      expect(mocks.copyObject).not.toHaveBeenCalled();
      expect(mocks.attachmentUpdateMany).not.toHaveBeenCalled();
    });

    it("rejects uploaded files with mismatched MIME types", async () => {
      mocks.getObjectMetadata.mockResolvedValue({
        ...validMetadata,
        contentType: "application/pdf",
      });

      await expect(confirmAttachmentUpload(taskId, attachmentId, owner)).rejects.toMatchObject({
        statusCode: 400,
      });

      expect(mocks.copyObject).not.toHaveBeenCalled();
    });

    it("rejects uploaded files exceeding the size limit", async () => {
      mocks.getObjectMetadata.mockResolvedValue({
        ...validMetadata,
        size: 5242881,
      });

      await expect(confirmAttachmentUpload(taskId, attachmentId, owner)).rejects.toMatchObject({
        statusCode: 400,
      });

      expect(mocks.copyObject).not.toHaveBeenCalled();
    });

    it("validates the copied object before confirmation", async () => {
      mocks.getObjectMetadata.mockResolvedValueOnce(validMetadata).mockResolvedValueOnce({
        ...validMetadata,
        size: validInput.size + 1,
      });

      await expect(confirmAttachmentUpload(taskId, attachmentId, owner)).rejects.toMatchObject({
        statusCode: 400,
      });

      expect(mocks.copyObject).toHaveBeenCalledTimes(1);

      const finalKey = mocks.copyObject.mock.calls[0]?.[1];

      expect(finalKey).toEqual(expect.any(String));

      expect(mocks.deleteObject).toHaveBeenCalledWith(finalKey);
      expect(mocks.attachmentUpdateMany).not.toHaveBeenCalled();
    });

    it("rejects fake images and removes the copied object", async () => {
      mocks.readObjectHeader.mockResolvedValue(new TextEncoder().encode("This is not a PNG file"));

      await expect(confirmAttachmentUpload(taskId, attachmentId, owner)).rejects.toMatchObject({
        statusCode: 400,
      });

      expect(mocks.copyObject).toHaveBeenCalledTimes(1);

      const finalKey = mocks.copyObject.mock.calls[0]?.[1];

      expect(finalKey).toEqual(expect.any(String));

      expect(mocks.deleteObject).toHaveBeenCalledWith(finalKey);

      expect(mocks.deleteObject).not.toHaveBeenCalledWith(pendingKey);

      expect(mocks.attachmentUpdateMany).not.toHaveBeenCalled();
    });

    it("handles storage copy failures", async () => {
      mocks.copyObject.mockRejectedValue(new Error("Copy failed"));

      await expect(confirmAttachmentUpload(taskId, attachmentId, owner)).rejects.toMatchObject({
        statusCode: 503,
      });

      expect(mocks.copyObject).toHaveBeenCalledTimes(1);

      const finalKey = mocks.copyObject.mock.calls[0]?.[1];

      expect(finalKey).toEqual(expect.any(String));

      expect(mocks.deleteObject).toHaveBeenCalledWith(finalKey);
      expect(mocks.attachmentUpdateMany).not.toHaveBeenCalled();
    });

    it("handles confirmation completed by another request", async () => {
      mocks.attachmentUpdateMany.mockResolvedValue({
        count: 0,
      });

      const result = await confirmAttachmentUpload(taskId, attachmentId, owner);

      expect(result.status).toBe("READY");

      expect(mocks.copyObject).toHaveBeenCalledTimes(1);

      const finalKey = mocks.copyObject.mock.calls[0]?.[1];

      expect(finalKey).toEqual(expect.any(String));

      expect(mocks.deleteObject).toHaveBeenCalledWith(finalKey);

      expect(mocks.deleteObject).not.toHaveBeenCalledWith(pendingKey);
    });

    it("returns 409 when confirmation conflicts", async () => {
      mocks.attachmentUpdateMany.mockResolvedValue({
        count: 0,
      });

      mocks.attachmentFindFirst.mockReset();

      mocks.attachmentFindFirst
        .mockResolvedValueOnce(createPendingAttachment())
        .mockResolvedValueOnce(null);

      await expect(confirmAttachmentUpload(taskId, attachmentId, owner)).rejects.toMatchObject({
        statusCode: 409,
      });

      expect(mocks.copyObject).toHaveBeenCalledTimes(1);

      const finalKey = mocks.copyObject.mock.calls[0]?.[1];

      expect(finalKey).toEqual(expect.any(String));

      expect(mocks.deleteObject).toHaveBeenCalledWith(finalKey);
    });

    it("preserves successful confirmation if cleanup fails", async () => {
      mocks.deleteObject.mockRejectedValue(new Error("Cleanup failed"));

      const result = await confirmAttachmentUpload(taskId, attachmentId, owner);

      expect(result.status).toBe("READY");

      expect(mocks.warn).toHaveBeenCalledWith(
        { operation: "attachment-cleanup" },
        "Unable to clean up attachment object.",
      );
    });
  });
  describe("listAttachments", () => {
    beforeEach(() => {
      mocks.attachmentFindMany.mockResolvedValue([
        {
          ...createReadyAttachment(),
          uploadedById: owner.userId,
        },
      ]);
    });

    it("returns confirmed attachments for the task owner", async () => {
      const result = await listAttachments(taskId, owner);

      expect(result).toHaveLength(1);

      expect(result[0]).toMatchObject({
        id: attachmentId,
        taskId,
        filename: validInput.filename,
        status: "READY",
      });
    });

    it("queries only READY attachments", async () => {
      await listAttachments(taskId, owner);

      expect(mocks.attachmentFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            taskId,
            status: "READY",
          },
        }),
      );
    });

    it("sorts attachments by newest first", async () => {
      await listAttachments(taskId, owner);

      expect(mocks.attachmentFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: {
            createdAt: "desc",
          },
        }),
      );
    });

    it("rejects unauthorized users", async () => {
      mocks.taskFindFirst.mockResolvedValue(null);

      await expect(listAttachments(taskId, otherUser)).rejects.toMatchObject({
        statusCode: 404,
      });

      expect(mocks.attachmentFindMany).not.toHaveBeenCalled();
    });

    it("allows administrators to list task attachments", async () => {
      const result = await listAttachments(taskId, admin);

      expect(result).toHaveLength(1);

      expect(mocks.taskFindFirst).toHaveBeenCalledWith({
        where: {
          id: taskId,
        },
        select: {
          id: true,
          userId: true,
        },
      });
    });

    it("returns an empty array when no attachments exist", async () => {
      mocks.attachmentFindMany.mockResolvedValue([]);

      const result = await listAttachments(taskId, owner);

      expect(result).toEqual([]);
    });

    it("does not request private storage keys", async () => {
      await listAttachments(taskId, owner);

      expect(mocks.attachmentFindMany).toHaveBeenCalledWith({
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
    });

    it("allows metadata listing when storage is unavailable", async () => {
      mocks.isStorageConfigured.mockReturnValue(false);

      const result = await listAttachments(taskId, owner);

      expect(result).toHaveLength(1);

      expect(mocks.generateDownloadUrl).not.toHaveBeenCalled();
    });
  });
  describe("getAttachmentDownloadUrl", () => {
    const permanentKey = `${storageKey}/confirmed-object`;

    beforeEach(() => {
      mocks.attachmentFindFirst.mockResolvedValue({
        id: attachmentId,
        filename: validInput.filename,
        storageKey: permanentKey,
      });
    });

    it("generates a signed download URL for the task owner", async () => {
      const result = await getAttachmentDownloadUrl(taskId, attachmentId, owner);

      expect(result).toEqual({
        attachmentId,
        filename: validInput.filename,
        downloadUrl: "https://storage.example.com/signed-download",
        expiresIn: 300,
      });

      expect(mocks.generateDownloadUrl).toHaveBeenCalledWith(permanentKey);
    });

    it("only queries confirmed attachments", async () => {
      await getAttachmentDownloadUrl(taskId, attachmentId, owner);

      expect(mocks.attachmentFindFirst).toHaveBeenCalledWith({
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
    });

    it("rejects unauthorized users", async () => {
      mocks.taskFindFirst.mockResolvedValue(null);

      await expect(getAttachmentDownloadUrl(taskId, attachmentId, otherUser)).rejects.toMatchObject(
        {
          statusCode: 404,
        },
      );

      expect(mocks.attachmentFindFirst).not.toHaveBeenCalled();
      expect(mocks.generateDownloadUrl).not.toHaveBeenCalled();
    });

    it("allows administrators to download task attachments", async () => {
      const result = await getAttachmentDownloadUrl(taskId, attachmentId, admin);

      expect(result.downloadUrl).toBe("https://storage.example.com/signed-download");

      expect(mocks.taskFindFirst).toHaveBeenCalledWith({
        where: {
          id: taskId,
        },
        select: {
          id: true,
          userId: true,
        },
      });
    });

    it("rejects downloads when storage is unavailable", async () => {
      mocks.isStorageConfigured.mockReturnValue(false);

      await expect(getAttachmentDownloadUrl(taskId, attachmentId, owner)).rejects.toMatchObject({
        statusCode: 503,
      });

      expect(mocks.generateDownloadUrl).not.toHaveBeenCalled();
    });

    it("rejects missing or unconfirmed attachments", async () => {
      mocks.attachmentFindFirst.mockResolvedValue(null);

      await expect(getAttachmentDownloadUrl(taskId, attachmentId, owner)).rejects.toMatchObject({
        statusCode: 404,
      });

      expect(mocks.generateDownloadUrl).not.toHaveBeenCalled();
    });

    it("does not expose the internal storage key", async () => {
      const result = await getAttachmentDownloadUrl(taskId, attachmentId, owner);

      expect(result).not.toHaveProperty("storageKey");
      expect(result).not.toHaveProperty("pendingKey");
    });

    it("propagates download URL generation failures", async () => {
      mocks.generateDownloadUrl.mockRejectedValue(new Error("Storage unavailable"));

      await expect(getAttachmentDownloadUrl(taskId, attachmentId, owner)).rejects.toThrow(
        "Storage unavailable",
      );
    });
  });
  describe("deleteAttachment", () => {
    const permanentKey = `${storageKey}/confirmed-object`;

    beforeEach(() => {
      mocks.attachmentFindFirst.mockResolvedValue({
        ...createPendingAttachment(),
        status: "READY",
        storageKey: permanentKey,
      });

      mocks.attachmentDeleteMany.mockResolvedValue({
        count: 1,
      });

      mocks.transaction.mockImplementation(async (callback) =>
        callback({
          attachment: {
            findFirst: mocks.attachmentFindFirst,
            deleteMany: mocks.attachmentDeleteMany,
          },
        }),
      );
    });

    it("deletes a confirmed attachment for the task owner", async () => {
      const result = await deleteAttachment(taskId, attachmentId, owner);

      expect(result).toEqual({
        message: "Attachment deleted successfully.",
      });

      expect(mocks.transaction).toHaveBeenCalledTimes(1);

      expect(mocks.attachmentDeleteMany).toHaveBeenCalledWith({
        where: {
          id: attachmentId,
          taskId,
          status: "READY",
          storageKey: permanentKey,
        },
      });

      expect(mocks.deleteObject).toHaveBeenCalledWith(permanentKey);

      expect(mocks.deleteObject).toHaveBeenCalledWith(pendingKey);
    });

    it("deletes a pending attachment without deleting a permanent object", async () => {
      mocks.attachmentFindFirst.mockResolvedValue(createPendingAttachment());

      await deleteAttachment(taskId, attachmentId, owner);

      expect(mocks.deleteObject).toHaveBeenCalledTimes(1);
      expect(mocks.deleteObject).toHaveBeenCalledWith(pendingKey);
      expect(mocks.deleteObject).not.toHaveBeenCalledWith(storageKey);
    });

    it("rejects unauthorized users", async () => {
      mocks.taskFindFirst.mockResolvedValue(null);

      await expect(deleteAttachment(taskId, attachmentId, otherUser)).rejects.toMatchObject({
        statusCode: 404,
      });

      expect(mocks.transaction).not.toHaveBeenCalled();
      expect(mocks.deleteObject).not.toHaveBeenCalled();
    });

    it("allows administrators to delete attachments", async () => {
      const result = await deleteAttachment(taskId, attachmentId, admin);

      expect(result.message).toBe("Attachment deleted successfully.");

      expect(mocks.taskFindFirst).toHaveBeenCalledWith({
        where: {
          id: taskId,
        },
        select: {
          id: true,
          userId: true,
        },
      });
    });

    it("allows the task owner to delete an admin-uploaded attachment", async () => {
      mocks.attachmentFindFirst.mockResolvedValue({
        ...createPendingAttachment(),
        uploadedById: admin.userId,
        status: "READY",
        storageKey: permanentKey,
      });

      await deleteAttachment(taskId, attachmentId, owner);

      expect(mocks.attachmentFindFirst).toHaveBeenCalledWith({
        where: {
          id: attachmentId,
          taskId,
        },
      });

      expect(mocks.deleteObject).toHaveBeenCalledWith(permanentKey);
    });

    it("rejects deletion when storage is unavailable", async () => {
      mocks.isStorageConfigured.mockReturnValue(false);

      await expect(deleteAttachment(taskId, attachmentId, owner)).rejects.toMatchObject({
        statusCode: 503,
      });

      expect(mocks.transaction).not.toHaveBeenCalled();
    });

    it("rejects deletion of a missing attachment", async () => {
      mocks.attachmentFindFirst.mockResolvedValue(null);

      await expect(deleteAttachment(taskId, attachmentId, owner)).rejects.toMatchObject({
        statusCode: 404,
      });

      expect(mocks.attachmentDeleteMany).not.toHaveBeenCalled();
      expect(mocks.deleteObject).not.toHaveBeenCalled();
    });

    it("rejects deletion when the attachment changes concurrently", async () => {
      mocks.attachmentDeleteMany.mockResolvedValue({
        count: 0,
      });

      await expect(deleteAttachment(taskId, attachmentId, owner)).rejects.toMatchObject({
        statusCode: 409,
      });

      expect(mocks.deleteObject).not.toHaveBeenCalled();
    });

    it("does not delete storage objects if the database transaction fails", async () => {
      mocks.transaction.mockRejectedValue(new Error("Database unavailable"));

      await expect(deleteAttachment(taskId, attachmentId, owner)).rejects.toThrow(
        "Database unavailable",
      );

      expect(mocks.deleteObject).not.toHaveBeenCalled();
    });

    it("logs storage cleanup failures after successful database deletion", async () => {
      mocks.deleteObject.mockRejectedValueOnce(new Error("Storage unavailable"));

      const result = await deleteAttachment(taskId, attachmentId, owner);

      expect(result.message).toBe("Attachment deleted successfully.");

      expect(mocks.warn).toHaveBeenCalledWith(
        { operation: "attachment-cleanup" },
        "Unable to clean up attachment object.",
      );

      expect(mocks.deleteObject).toHaveBeenCalledWith(pendingKey);
    });
  });
  describe("cleanupTaskAttachments", () => {
    const readyStorageKey = "attachments/tasks/18/ready-object";
    const readyPendingKey = "pending/tasks/18/ready-object";

    const pendingStorageKey = "attachments/tasks/18/pending-object";
    const pendingUploadKey = "pending/tasks/18/pending-object";

    it("cleans up both storage keys for READY attachments", async () => {
      await cleanupTaskAttachments([
        {
          storageKey: readyStorageKey,
          pendingKey: readyPendingKey,
          status: "READY",
        },
      ]);

      expect(mocks.deleteObject).toHaveBeenCalledTimes(2);

      expect(mocks.deleteObject).toHaveBeenCalledWith(readyStorageKey);

      expect(mocks.deleteObject).toHaveBeenCalledWith(readyPendingKey);
    });

    it("cleans up only the pending key for PENDING attachments", async () => {
      await cleanupTaskAttachments([
        {
          storageKey: pendingStorageKey,
          pendingKey: pendingUploadKey,
          status: "PENDING",
        },
      ]);

      expect(mocks.deleteObject).toHaveBeenCalledTimes(1);

      expect(mocks.deleteObject).toHaveBeenCalledWith(pendingUploadKey);

      expect(mocks.deleteObject).not.toHaveBeenCalledWith(pendingStorageKey);
    });

    it("cleans up multiple attachments", async () => {
      await cleanupTaskAttachments([
        {
          storageKey: readyStorageKey,
          pendingKey: readyPendingKey,
          status: "READY",
        },
        {
          storageKey: pendingStorageKey,
          pendingKey: pendingUploadKey,
          status: "PENDING",
        },
      ]);

      expect(mocks.deleteObject).toHaveBeenCalledTimes(3);

      expect(mocks.deleteObject).toHaveBeenNthCalledWith(1, readyStorageKey);

      expect(mocks.deleteObject).toHaveBeenNthCalledWith(2, readyPendingKey);

      expect(mocks.deleteObject).toHaveBeenNthCalledWith(3, pendingUploadKey);
    });

    it("does nothing when there are no attachments", async () => {
      await cleanupTaskAttachments([]);

      expect(mocks.deleteObject).not.toHaveBeenCalled();
    });

    it("continues cleaning up other objects when deletion fails", async () => {
      mocks.deleteObject.mockRejectedValueOnce(new Error("Storage cleanup failed"));

      await expect(
        cleanupTaskAttachments([
          {
            storageKey: readyStorageKey,
            pendingKey: readyPendingKey,
            status: "READY",
          },
          {
            storageKey: pendingStorageKey,
            pendingKey: pendingUploadKey,
            status: "PENDING",
          },
        ]),
      ).resolves.toBeUndefined();

      expect(mocks.deleteObject).toHaveBeenCalledTimes(3);

      expect(mocks.warn).toHaveBeenCalledTimes(1);

      expect(mocks.deleteObject).toHaveBeenCalledWith(pendingUploadKey);
    });
  });
});
