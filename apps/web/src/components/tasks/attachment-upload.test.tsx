import { beforeEach, describe, expect, it, vi } from "vitest";

import { render, screen, waitFor } from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import { AttachmentUpload } from "./attachment-upload";

const TASK_ID = 18;

const mocks = vi.hoisted(() => ({
  useUploadAttachment: vi.fn(),
  mutateAsync: vi.fn(),
  reset: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("@/hooks/use-attachments", () => ({
  useUploadAttachment: mocks.useUploadAttachment,
}));

vi.mock("sonner", () => ({
  toast: {
    success: mocks.toastSuccess,
    error: mocks.toastError,
  },
}));

function createFile(filename = "test.png", contentType = "image/png", size = 100): File {
  return new File([new Uint8Array(size)], filename, { type: contentType });
}

function getFileInput(): HTMLInputElement {
  return screen.getByLabelText(/select a file/i) as HTMLInputElement;
}

function getUploadButton() {
  return screen.getByRole("button", {
    name: /^upload file$/i,
  });
}

beforeEach(() => {
  vi.resetAllMocks();

  mocks.useUploadAttachment.mockReturnValue({
    mutateAsync: mocks.mutateAsync,
    reset: mocks.reset,
    isPending: false,
  });

  mocks.mutateAsync.mockResolvedValue(undefined);
});
describe("AttachmentUpload rendering", () => {
  it("renders the attachment upload component", () => {
    render(<AttachmentUpload taskId={TASK_ID} />);

    expect(
      screen.getByRole("heading", {
        name: /upload attachment/i,
      }),
    ).toBeInTheDocument();

    expect(getFileInput()).toBeInTheDocument();

    expect(getUploadButton()).toBeInTheDocument();
  });

  it("passes the correct task ID to the upload hook", () => {
    render(<AttachmentUpload taskId={TASK_ID} />);

    expect(mocks.useUploadAttachment).toHaveBeenCalledWith(TASK_ID);
  });

  it("displays the supported file types and size limit", () => {
    render(<AttachmentUpload taskId={TASK_ID} />);

    expect(screen.getByText("PDF, PNG, JPEG or WEBP. Maximum size: 5 MiB.")).toBeInTheDocument();

    expect(getFileInput()).toHaveAttribute("accept", ".pdf,.png,.jpg,.jpeg,.webp");
  });

  it("disables uploading when no file is selected", () => {
    render(<AttachmentUpload taskId={TASK_ID} />);

    expect(getUploadButton()).toBeDisabled();

    expect(getFileInput()).toBeEnabled();

    expect(screen.queryByRole("button", { name: /^clear$/i })).not.toBeInTheDocument();
  });
});
describe("AttachmentUpload file selection", () => {
  it.each([
    ["document.pdf", "application/pdf"],
    ["image.png", "image/png"],
    ["photo.jpg", "image/jpeg"],
    ["photo.jpeg", "image/jpeg"],
    ["image.webp", "image/webp"],
  ])("accepts a supported file: %s", async (filename, type) => {
    const user = userEvent.setup();

    const file = createFile(filename, type);

    render(<AttachmentUpload taskId={TASK_ID} />);

    await user.upload(getFileInput(), file);

    expect(getFileInput().files?.[0]).toBe(file);

    expect(screen.getByText(filename)).toBeInTheDocument();

    expect(screen.getByText("100 B")).toBeInTheDocument();

    expect(getUploadButton()).toBeEnabled();

    expect(getFileInput()).toHaveAttribute("aria-invalid", "false");
  });

  it("displays the selected file size in KiB", async () => {
    const user = userEvent.setup();

    const file = createFile("image.png", "image/png", 2048);

    render(<AttachmentUpload taskId={TASK_ID} />);

    await user.upload(getFileInput(), file);

    expect(screen.getByText("2.0 KiB")).toBeInTheDocument();
  });

  it("clears the selected file", async () => {
    const user = userEvent.setup();

    render(<AttachmentUpload taskId={TASK_ID} />);

    await user.upload(getFileInput(), createFile());

    await user.click(screen.getByRole("button", { name: /^clear$/i }));

    expect(getFileInput()).toHaveValue("");

    expect(getFileInput().files).toHaveLength(0);

    expect(screen.queryByText("test.png")).not.toBeInTheDocument();

    expect(getUploadButton()).toBeDisabled();
  });
});
describe("AttachmentUpload validation", () => {
  it("rejects unsupported file types", async () => {
    const user = userEvent.setup({
      applyAccept: false,
    });

    const file = createFile("document.txt", "text/plain");

    render(<AttachmentUpload taskId={TASK_ID} />);

    await user.upload(getFileInput(), file);

    expect(screen.getByRole("alert")).not.toBeEmptyDOMElement();

    expect(getFileInput()).toHaveAttribute("aria-invalid", "true");

    expect(getFileInput()).toHaveValue("");

    expect(getUploadButton()).toBeDisabled();

    expect(mocks.mutateAsync).not.toHaveBeenCalled();
  });

  it("rejects files larger than 5 MiB", async () => {
    const user = userEvent.setup();

    const file = createFile("large.png", "image/png", 6 * 1024 * 1024);

    render(<AttachmentUpload taskId={TASK_ID} />);

    await user.upload(getFileInput(), file);

    expect(screen.getByRole("alert")).not.toBeEmptyDOMElement();

    expect(getFileInput()).toHaveValue("");

    expect(getUploadButton()).toBeDisabled();

    expect(mocks.mutateAsync).not.toHaveBeenCalled();
  });

  it("rejects an empty file", async () => {
    const user = userEvent.setup();

    const file = createFile("empty.png", "image/png", 0);

    render(<AttachmentUpload taskId={TASK_ID} />);

    await user.upload(getFileInput(), file);

    expect(screen.getByRole("alert")).not.toBeEmptyDOMElement();

    expect(getUploadButton()).toBeDisabled();
  });

  it("rejects a mismatched extension and MIME type", async () => {
    const user = userEvent.setup();

    const file = createFile("image.png", "image/jpeg");

    render(<AttachmentUpload taskId={TASK_ID} />);

    await user.upload(getFileInput(), file);

    expect(screen.getByRole("alert")).not.toBeEmptyDOMElement();

    expect(getUploadButton()).toBeDisabled();
  });

  it("clears the validation error when a valid file is selected", async () => {
    const user = userEvent.setup({
      applyAccept: false,
    });

    render(<AttachmentUpload taskId={TASK_ID} />);

    await user.upload(getFileInput(), createFile("invalid.txt", "text/plain"));

    expect(screen.getByRole("alert")).toBeInTheDocument();

    await user.upload(getFileInput(), createFile());

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    expect(getFileInput()).toHaveAttribute("aria-invalid", "false");

    expect(getUploadButton()).toBeEnabled();
  });
});
describe("AttachmentUpload operations", () => {
  it("uploads the selected file successfully", async () => {
    const user = userEvent.setup();

    const file = createFile();

    render(<AttachmentUpload taskId={TASK_ID} />);

    await user.upload(getFileInput(), file);

    await user.click(getUploadButton());

    await waitFor(() => {
      expect(mocks.toastSuccess).toHaveBeenCalledWith("Attachment uploaded successfully.");
    });

    expect(mocks.mutateAsync).toHaveBeenCalledTimes(1);

    expect(mocks.mutateAsync).toHaveBeenCalledWith(file);

    expect(mocks.reset).toHaveBeenCalledTimes(1);

    expect(mocks.toastError).not.toHaveBeenCalled();
  });

  it("resets the file selection after a successful upload", async () => {
    const user = userEvent.setup();

    render(<AttachmentUpload taskId={TASK_ID} />);

    await user.upload(getFileInput(), createFile());

    await user.click(getUploadButton());

    await waitFor(() => {
      expect(getFileInput()).toHaveValue("");

      expect(getUploadButton()).toBeDisabled();
    });

    expect(screen.queryByText("test.png")).not.toBeInTheDocument();

    expect(screen.queryByRole("button", { name: /^clear$/i })).not.toBeInTheDocument();
  });

  it("displays an upload failure notification", async () => {
    const user = userEvent.setup();

    mocks.mutateAsync.mockRejectedValue(new Error("Object storage upload failed."));

    render(<AttachmentUpload taskId={TASK_ID} />);

    await user.upload(getFileInput(), createFile());

    await user.click(getUploadButton());

    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalledWith("Object storage upload failed.");
    });

    expect(mocks.toastSuccess).not.toHaveBeenCalled();

    expect(mocks.reset).toHaveBeenCalledTimes(1);
  });

  it("preserves the selected file when uploading fails", async () => {
    const user = userEvent.setup();

    const file = createFile();

    mocks.mutateAsync.mockRejectedValue(new Error("Upload failed."));

    render(<AttachmentUpload taskId={TASK_ID} />);

    await user.upload(getFileInput(), file);

    await user.click(getUploadButton());

    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalled();
    });

    expect(getFileInput().files?.[0]).toBe(file);

    expect(screen.getByText("test.png")).toBeInTheDocument();

    expect(getUploadButton()).toBeEnabled();
  });

  it("displays a fallback message for unknown upload errors", async () => {
    const user = userEvent.setup();

    mocks.mutateAsync.mockRejectedValue("Unknown error");

    render(<AttachmentUpload taskId={TASK_ID} />);

    await user.upload(getFileInput(), createFile());

    await user.click(getUploadButton());

    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalledWith("Unable to upload attachment.");
    });

    expect(mocks.reset).toHaveBeenCalledTimes(1);
  });

  it("does not upload when no file is selected", async () => {
    const user = userEvent.setup();

    render(<AttachmentUpload taskId={TASK_ID} />);

    await user.click(getUploadButton());

    expect(mocks.mutateAsync).not.toHaveBeenCalled();
  });
});
describe("AttachmentUpload loading state", () => {
  it("displays the uploading status", () => {
    mocks.useUploadAttachment.mockReturnValue({
      mutateAsync: mocks.mutateAsync,
      reset: mocks.reset,
      isPending: true,
    });

    render(<AttachmentUpload taskId={TASK_ID} />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Uploading and verifying your file. Please wait.",
    );

    expect(
      screen.getByRole("button", {
        name: /^uploading\.\.\.$/i,
      }),
    ).toBeDisabled();

    expect(getFileInput()).toBeDisabled();
  });

  it("disables all file controls while uploading", async () => {
    const user = userEvent.setup();

    const { rerender } = render(<AttachmentUpload taskId={TASK_ID} />);

    await user.upload(getFileInput(), createFile());

    mocks.useUploadAttachment.mockReturnValue({
      mutateAsync: mocks.mutateAsync,
      reset: mocks.reset,
      isPending: true,
    });

    rerender(<AttachmentUpload taskId={TASK_ID} />);

    expect(getFileInput()).toBeDisabled();

    expect(
      screen.getByRole("button", {
        name: /^uploading\.\.\.$/i,
      }),
    ).toBeDisabled();

    expect(
      screen.getByRole("button", {
        name: /^clear$/i,
      }),
    ).toBeDisabled();

    expect(screen.getByText("test.png")).toBeInTheDocument();
  });
});
