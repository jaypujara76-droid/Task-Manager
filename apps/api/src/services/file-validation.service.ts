import { env } from "../config/env.js";

export const ALLOWED_FILE_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export type AllowedFileType = (typeof ALLOWED_FILE_TYPES)[number];

const ALLOWED_EXTENSIONS: Record<AllowedFileType, readonly string[]> = {
  "application/pdf": [".pdf"],
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/webp": [".webp"],
};

// Check whether the declared MIME type is supported.
export function isAllowedFileType(contentType: string): contentType is AllowedFileType {
  return ALLOWED_FILE_TYPES.some((type) => type === contentType);
}

// Validate the file size.
export function isValidFileSize(size: number): boolean {
  return Number.isSafeInteger(size) && size > 0 && size <= env.UPLOAD_MAX_SIZE_BYTES;
}

// Validate the original filename and extension.
export function isValidFilename(filename: string, contentType: AllowedFileType): boolean {
  if (filename.trim() !== filename || filename.length === 0 || filename.length > 255) {
    return false;
  }

  // Reject path separators and control characters.
  // Reject control characters.
  const hasControlCharacters = Array.from(filename).some((character) => {
    const code = character.charCodeAt(0);

    return code <= 31 || code === 127;
  });

  // Reject path separators and control characters.
  if (filename.includes("/") || filename.includes("\\") || hasControlCharacters) {
    return false;
  }
  const extensionIndex = filename.lastIndexOf(".");

  if (extensionIndex <= 0) {
    return false;
  }

  const extension = filename.slice(extensionIndex).toLowerCase();

  return ALLOWED_EXTENSIONS[contentType].includes(extension);
}

// Compare bytes against a known file signature.
function matchesSignature(bytes: Uint8Array, signature: readonly number[], offset = 0): boolean {
  if (bytes.length < offset + signature.length) {
    return false;
  }

  return signature.every((value, index) => bytes[offset + index] === value);
}

// Identify a supported file format using its signature.
export function detectFileType(bytes: Uint8Array): AllowedFileType | null {
  // PDF: %PDF-
  if (matchesSignature(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    return "application/pdf";
  }

  // PNG signature.
  if (matchesSignature(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return "image/png";
  }

  // JPEG signature.
  if (matchesSignature(bytes, [0xff, 0xd8, 0xff])) {
    return "image/jpeg";
  }

  // WebP: RIFF at offset 0 and WEBP at offset 8.
  if (
    matchesSignature(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    matchesSignature(bytes, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return "image/webp";
  }

  return null;
}

// Check whether the actual signature matches
// the declared MIME type.
export function isMatchingFileType(bytes: Uint8Array, contentType: string): boolean {
  return isAllowedFileType(contentType) && detectFileType(bytes) === contentType;
}
