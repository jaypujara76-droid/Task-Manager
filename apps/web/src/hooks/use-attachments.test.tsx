import React, { type ReactNode } from "react";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import {
  getAttachments,
  initiateAttachmentUpload,
  uploadAttachmentFile,
  confirmAttachmentUpload,
  getAttachmentDownloadUrl,
  deleteAttachment,
} from "@/lib/attachment-api";

import {
  attachmentKeys,
  useAttachments,
  useUploadAttachment,
  useDownloadAttachment,
  useDeleteAttachment,
} from "./use-attachments";

import type { PendingAttachment, ReadyAttachment, ListedAttachment } from "@task-manager/shared";

// Mock only the attachment API functions.
vi.mock("@/lib/attachment-api", () => ({
  getAttachments: vi.fn(),
  initiateAttachmentUpload: vi.fn(),
  uploadAttachmentFile: vi.fn(),
  confirmAttachmentUpload: vi.fn(),
  getAttachmentDownloadUrl: vi.fn(),
  deleteAttachment: vi.fn(),
}));

const TASK_ID = 18;

const ATTACHMENT_ID = "65276fd3-38de-4200-9074-bef9818aea82";

const UPLOAD_URL = "http://127.0.0.1:8333/task-attachments/test.png?signature=test";

const DOWNLOAD_URL = "http://127.0.0.1:8333/task-attachments/test.png?signature=download";

