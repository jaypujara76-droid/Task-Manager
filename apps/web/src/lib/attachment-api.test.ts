import { describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";

import { server } from "@/test/msw/server";

import {
  initiateAttachmentUpload,
  uploadAttachmentFile,
  confirmAttachmentUpload,
  getAttachments,
  getAttachmentDownloadUrl,
  deleteAttachment,
} from "./attachment-api";

import type {
  InitiateAttachmentInput,
  PendingAttachment,
  ReadyAttachment,
  ListedAttachment,
} from "@task-manager/shared";

const TASK_ID = 18;

const ATTACHMENT_ID = "65276fd3-38de-4200-9074-bef9818aea82";

const BASE_PATH = `*/api/v1/tasks/${TASK_ID}/attachments`;

const UPLOAD_URL = "http://127.0.0.1:8333/task-attachments/test.png?signature=test";

const DOWNLOAD_URL = "http://127.0.0.1:8333/task-attachments/test.png?signature=download";

const input: InitiateAttachmentInput = {
  filename: "test.png",
  contentType: "image/png",
  size: 100,
};

const metadata = {
  id: ATTACHMENT_ID,
  taskId: TASK_ID,
  ...input,
  createdAt: "2026-12-27T10:00:00.000Z",
};

const pendingAttachment: PendingAttachment = {
  ...metadata,
  status: "PENDING",
  expiresAt: "2026-12-27T10:05:00.000Z",
};

const readyAttachment: ReadyAttachment = {
  ...metadata,
  status: "READY",
  updatedAt: "2026-12-27T10:01:00.000Z",
};

const listedAttachment: ListedAttachment = {
  ...readyAttachment,
  uploadedById: 3,
};

function createTestFile(): File {
  return new File([new Uint8Array(100)], "test.png", { type: "image/png" });
}

describe("Attachment API integration tests", () => {
  describe("initiateAttachmentUpload", () => {
    it("initiates an attachment upload successfully", async () => {
      const expectedResponse = {
        attachment: pendingAttachment,
        uploadUrl: UPLOAD_URL,
      };

      server.use(
        http.post(`${BASE_PATH}/initiate`, async ({ request }) => {
          expect(await request.json()).toEqual(input);

          expect(request.headers.get("Content-Type")).toBe("application/json");

          expect(request.credentials).toBe("include");

          return HttpResponse.json(expectedResponse, {
            status: 201,
          });
        }),
      );

      const result = await initiateAttachmentUpload(TASK_ID, input);

      expect(result).toEqual(expectedResponse);
    });

    it("rejects invalid upload metadata", async () => {
      await expect(
        initiateAttachmentUpload(TASK_ID, {
          ...input,
          size: 0,
        }),
      ).rejects.toMatchObject({
        name: "ZodError",
      });
    });

    it("handles unavailable object storage", async () => {
      server.use(
        http.post(`${BASE_PATH}/initiate`, () =>
          HttpResponse.json({ message: "Object storage is unavailable." }, { status: 503 }),
        ),
      );

      await expect(initiateAttachmentUpload(TASK_ID, input)).rejects.toMatchObject({
        name: "ApiError",
        status: 503,
        message: "Object storage is unavailable.",
      });
    });

    it("rejects an invalid initiation response", async () => {
      server.use(
        http.post(`${BASE_PATH}/initiate`, () =>
          HttpResponse.json({ attachment: pendingAttachment }, { status: 201 }),
        ),
      );

      await expect(initiateAttachmentUpload(TASK_ID, input)).rejects.toMatchObject({
        name: "ApiError",
        status: 201,
      });
    });
  });

  describe("uploadAttachmentFile", () => {
    it("uploads a file directly to object storage", async () => {
      const file = createTestFile();

      server.use(
        http.put("http://127.0.0.1:8333/task-attachments/test.png", async ({ request }) => {
          expect(request.headers.get("Content-Type")).toBe("image/png");

          expect(request.credentials).toBe("omit");
          expect(request.redirect).toBe("error");
          expect(request.referrerPolicy).toBe("no-referrer");

          const body = await request.arrayBuffer();

          expect(body.byteLength).toBe(file.size);

          return new HttpResponse(null, {
            status: 200,
          });
        }),
      );

      await expect(uploadAttachmentFile(UPLOAD_URL, file, "image/png")).resolves.toBeUndefined();
    });

    it("supports HTTPS object storage endpoints", async () => {
      const url = "https://storage.example.com/test.png?signature=test";

      server.use(
        http.put(
          "https://storage.example.com/test.png",
          () => new HttpResponse(null, { status: 200 }),
        ),
      );

      await expect(
        uploadAttachmentFile(url, createTestFile(), "image/png"),
      ).resolves.toBeUndefined();
    });

    it.each([
      "http://storage.example.com/test.png",
      "ftp://storage.example.com/test.png",
      "https://user:password@storage.example.com/test.png",
      "http://localhost.evil.example/test.png",
    ])("rejects an unsafe upload URL: %s", async (url) => {
      await expect(uploadAttachmentFile(url, createTestFile(), "image/png")).rejects.toThrow(
        "Invalid attachment upload URL.",
      );
    });

    it("rejects a malformed upload URL", async () => {
      await expect(
        uploadAttachmentFile("not-a-valid-url", createTestFile(), "image/png"),
      ).rejects.toThrow();
    });

    it("rejects a mismatched file content type", async () => {
      await expect(
        uploadAttachmentFile(UPLOAD_URL, createTestFile(), "image/jpeg"),
      ).rejects.toThrow("File content type does not match.");
    });

    it("handles an expired or rejected presigned URL", async () => {
      server.use(
        http.put(
          "http://127.0.0.1:8333/task-attachments/test.png",
          () => new HttpResponse(null, { status: 403 }),
        ),
      );

      await expect(uploadAttachmentFile(UPLOAD_URL, createTestFile(), "image/png")).rejects.toThrow(
        "File upload failed with status 403.",
      );
    });

    it("handles object storage network failures", async () => {
      server.use(
        http.put("http://127.0.0.1:8333/task-attachments/test.png", () => HttpResponse.error()),
      );

      await expect(uploadAttachmentFile(UPLOAD_URL, createTestFile(), "image/png")).rejects.toThrow(
        "Unable to upload the file to object storage.",
      );
    });
  });

  describe("confirmAttachmentUpload", () => {
    it("confirms an uploaded attachment successfully", async () => {
      server.use(
        http.post(`${BASE_PATH}/${ATTACHMENT_ID}/confirm`, () =>
          HttpResponse.json(readyAttachment),
        ),
      );

      const result = await confirmAttachmentUpload(TASK_ID, ATTACHMENT_ID);

      expect(result).toEqual(readyAttachment);
      expect(result.status).toBe("READY");
    });

    it("handles a missing uploaded file", async () => {
      server.use(
        http.post(`${BASE_PATH}/${ATTACHMENT_ID}/confirm`, () =>
          HttpResponse.json(
            {
              message: "Uploaded file was not found. Upload the file first.",
            },
            { status: 400 },
          ),
        ),
      );

      await expect(confirmAttachmentUpload(TASK_ID, ATTACHMENT_ID)).rejects.toMatchObject({
        name: "ApiError",
        status: 400,
      });
    });

    it("handles an expired attachment confirmation", async () => {
      server.use(
        http.post(`${BASE_PATH}/${ATTACHMENT_ID}/confirm`, () =>
          HttpResponse.json({ message: "Attachment upload expired." }, { status: 410 }),
        ),
      );

      await expect(confirmAttachmentUpload(TASK_ID, ATTACHMENT_ID)).rejects.toMatchObject({
        name: "ApiError",
        status: 410,
      });
    });

    it("rejects a PENDING response after confirmation", async () => {
      server.use(
        http.post(`${BASE_PATH}/${ATTACHMENT_ID}/confirm`, () =>
          HttpResponse.json(pendingAttachment),
        ),
      );

      await expect(confirmAttachmentUpload(TASK_ID, ATTACHMENT_ID)).rejects.toMatchObject({
        name: "ApiError",
        status: 200,
      });
    });
  });

  describe("getAttachments", () => {
    it("retrieves task attachments successfully", async () => {
      server.use(http.get(BASE_PATH, () => HttpResponse.json([listedAttachment])));

      const result = await getAttachments(TASK_ID);

      expect(result).toEqual([listedAttachment]);
      expect(result).toHaveLength(1);
    });

    it("handles an empty attachment list", async () => {
      server.use(http.get(BASE_PATH, () => HttpResponse.json([])));

      await expect(getAttachments(TASK_ID)).resolves.toEqual([]);
    });

    it("handles an inaccessible task", async () => {
      server.use(
        http.get(BASE_PATH, () =>
          HttpResponse.json({ message: "Task not found." }, { status: 404 }),
        ),
      );

      await expect(getAttachments(TASK_ID)).rejects.toMatchObject({
        name: "ApiError",
        status: 404,
      });
    });

    it("rejects invalid attachment response data", async () => {
      server.use(
        http.get(BASE_PATH, () =>
          HttpResponse.json([
            {
              ...listedAttachment,
              size: -100,
            },
          ]),
        ),
      );

      await expect(getAttachments(TASK_ID)).rejects.toMatchObject({
        name: "ApiError",
        status: 200,
      });
    });

    it("handles backend network failures", async () => {
      server.use(http.get(BASE_PATH, () => HttpResponse.error()));

      await expect(getAttachments(TASK_ID)).rejects.toMatchObject({
        name: "ApiError",
        status: 0,
      });
    });

    it("handles an invalid JSON response", async () => {
      server.use(http.get(BASE_PATH, () => HttpResponse.text("Invalid JSON")));

      await expect(getAttachments(TASK_ID)).rejects.toMatchObject({
        name: "ApiError",
        message: "The backend returned an invalid JSON response.",
        status: 200,
      });
    });
  });

  describe("getAttachmentDownloadUrl", () => {
    it("retrieves a presigned download URL", async () => {
      const expectedResponse = {
        attachmentId: ATTACHMENT_ID,
        filename: input.filename,
        downloadUrl: DOWNLOAD_URL,
        expiresIn: 300,
      };

      server.use(
        http.get(`${BASE_PATH}/${ATTACHMENT_ID}/download`, () =>
          HttpResponse.json(expectedResponse),
        ),
      );

      const result = await getAttachmentDownloadUrl(TASK_ID, ATTACHMENT_ID);

      expect(result).toEqual(expectedResponse);
    });

    it("handles an attachment that does not exist", async () => {
      server.use(
        http.get(`${BASE_PATH}/${ATTACHMENT_ID}/download`, () =>
          HttpResponse.json({ message: "Attachment not found." }, { status: 404 }),
        ),
      );

      await expect(getAttachmentDownloadUrl(TASK_ID, ATTACHMENT_ID)).rejects.toMatchObject({
        name: "ApiError",
        status: 404,
      });
    });

    it("rejects an invalid download response", async () => {
      server.use(
        http.get(`${BASE_PATH}/${ATTACHMENT_ID}/download`, () =>
          HttpResponse.json({
            attachmentId: ATTACHMENT_ID,
            filename: input.filename,
            downloadUrl: "invalid-url",
            expiresIn: 300,
          }),
        ),
      );

      await expect(getAttachmentDownloadUrl(TASK_ID, ATTACHMENT_ID)).rejects.toMatchObject({
        name: "ApiError",
        status: 200,
      });
    });
  });

  describe("deleteAttachment", () => {
    it("deletes an attachment successfully", async () => {
      const expectedResponse = {
        message: "Attachment deleted successfully.",
      };

      server.use(
        http.delete(`${BASE_PATH}/${ATTACHMENT_ID}`, () => HttpResponse.json(expectedResponse)),
      );

      await expect(deleteAttachment(TASK_ID, ATTACHMENT_ID)).resolves.toEqual(expectedResponse);
    });

    it("handles an attachment deletion conflict", async () => {
      server.use(
        http.delete(`${BASE_PATH}/${ATTACHMENT_ID}`, () =>
          HttpResponse.json({ message: "Attachment deletion conflicted." }, { status: 409 }),
        ),
      );

      await expect(deleteAttachment(TASK_ID, ATTACHMENT_ID)).rejects.toMatchObject({
        name: "ApiError",
        status: 409,
      });
    });

    it("handles an inaccessible attachment", async () => {
      server.use(
        http.delete(`${BASE_PATH}/${ATTACHMENT_ID}`, () =>
          HttpResponse.json({ message: "Attachment not found." }, { status: 404 }),
        ),
      );

      await expect(deleteAttachment(TASK_ID, ATTACHMENT_ID)).rejects.toMatchObject({
        name: "ApiError",
        status: 404,
      });
    });
  });

  describe("request parameter validation", () => {
    it.each([0, -1, 1.5, NaN, Infinity, 2147483648])(
      "rejects invalid task ID %s",
      async (taskId) => {
        await expect(getAttachments(taskId)).rejects.toMatchObject({
          name: "ZodError",
        });
      },
    );

    it.each(["", "invalid-uuid", "123"])("rejects invalid attachment ID %s", async (id) => {
      await expect(confirmAttachmentUpload(TASK_ID, id)).rejects.toMatchObject({
        name: "ZodError",
      });
    });
  });
});
