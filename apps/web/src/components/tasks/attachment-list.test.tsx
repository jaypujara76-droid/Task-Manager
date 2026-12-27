import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { render, screen, waitFor } from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import type { ListedAttachment } from "@task-manager/shared";

import { AttachmentList } from "./attachment-list";

const TASK_ID = 18;

const ATTACHMENT_ID = "65276fd3-38de-4200-9074-bef9818aea82";

const DOWNLOAD_URL = "http://127.0.0.1:8333/task-attachments/test.png?signature=test";

const mocks = vi.hoisted(() => ({
  useAttachments: vi.fn(),
  useDownloadAttachment: vi.fn(),
  useDeleteAttachment: vi.fn(),

  refetch: vi.fn(),

  downloadMutateAsync: vi.fn(),
  downloadReset: vi.fn(),

  deleteMutateAsync: vi.fn(),
  deleteReset: vi.fn(),

  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("@/hooks/use-attachments", () => ({
  useAttachments: mocks.useAttachments,
  useDownloadAttachment: mocks.useDownloadAttachment,
  useDeleteAttachment: mocks.useDeleteAttachment,
}));

vi.mock("sonner", () => ({
  toast: {
    success: mocks.toastSuccess,
    error: mocks.toastError,
  },
}));

const attachment: ListedAttachment = {
  id: ATTACHMENT_ID,
  taskId: TASK_ID,
  filename: "test.png",
  contentType: "image/png",
  size: 2048,
  status: "READY",
  uploadedById: 3,
  createdAt: "2026-12-27T10:00:00.000Z",
  updatedAt: "2026-12-27T10:01:00.000Z",
};

const secondAttachment: ListedAttachment = {
  ...attachment,
  id: "79276fd3-38de-4200-9074-bef9818aea82",
  filename: "report.pdf",
  contentType: "application/pdf",
  size: 1024,
};

const downloadResponse = {
  attachmentId: ATTACHMENT_ID,
  filename: attachment.filename,
  downloadUrl: DOWNLOAD_URL,
  expiresIn: 300,
};

function mockQuery(overrides = {}) {
  mocks.useAttachments.mockReturnValue({
    data: [attachment],
    isPending: false,
    isError: false,
    isFetching: false,
    error: null,
    refetch: mocks.refetch,
    ...overrides,
  });
}

function getDownloadButton() {
  return screen.getByRole("button", {
    name: "Download test.png",
  });
}

function getDeleteButton() {
  return screen.getByRole("button", {
    name: "Delete test.png",
  });
}

beforeEach(() => {
  vi.resetAllMocks();

  mockQuery();

  mocks.refetch.mockResolvedValue(undefined);

  mocks.useDownloadAttachment.mockReturnValue({
    mutateAsync: mocks.downloadMutateAsync,
    reset: mocks.downloadReset,
  });

  mocks.useDeleteAttachment.mockReturnValue({
    mutateAsync: mocks.deleteMutateAsync,
    reset: mocks.deleteReset,
  });

  mocks.downloadMutateAsync.mockResolvedValue(downloadResponse);

  mocks.deleteMutateAsync.mockResolvedValue({
    message: "Attachment deleted successfully.",
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
describe("AttachmentList rendering", () => {
  it("passes the correct task ID to all attachment hooks", () => {
    render(<AttachmentList taskId={TASK_ID} />);

    expect(mocks.useAttachments).toHaveBeenCalledWith(TASK_ID);

    expect(mocks.useDownloadAttachment).toHaveBeenCalledWith(TASK_ID);

    expect(mocks.useDeleteAttachment).toHaveBeenCalledWith(TASK_ID);
  });

  it("displays the loading state", () => {
    mockQuery({
      isPending: true,
      data: undefined,
    });

    render(<AttachmentList taskId={TASK_ID} />);

    expect(screen.getByRole("status")).toHaveTextContent("Loading attachments...");
  });

  it("displays an empty attachment list", () => {
    mockQuery({ data: [] });

    render(<AttachmentList taskId={TASK_ID} />);

    expect(
      screen.getByRole("heading", {
        name: "Attached files (0)",
      }),
    ).toBeInTheDocument();

    expect(screen.getByText("No attachments yet.")).toBeInTheDocument();
  });

  it("handles undefined attachment data", () => {
    mockQuery({ data: undefined });

    render(<AttachmentList taskId={TASK_ID} />);

    expect(screen.getByText("No attachments yet.")).toBeInTheDocument();
  });

  it("displays attachment metadata", () => {
    render(<AttachmentList taskId={TASK_ID} />);

    expect(screen.getByText("test.png")).toBeInTheDocument();

    expect(screen.getByText(/2\.0 KiB/)).toBeInTheDocument();

    expect(screen.getByText(/image\/png/)).toBeInTheDocument();

    expect(
      screen.getByText(`Uploaded ${new Date(attachment.createdAt).toLocaleDateString()}`),
    ).toBeInTheDocument();

    expect(getDownloadButton()).toBeEnabled();
    expect(getDeleteButton()).toBeEnabled();
  });

  it("displays multiple attachments", () => {
    mockQuery({
      data: [attachment, secondAttachment],
    });

    render(<AttachmentList taskId={TASK_ID} />);

    expect(
      screen.getByRole("heading", {
        name: "Attached files (2)",
      }),
    ).toBeInTheDocument();

    expect(screen.getAllByRole("listitem")).toHaveLength(2);

    expect(screen.getByText("test.png")).toBeInTheDocument();

    expect(screen.getByText("report.pdf")).toBeInTheDocument();
  });
});

describe("AttachmentList query errors", () => {
  it("displays an attachment query error", () => {
    mockQuery({
      isError: true,
      error: new Error("Unable to fetch attachments."),
    });

    render(<AttachmentList taskId={TASK_ID} />);

    expect(screen.getByRole("alert")).toHaveTextContent("Unable to fetch attachments.");
  });

  it("displays a fallback message for unknown errors", () => {
    mockQuery({
      isError: true,
      error: "Unknown error",
    });

    render(<AttachmentList taskId={TASK_ID} />);

    expect(screen.getByRole("alert")).toHaveTextContent("Unable to load attachments.");
  });

  it("retries a failed attachment query", async () => {
    const user = userEvent.setup();

    mockQuery({
      isError: true,
      error: new Error("Request failed."),
    });

    render(<AttachmentList taskId={TASK_ID} />);

    await user.click(screen.getByRole("button", { name: "Retry" }));

    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });

  it("disables the retry button while fetching", () => {
    mockQuery({
      isError: true,
      isFetching: true,
      error: new Error("Request failed."),
    });

    render(<AttachmentList taskId={TASK_ID} />);

    expect(screen.getByRole("button", { name: "Retry" })).toBeDisabled();
  });
});
describe("AttachmentList downloads", () => {
  it("downloads an attachment successfully", async () => {
    const user = userEvent.setup();

    const blob = new Blob(["test file content"], { type: "image/png" });

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      blob: vi.fn().mockResolvedValue(blob),
    });

    vi.stubGlobal("fetch", fetchMock);

    const createObjectURL = vi.fn().mockReturnValue("blob:http://localhost/test-file");

    const revokeObjectURL = vi.fn();

    class MockURL extends URL {
      static createObjectURL = createObjectURL;
      static revokeObjectURL = revokeObjectURL;
    }

    vi.stubGlobal("URL", MockURL);

    let downloadedFilename = "";

    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloadedFilename = this.download;
    });

    render(<AttachmentList taskId={TASK_ID} />);

    await user.click(getDownloadButton());

    await waitFor(() => {
      expect(mocks.toastSuccess).toHaveBeenCalledWith("Attachment download started.");
    });

    expect(mocks.downloadMutateAsync).toHaveBeenCalledWith(ATTACHMENT_ID);

    expect(fetchMock).toHaveBeenCalledWith(DOWNLOAD_URL, {
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      cache: "no-store",
    });

    expect(createObjectURL).toHaveBeenCalledWith(blob);

    expect(clickSpy).toHaveBeenCalledTimes(1);

    expect(downloadedFilename).toBe("test.png");

    expect(mocks.downloadReset).toHaveBeenCalledTimes(1);

    expect(mocks.toastError).not.toHaveBeenCalled();

    await waitFor(
      () => {
        expect(revokeObjectURL).toHaveBeenCalledWith("blob:http://localhost/test-file");
      },
      { timeout: 2000 },
    );
  });

  it("handles a download URL request failure", async () => {
    const user = userEvent.setup();

    mocks.downloadMutateAsync.mockRejectedValue(new Error("Attachment not found."));

    render(<AttachmentList taskId={TASK_ID} />);

    await user.click(getDownloadButton());

    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalledWith("Attachment not found.");
    });

    expect(mocks.downloadReset).toHaveBeenCalledTimes(1);

    expect(getDownloadButton()).toBeEnabled();
  });

  it.each([
    "http://storage.example.com/test.png",
    "ftp://storage.example.com/test.png",
    "https://user:password@storage.example.com/test.png",
    "http://localhost.evil.example/test.png",
  ])("rejects an unsafe download URL: %s", async (url) => {
    const user = userEvent.setup();

    const fetchMock = vi.fn();

    vi.stubGlobal("fetch", fetchMock);

    mocks.downloadMutateAsync.mockResolvedValue({
      ...downloadResponse,
      downloadUrl: url,
    });

    render(<AttachmentList taskId={TASK_ID} />);

    await user.click(getDownloadButton());

    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalledWith("Invalid attachment download URL.");
    });

    expect(fetchMock).not.toHaveBeenCalled();

    expect(mocks.downloadReset).toHaveBeenCalledTimes(1);
  });

  it("handles an unsuccessful storage response", async () => {
    const user = userEvent.setup();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 403,
      }),
    );

    render(<AttachmentList taskId={TASK_ID} />);

    await user.click(getDownloadButton());

    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalledWith("Download failed with status 403.");
    });

    expect(mocks.downloadReset).toHaveBeenCalledTimes(1);
  });

  it("handles a storage network failure", async () => {
    const user = userEvent.setup();

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Network failure.")));

    render(<AttachmentList taskId={TASK_ID} />);

    await user.click(getDownloadButton());

    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalledWith("Network failure.");
    });

    expect(mocks.downloadReset).toHaveBeenCalledTimes(1);
  });

  it("displays a fallback message for unknown download errors", async () => {
    const user = userEvent.setup();

    mocks.downloadMutateAsync.mockRejectedValue("Unknown error");

    render(<AttachmentList taskId={TASK_ID} />);

    await user.click(getDownloadButton());

    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalledWith("Unable to download attachment.");
    });
  });
});
describe("AttachmentList deletion", () => {
  it("requests confirmation before deleting an attachment", async () => {
    const user = userEvent.setup();

    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);

    render(<AttachmentList taskId={TASK_ID} />);

    await user.click(getDeleteButton());

    expect(confirmSpy).toHaveBeenCalledWith('Are you sure you want to delete "test.png"?');
  });

  it("does not delete when confirmation is cancelled", async () => {
    const user = userEvent.setup();

    vi.spyOn(window, "confirm").mockReturnValue(false);

    render(<AttachmentList taskId={TASK_ID} />);

    await user.click(getDeleteButton());

    expect(mocks.deleteMutateAsync).not.toHaveBeenCalled();

    expect(mocks.toastSuccess).not.toHaveBeenCalled();

    expect(screen.getByText("test.png")).toBeInTheDocument();
  });

  it("deletes an attachment when confirmed", async () => {
    const user = userEvent.setup();

    vi.spyOn(window, "confirm").mockReturnValue(true);

    render(<AttachmentList taskId={TASK_ID} />);

    await user.click(getDeleteButton());

    await waitFor(() => {
      expect(mocks.toastSuccess).toHaveBeenCalledWith("Attachment deleted successfully.");
    });

    expect(mocks.deleteMutateAsync).toHaveBeenCalledWith(ATTACHMENT_ID);

    expect(mocks.deleteMutateAsync).toHaveBeenCalledTimes(1);

    expect(mocks.deleteReset).toHaveBeenCalledTimes(1);
  });

  it("handles attachment deletion failures", async () => {
    const user = userEvent.setup();

    vi.spyOn(window, "confirm").mockReturnValue(true);

    mocks.deleteMutateAsync.mockRejectedValue(new Error("Deletion failed."));

    render(<AttachmentList taskId={TASK_ID} />);

    await user.click(getDeleteButton());

    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalledWith("Deletion failed.");
    });

    expect(mocks.toastSuccess).not.toHaveBeenCalled();

    expect(mocks.deleteReset).toHaveBeenCalledTimes(1);

    expect(getDeleteButton()).toBeEnabled();
  });

  it("displays a fallback message for unknown deletion errors", async () => {
    const user = userEvent.setup();

    vi.spyOn(window, "confirm").mockReturnValue(true);

    mocks.deleteMutateAsync.mockRejectedValue("Unknown error");

    render(<AttachmentList taskId={TASK_ID} />);

    await user.click(getDeleteButton());

    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalledWith("Unable to delete attachment.");
    });
  });

  it("updates the list when attachment query data changes", () => {
    const { rerender } = render(<AttachmentList taskId={TASK_ID} />);

    expect(screen.getByText("test.png")).toBeInTheDocument();

    mockQuery({ data: [] });

    rerender(<AttachmentList taskId={TASK_ID} />);

    expect(screen.queryByText("test.png")).not.toBeInTheDocument();

    expect(screen.getByText("No attachments yet.")).toBeInTheDocument();
  });
});
describe("AttachmentList busy states", () => {
  it("disables attachment actions while downloading", async () => {
    const user = userEvent.setup();

    let rejectDownload!: (reason: Error) => void;

    mocks.downloadMutateAsync.mockReturnValue(
      new Promise((_resolve, reject) => {
        rejectDownload = reject;
      }),
    );

    mockQuery({
      data: [attachment, secondAttachment],
    });

    render(<AttachmentList taskId={TASK_ID} />);

    await user.click(getDownloadButton());

    try {
      expect(getDownloadButton()).toHaveTextContent("Downloading...");

      expect(getDownloadButton()).toBeDisabled();

      expect(getDeleteButton()).toBeDisabled();

      expect(
        screen.getByRole("button", {
          name: "Download report.pdf",
        }),
      ).toBeDisabled();

      expect(
        screen.getByRole("button", {
          name: "Delete report.pdf",
        }),
      ).toBeDisabled();
    } finally {
      rejectDownload(new Error("Test download stopped."));
    }

    await waitFor(() => {
      expect(getDownloadButton()).toBeEnabled();
      expect(getDeleteButton()).toBeEnabled();
    });
  });

  it("disables attachment actions while deleting", async () => {
    const user = userEvent.setup();

    vi.spyOn(window, "confirm").mockReturnValue(true);

    let resolveDelete!: (value: { message: string }) => void;

    mocks.deleteMutateAsync.mockReturnValue(
      new Promise((resolve) => {
        resolveDelete = resolve;
      }),
    );

    mockQuery({
      data: [attachment, secondAttachment],
    });

    render(<AttachmentList taskId={TASK_ID} />);

    await user.click(getDeleteButton());

    try {
      expect(getDeleteButton()).toHaveTextContent("Deleting...");

      expect(getDeleteButton()).toBeDisabled();

      expect(getDownloadButton()).toBeDisabled();

      expect(
        screen.getByRole("button", {
          name: "Delete report.pdf",
        }),
      ).toBeDisabled();

      expect(
        screen.getByRole("button", {
          name: "Download report.pdf",
        }),
      ).toBeDisabled();
    } finally {
      resolveDelete({
        message: "Attachment deleted successfully.",
      });
    }

    await waitFor(() => {
      expect(getDeleteButton()).toBeEnabled();
      expect(getDownloadButton()).toBeEnabled();
    });
  });
});