const metadata = {
  id: ATTACHMENT_ID,
  taskId: TASK_ID,
  filename: "test.png",
  contentType: "image/png" as const,
  size: 100,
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

const downloadResponse = {
  attachmentId: ATTACHMENT_ID,
  filename: "test.png",
  downloadUrl: DOWNLOAD_URL,
  expiresIn: 300,
};

const deleteResponse = {
  message: "Attachment deleted successfully.",
};

function createTestFile(): File {
  return new File([new Uint8Array(100)], "test.png", { type: "image/png" });
}

let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  vi.resetAllMocks();

  queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: Infinity,
      },
      mutations: {
        retry: false,
      },
    },
  });

  vi.mocked(getAttachments).mockResolvedValue([listedAttachment]);

  vi.mocked(initiateAttachmentUpload).mockResolvedValue({
    attachment: pendingAttachment,
    uploadUrl: UPLOAD_URL,
  });

  vi.mocked(uploadAttachmentFile).mockResolvedValue(undefined);

  vi.mocked(confirmAttachmentUpload).mockResolvedValue(readyAttachment);

  vi.mocked(getAttachmentDownloadUrl).mockResolvedValue(downloadResponse);

  vi.mocked(deleteAttachment).mockResolvedValue(deleteResponse);
});

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.restoreAllMocks();
});
describe("attachmentKeys", () => {
  it("generates the root attachment query key", () => {
    expect(attachmentKeys.all).toEqual(["attachments"]);
  });

  it("generates a task-specific query key", () => {
    expect(attachmentKeys.byTask(18)).toEqual(["attachments", 18]);
  });

  it("generates different keys for different tasks", () => {
    expect(attachmentKeys.byTask(18)).not.toEqual(attachmentKeys.byTask(19));
  });
});
describe("useAttachments", () => {
  it("fetches attachments successfully", async () => {
    const { result } = renderHook(() => useAttachments(TASK_ID), { wrapper });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toEqual([listedAttachment]);

    expect(getAttachments).toHaveBeenCalledTimes(1);

    expect(getAttachments).toHaveBeenCalledWith(TASK_ID);
  });

  it("handles an empty attachment list", async () => {
    vi.mocked(getAttachments).mockResolvedValue([]);

    const { result } = renderHook(() => useAttachments(TASK_ID), { wrapper });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toEqual([]);
  });

  it("handles an attachment API error", async () => {
    vi.mocked(getAttachments).mockRejectedValue(new Error("Unable to fetch attachments."));

    const { result } = renderHook(() => useAttachments(TASK_ID), { wrapper });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.error?.message).toBe("Unable to fetch attachments.");
  });

  it("does not fetch when the query is disabled", () => {
    const { result } = renderHook(() => useAttachments(TASK_ID, false), { wrapper });

    expect(result.current.fetchStatus).toBe("idle");

    expect(getAttachments).not.toHaveBeenCalled();
  });

  it("fetches when a disabled query becomes enabled", async () => {
    const { result, rerender } = renderHook(({ enabled }) => useAttachments(TASK_ID, enabled), {
      wrapper,
      initialProps: { enabled: false },
    });

    expect(getAttachments).not.toHaveBeenCalled();

    rerender({ enabled: true });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(getAttachments).toHaveBeenCalledWith(TASK_ID);
  });

  it.each([0, -1, 1.5, NaN, Infinity, 2147483648])(
    "does not fetch for invalid task ID %s",
    (taskId) => {
      const { result } = renderHook(() => useAttachments(taskId), { wrapper });

      expect(result.current.fetchStatus).toBe("idle");

      expect(getAttachments).not.toHaveBeenCalled();
    },
  );

  it("stores attachment data in the correct query cache", async () => {
    const { result } = renderHook(() => useAttachments(TASK_ID), { wrapper });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(queryClient.getQueryData(attachmentKeys.byTask(TASK_ID))).toEqual([listedAttachment]);
  });

  it("maintains separate caches for different tasks", async () => {
    const secondAttachment = {
      ...listedAttachment,
      taskId: 19,
      filename: "second-task.png",
    };

    vi.mocked(getAttachments).mockImplementation(async (taskId) =>
      taskId === 18 ? [listedAttachment] : [secondAttachment],
    );

    const { result } = renderHook(
      () => ({
        first: useAttachments(18),
        second: useAttachments(19),
      }),
      { wrapper },
    );

    await waitFor(() => {
      expect(result.current.first.isSuccess).toBe(true);
      expect(result.current.second.isSuccess).toBe(true);
    });

    expect(queryClient.getQueryData(attachmentKeys.byTask(18))).toEqual([listedAttachment]);

    expect(queryClient.getQueryData(attachmentKeys.byTask(19))).toEqual([secondAttachment]);
  });

  it("reuses fresh cached attachment data", async () => {
    queryClient.setQueryData(attachmentKeys.byTask(TASK_ID), [listedAttachment]);

    const { result } = renderHook(() => useAttachments(TASK_ID), { wrapper });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toEqual([listedAttachment]);

    expect(getAttachments).not.toHaveBeenCalled();
  });
});
describe("useUploadAttachment", () => {
  it("uploads and confirms an attachment successfully", async () => {
    const file = createTestFile();

    const { result } = renderHook(() => useUploadAttachment(TASK_ID), { wrapper });

    await act(async () => {
      const response = await result.current.mutateAsync(file);

      expect(response).toEqual(readyAttachment);
    });

    expect(initiateAttachmentUpload).toHaveBeenCalledWith(TASK_ID, {
      filename: "test.png",
      contentType: "image/png",
      size: 100,
    });

    expect(uploadAttachmentFile).toHaveBeenCalledWith(UPLOAD_URL, file, "image/png");

    expect(confirmAttachmentUpload).toHaveBeenCalledWith(TASK_ID, ATTACHMENT_ID);

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
  });

  it("executes upload operations in the correct order", async () => {
    const { result } = renderHook(() => useUploadAttachment(TASK_ID), { wrapper });

    await act(async () => {
      await result.current.mutateAsync(createTestFile());
    });

    expect(initiateAttachmentUpload).toHaveBeenCalledTimes(1);
    expect(uploadAttachmentFile).toHaveBeenCalledTimes(1);
    expect(confirmAttachmentUpload).toHaveBeenCalledTimes(1);

    const initiateOrder = vi.mocked(initiateAttachmentUpload).mock.invocationCallOrder[0];

    const uploadOrder = vi.mocked(uploadAttachmentFile).mock.invocationCallOrder[0];

    const confirmOrder = vi.mocked(confirmAttachmentUpload).mock.invocationCallOrder[0];

    if (initiateOrder === undefined || uploadOrder === undefined || confirmOrder === undefined) {
      throw new Error("Expected all upload operations to execute.");
    }

    expect(initiateOrder).toBeLessThan(uploadOrder);
    expect(uploadOrder).toBeLessThan(confirmOrder);
  });

  it("rejects an unsupported file before calling the API", async () => {
    const file = new File(["Invalid file"], "test.txt", { type: "text/plain" });

    const { result } = renderHook(() => useUploadAttachment(TASK_ID), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync(file)).rejects.toThrow();
    });

    expect(initiateAttachmentUpload).not.toHaveBeenCalled();
    expect(uploadAttachmentFile).not.toHaveBeenCalled();
    expect(confirmAttachmentUpload).not.toHaveBeenCalled();
  });

  it("rejects an oversized file before calling the API", async () => {
    const file = new File([new Uint8Array(6 * 1024 * 1024)], "large.png", { type: "image/png" });

    const { result } = renderHook(() => useUploadAttachment(TASK_ID), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync(file)).rejects.toThrow();
    });

    expect(initiateAttachmentUpload).not.toHaveBeenCalled();
    expect(uploadAttachmentFile).not.toHaveBeenCalled();
    expect(confirmAttachmentUpload).not.toHaveBeenCalled();
  });

  it("stops when upload initiation fails", async () => {
    vi.mocked(initiateAttachmentUpload).mockRejectedValue(new Error("Unable to initiate upload."));

    const { result } = renderHook(() => useUploadAttachment(TASK_ID), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync(createTestFile())).rejects.toThrow(
        "Unable to initiate upload.",
      );
    });

    expect(initiateAttachmentUpload).toHaveBeenCalledTimes(1);
    expect(uploadAttachmentFile).not.toHaveBeenCalled();
    expect(confirmAttachmentUpload).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
  });

  it("stops when the direct storage upload fails", async () => {
    vi.mocked(uploadAttachmentFile).mockRejectedValue(new Error("Object storage upload failed."));

    const { result } = renderHook(() => useUploadAttachment(TASK_ID), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync(createTestFile())).rejects.toThrow(
        "Object storage upload failed.",
      );
    });

    expect(initiateAttachmentUpload).toHaveBeenCalledTimes(1);
    expect(uploadAttachmentFile).toHaveBeenCalledTimes(1);
    expect(confirmAttachmentUpload).not.toHaveBeenCalled();
  });

  it("handles attachment confirmation failure", async () => {
    vi.mocked(confirmAttachmentUpload).mockRejectedValue(
      new Error("Attachment validation failed."),
    );

    const { result } = renderHook(() => useUploadAttachment(TASK_ID), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync(createTestFile())).rejects.toThrow(
        "Attachment validation failed.",
      );
    });

    expect(initiateAttachmentUpload).toHaveBeenCalledTimes(1);
    expect(uploadAttachmentFile).toHaveBeenCalledTimes(1);
    expect(confirmAttachmentUpload).toHaveBeenCalledTimes(1);

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
  });

  it("does not automatically retry a failed upload", async () => {
    queryClient.setDefaultOptions({
      mutations: {
        retry: 3,
        retryDelay: 0,
      },
    });

    vi.mocked(uploadAttachmentFile).mockRejectedValue(new Error("Upload failed."));

    const { result } = renderHook(() => useUploadAttachment(TASK_ID), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync(createTestFile())).rejects.toThrow("Upload failed.");
    });

    expect(initiateAttachmentUpload).toHaveBeenCalledTimes(1);
    expect(uploadAttachmentFile).toHaveBeenCalledTimes(1);
    expect(confirmAttachmentUpload).not.toHaveBeenCalled();
  });
});
describe("useDownloadAttachment", () => {
  it("retrieves a presigned download URL", async () => {
    const { result } = renderHook(() => useDownloadAttachment(TASK_ID), { wrapper });

    await act(async () => {
      const response = await result.current.mutateAsync(ATTACHMENT_ID);

      expect(response).toEqual(downloadResponse);
    });

    expect(getAttachmentDownloadUrl).toHaveBeenCalledWith(TASK_ID, ATTACHMENT_ID);

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
  });

  it("handles download URL request failures", async () => {
    vi.mocked(getAttachmentDownloadUrl).mockRejectedValue(new Error("Attachment not found."));

    const { result } = renderHook(() => useDownloadAttachment(TASK_ID), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync(ATTACHMENT_ID)).rejects.toThrow(
        "Attachment not found.",
      );
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
  });

  it("does not invalidate attachment queries after downloading", async () => {
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useDownloadAttachment(TASK_ID), { wrapper });

    await act(async () => {
      await result.current.mutateAsync(ATTACHMENT_ID);
    });

    expect(invalidateSpy).not.toHaveBeenCalled();
  });

  it("does not automatically retry a failed download", async () => {
    queryClient.setDefaultOptions({
      mutations: {
        retry: 3,
        retryDelay: 0,
      },
    });

    vi.mocked(getAttachmentDownloadUrl).mockRejectedValue(new Error("Download failed."));

    const { result } = renderHook(() => useDownloadAttachment(TASK_ID), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync(ATTACHMENT_ID)).rejects.toThrow("Download failed.");
    });

    expect(getAttachmentDownloadUrl).toHaveBeenCalledTimes(1);
  });
});
describe("useDeleteAttachment", () => {
  it("deletes an attachment successfully", async () => {
    const { result } = renderHook(() => useDeleteAttachment(TASK_ID), { wrapper });

    await act(async () => {
      const response = await result.current.mutateAsync(ATTACHMENT_ID);

      expect(response).toEqual(deleteResponse);
    });

    expect(deleteAttachment).toHaveBeenCalledWith(TASK_ID, ATTACHMENT_ID);

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
  });

  it("handles attachment deletion failure", async () => {
    vi.mocked(deleteAttachment).mockRejectedValue(new Error("Unable to delete attachment."));

    const { result } = renderHook(() => useDeleteAttachment(TASK_ID), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync(ATTACHMENT_ID)).rejects.toThrow(
        "Unable to delete attachment.",
      );
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
  });

  it("does not automatically retry failed deletion", async () => {
    queryClient.setDefaultOptions({
      mutations: {
        retry: 3,
        retryDelay: 0,
      },
    });

    vi.mocked(deleteAttachment).mockRejectedValue(new Error("Deletion failed."));

    const { result } = renderHook(() => useDeleteAttachment(TASK_ID), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync(ATTACHMENT_ID)).rejects.toThrow("Deletion failed.");
    });

    expect(deleteAttachment).toHaveBeenCalledTimes(1);
  });
});
describe("Attachment cache invalidation", () => {
  it("invalidates the correct task after a successful upload", async () => {
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useUploadAttachment(TASK_ID), { wrapper });

    await act(async () => {
      await result.current.mutateAsync(createTestFile());
    });

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: attachmentKeys.byTask(TASK_ID),
      exact: true,
    });
  });

  it("invalidates the attachment query after a failed upload", async () => {
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    vi.mocked(uploadAttachmentFile).mockRejectedValue(new Error("Upload failed."));

    const { result } = renderHook(() => useUploadAttachment(TASK_ID), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync(createTestFile())).rejects.toThrow("Upload failed.");
    });

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: attachmentKeys.byTask(TASK_ID),
      exact: true,
    });
  });

  it("invalidates the correct task after successful deletion", async () => {
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useDeleteAttachment(TASK_ID), { wrapper });

    await act(async () => {
      await result.current.mutateAsync(ATTACHMENT_ID);
    });

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: attachmentKeys.byTask(TASK_ID),
      exact: true,
    });
  });

  it("invalidates the attachment query after failed deletion", async () => {
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    vi.mocked(deleteAttachment).mockRejectedValue(new Error("Deletion failed."));

    const { result } = renderHook(() => useDeleteAttachment(TASK_ID), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync(ATTACHMENT_ID)).rejects.toThrow("Deletion failed.");
    });

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: attachmentKeys.byTask(TASK_ID),
      exact: true,
    });
  });

  it("does not invalidate another task's attachment cache", async () => {
    const secondTaskId = 19;

    queryClient.setQueryData(attachmentKeys.byTask(TASK_ID), [listedAttachment]);

    queryClient.setQueryData(attachmentKeys.byTask(secondTaskId), []);

    const { result } = renderHook(() => useUploadAttachment(TASK_ID), { wrapper });

    await act(async () => {
      await result.current.mutateAsync(createTestFile());
    });

    expect(queryClient.getQueryState(attachmentKeys.byTask(TASK_ID))?.isInvalidated).toBe(true);

    expect(queryClient.getQueryState(attachmentKeys.byTask(secondTaskId))?.isInvalidated).toBe(
      false,
    );
  });

  it("refetches the active attachment list after uploading", async () => {
    vi.mocked(getAttachments).mockResolvedValueOnce([]).mockResolvedValueOnce([listedAttachment]);

    const { result } = renderHook(
      () => ({
        attachments: useAttachments(TASK_ID),
        upload: useUploadAttachment(TASK_ID),
      }),
      { wrapper },
    );

    await waitFor(() => {
      expect(result.current.attachments.isSuccess).toBe(true);
    });

    expect(result.current.attachments.data).toEqual([]);

    await act(async () => {
      await result.current.upload.mutateAsync(createTestFile());
    });

    await waitFor(() => {
      expect(result.current.attachments.data).toEqual([listedAttachment]);
    });

    expect(getAttachments).toHaveBeenCalledTimes(2);
  });

  it("refetches the active attachment list after deletion", async () => {
    vi.mocked(getAttachments).mockResolvedValueOnce([listedAttachment]).mockResolvedValueOnce([]);

    const { result } = renderHook(
      () => ({
        attachments: useAttachments(TASK_ID),
        remove: useDeleteAttachment(TASK_ID),
      }),
      { wrapper },
    );

    await waitFor(() => {
      expect(result.current.attachments.isSuccess).toBe(true);
    });

    expect(result.current.attachments.data).toEqual([listedAttachment]);

    await act(async () => {
      await result.current.remove.mutateAsync(ATTACHMENT_ID);
    });

    await waitFor(() => {
      expect(result.current.attachments.data).toEqual([]);
    });

    expect(getAttachments).toHaveBeenCalledTimes(2);
  });
});
