import { describe, expect, it } from "vitest";

import {
  validateAttachmentFile,
  formatAttachmentSize,
  ATTACHMENT_FILE_ACCEPT,
} from "./attachment-validation";

const MAX_FILE_SIZE = 5 * 1024 * 1024;

function createFile(filename: string, contentType: string, size = 100): File {
  return new File([new Uint8Array(size)], filename, { type: contentType });
}

describe("validateAttachmentFile", () => {
  describe("supported file types", () => {
    it.each([
      ["document.pdf", "application/pdf"],
      ["image.png", "image/png"],
      ["photo.jpg", "image/jpeg"],
      ["photo.jpeg", "image/jpeg"],
      ["image.webp", "image/webp"],
    ])("accepts %s", (filename, contentType) => {
      const file = createFile(filename, contentType);

      expect(validateAttachmentFile(file)).toEqual({
        success: true,
        data: {
          filename,
          contentType,
          size: 100,
        },
      });
    });

    it("accepts uppercase file extensions", () => {
      const file = createFile("PHOTO.JPG", "image/jpeg");

      expect(validateAttachmentFile(file).success).toBe(true);
    });
  });

  describe("unsupported file types", () => {
    it.each([
      ["document.txt", "text/plain"],
      ["program.exe", "application/octet-stream"],
      ["animation.gif", "image/gif"],
      ["video.mp4", "video/mp4"],
      ["archive.zip", "application/zip"],
      ["image.svg", "image/svg+xml"],
    ])("rejects %s", (filename, contentType) => {
      const file = createFile(filename, contentType);

      expect(validateAttachmentFile(file).success).toBe(false);
    });

    it("rejects an empty MIME type", () => {
      const file = createFile("image.png", "");

      expect(validateAttachmentFile(file).success).toBe(false);
    });
  });

  describe("file size validation", () => {
    it("rejects an empty file", () => {
      const file = createFile("image.png", "image/png", 0);

      expect(validateAttachmentFile(file).success).toBe(false);
    });

    it("accepts a one-byte file", () => {
      const file = createFile("image.png", "image/png", 1);

      expect(validateAttachmentFile(file).success).toBe(true);
    });

    it("accepts a file exactly at the maximum size", () => {
      const file = createFile("image.png", "image/png", MAX_FILE_SIZE);

      expect(validateAttachmentFile(file).success).toBe(true);
    });

    it("rejects a file one byte above the maximum size", () => {
      const file = createFile("image.png", "image/png", MAX_FILE_SIZE + 1);

      expect(validateAttachmentFile(file).success).toBe(false);
    });

    it("rejects a 6 MiB file", () => {
      const file = createFile("image.png", "image/png", 6 * 1024 * 1024);

      expect(validateAttachmentFile(file).success).toBe(false);
    });

    it("supports a custom maximum file size", () => {
      const file = createFile("image.png", "image/png", 101);

      expect(validateAttachmentFile(file, 100).success).toBe(false);
      expect(validateAttachmentFile(file, 101).success).toBe(true);
    });
  });

  describe("filename validation", () => {
    it.each([
      "",
      "image",
      ".png",
      "../image.png",
      "folder/image.png",
      "folder\\image.png",
      " image.png",
      "image.png ",
      "image\n.png",
      "image\u0000.png",
      `${"a".repeat(252)}.png`,
    ])("rejects invalid filename %j", (filename) => {
      const file = createFile(filename, "image/png");

      expect(validateAttachmentFile(file).success).toBe(false);
    });

    it("accepts a filename containing spaces", () => {
      const file = createFile("my task screenshot.png", "image/png");

      expect(validateAttachmentFile(file).success).toBe(true);
    });

    it("accepts a filename containing multiple dots", () => {
      const file = createFile("screenshot.final.png", "image/png");

      expect(validateAttachmentFile(file).success).toBe(true);
    });

    it("accepts a filename exactly 255 characters long", () => {
      const file = createFile(`${"a".repeat(251)}.png`, "image/png");

      expect(validateAttachmentFile(file).success).toBe(true);
    });
  });

  describe("extension and MIME type matching", () => {
    it.each([
      ["image.jpg", "image/png"],
      ["image.png", "image/jpeg"],
      ["document.pdf", "image/png"],
      ["image.webp", "application/pdf"],
      ["program.exe", "image/png"],
    ])("rejects mismatched file %s with type %s", (filename, contentType) => {
      const file = createFile(filename, contentType);

      expect(validateAttachmentFile(file).success).toBe(false);
    });
  });
});

describe("formatAttachmentSize", () => {
  it.each([
    [0, "0 B"],
    [100, "100 B"],
    [1023, "1023 B"],
    [1024, "1.0 KiB"],
    [1536, "1.5 KiB"],
    [2048, "2.0 KiB"],
    [1024 * 1024, "1.00 MiB"],
    [5 * 1024 * 1024, "5.00 MiB"],
  ])("formats %s bytes as %s", (size, expected) => {
    expect(formatAttachmentSize(size)).toBe(expected);
  });

  it.each([-1, NaN, Infinity, -Infinity])("handles invalid size %s", (size) => {
    expect(formatAttachmentSize(size)).toBe("Unknown size");
  });
});

describe("ATTACHMENT_FILE_ACCEPT", () => {
  it("contains all supported file extensions", () => {
    expect(ATTACHMENT_FILE_ACCEPT).toBe(".pdf,.png,.jpg,.jpeg,.webp");
  });
});
