import { describe, expect, it, vi } from "vitest";

import {
  isAllowedFileType,
  isValidFileSize,
  isValidFilename,
  detectFileType,
  isMatchingFileType,
} from "../services/file-validation.service.js";

vi.mock("../config/env.js", () => ({
  env: {
    UPLOAD_MAX_SIZE_BYTES: 5242880,
  },
}));

const MAX_FILE_SIZE = 5242880;

const PDF_HEADER = Uint8Array.from([0x25, 0x50, 0x44, 0x46, 0x2d]);

const PNG_HEADER = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const JPEG_HEADER = Uint8Array.from([0xff, 0xd8, 0xff]);

const WEBP_HEADER = Uint8Array.from([
  0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);

describe("File validation service", () => {
  describe("isAllowedFileType", () => {
    it.each(["application/pdf", "image/png", "image/jpeg", "image/webp"])(
      "accepts supported MIME type: %s",
      (type) => {
        expect(isAllowedFileType(type)).toBe(true);
      },
    );

    it.each(["application/zip", "application/x-msdownload", "image/svg+xml", "text/plain", ""])(
      "rejects unsupported MIME type: %s",
      (type) => {
        expect(isAllowedFileType(type)).toBe(false);
      },
    );
  });

  describe("isValidFileSize", () => {
    it("accepts a valid file size", () => {
      expect(isValidFileSize(1024)).toBe(true);
    });

    it("accepts the minimum file size", () => {
      expect(isValidFileSize(1)).toBe(true);
    });

    it("accepts the maximum allowed file size", () => {
      expect(isValidFileSize(MAX_FILE_SIZE)).toBe(true);
    });

    it("rejects a file exceeding the size limit", () => {
      expect(isValidFileSize(MAX_FILE_SIZE + 1)).toBe(false);
    });

    it.each([0, -1, 10.5, NaN, Infinity, -Infinity])("rejects invalid file size: %s", (size) => {
      expect(isValidFileSize(size)).toBe(false);
    });
  });

  describe("isValidFilename", () => {
    it("accepts a valid PDF filename", () => {
      expect(isValidFilename("report.pdf", "application/pdf")).toBe(true);
    });

    it("accepts a valid PNG filename", () => {
      expect(isValidFilename("photo.png", "image/png")).toBe(true);
    });

    it("accepts both JPEG extensions", () => {
      expect(isValidFilename("photo.jpg", "image/jpeg")).toBe(true);

      expect(isValidFilename("photo.jpeg", "image/jpeg")).toBe(true);
    });

    it("accepts a valid WebP filename", () => {
      expect(isValidFilename("photo.webp", "image/webp")).toBe(true);
    });

    it("accepts uppercase extensions", () => {
      expect(isValidFilename("REPORT.PDF", "application/pdf")).toBe(true);
    });

    it("rejects an incorrect extension", () => {
      expect(isValidFilename("report.exe", "application/pdf")).toBe(false);
    });

    it("rejects a mismatched extension and MIME type", () => {
      expect(isValidFilename("photo.png", "application/pdf")).toBe(false);
    });

    it.each([
      "",
      "report",
      ".pdf",
      " report.pdf",
      "report.pdf ",
      "../report.pdf",
      "..\\report.pdf",
      "folder/report.pdf",
      "folder\\report.pdf",
      "report\n.pdf",
      "report\r.pdf",
      "report\t.pdf",
      "report\u0000.pdf",
      "report\u007f.pdf",
    ])("rejects invalid filename: %j", (filename) => {
      expect(isValidFilename(filename, "application/pdf")).toBe(false);
    });

    it("accepts a filename with exactly 255 characters", () => {
      const filename = "a".repeat(251) + ".pdf";

      expect(isValidFilename(filename, "application/pdf")).toBe(true);
    });

    it("rejects a filename exceeding 255 characters", () => {
      const filename = "a".repeat(252) + ".pdf";

      expect(isValidFilename(filename, "application/pdf")).toBe(false);
    });
  });

  describe("detectFileType", () => {
    it("detects PDF signatures", () => {
      expect(detectFileType(PDF_HEADER)).toBe("application/pdf");
    });

    it("detects PNG signatures", () => {
      expect(detectFileType(PNG_HEADER)).toBe("image/png");
    });

    it("detects JPEG signatures", () => {
      expect(detectFileType(JPEG_HEADER)).toBe("image/jpeg");
    });

    it("detects WebP signatures", () => {
      expect(detectFileType(WEBP_HEADER)).toBe("image/webp");
    });

    it("rejects unknown signatures", () => {
      expect(detectFileType(Uint8Array.from([0x01, 0x02, 0x03]))).toBeNull();
    });

    it("rejects empty file headers", () => {
      expect(detectFileType(new Uint8Array())).toBeNull();
    });

    it("rejects incomplete signatures", () => {
      expect(detectFileType(PNG_HEADER.slice(0, 4))).toBeNull();
    });

    it("rejects RIFF files without a WEBP identifier", () => {
      const header = Uint8Array.from([
        0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x41, 0x56, 0x45,
      ]);

      expect(detectFileType(header)).toBeNull();
    });
  });

  describe("isMatchingFileType", () => {
    it("accepts matching PDF content", () => {
      expect(isMatchingFileType(PDF_HEADER, "application/pdf")).toBe(true);
    });

    it("accepts matching PNG content", () => {
      expect(isMatchingFileType(PNG_HEADER, "image/png")).toBe(true);
    });

    it("accepts matching JPEG content", () => {
      expect(isMatchingFileType(JPEG_HEADER, "image/jpeg")).toBe(true);
    });

    it("accepts matching WebP content", () => {
      expect(isMatchingFileType(WEBP_HEADER, "image/webp")).toBe(true);
    });

    it("rejects a mismatched file signature", () => {
      expect(isMatchingFileType(PDF_HEADER, "image/png")).toBe(false);
    });

    it("rejects unsupported declared MIME types", () => {
      expect(isMatchingFileType(PDF_HEADER, "application/zip")).toBe(false);
    });

    it("rejects unknown file content", () => {
      expect(isMatchingFileType(Uint8Array.from([0x01, 0x02]), "application/pdf")).toBe(false);
    });
  });
});
