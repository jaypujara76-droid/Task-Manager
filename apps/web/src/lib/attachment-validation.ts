import {
  attachmentContentTypeSchema,
  DEFAULT_ATTACHMENT_MAX_SIZE_BYTES,
  type AttachmentContentType,
  type InitiateAttachmentInput,
} from "@task-manager/shared";

const allowedExtensions: Record<AttachmentContentType, readonly string[]> = {
  "application/pdf": [".pdf"],
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/webp": [".webp"],
};

export const ATTACHMENT_FILE_ACCEPT = ".pdf,.png,.jpg,.jpeg,.webp";

type FileValidationResult =
  | {
      success: true;
      data: InitiateAttachmentInput;
    }
  | {
      success: false;
      message: string;
    };

// Check whether the filename contains unsafe characters.
function isSafeFilename(filename: string): boolean {
  if (
    filename.length === 0 ||
    filename.length > 255 ||
    filename !== filename.trim() ||
    filename.includes("/") ||
    filename.includes("\\")
  ) {
    return false;
  }

  for (const character of filename) {
    const code = character.charCodeAt(0);

    if (code <= 31 || code === 127) {
      return false;
    }
  }

  return true;
}

// Extract the lowercase file extension.
function getFileExtension(filename: string): string {
  const lastDotIndex = filename.lastIndexOf(".");

  if (lastDotIndex <= 0) {
    return "";
  }

  return filename.slice(lastDotIndex).toLowerCase();
}

// Validate a file before requesting an upload URL.
export function validateAttachmentFile(
  file: File,
  maxSizeBytes = DEFAULT_ATTACHMENT_MAX_SIZE_BYTES,
): FileValidationResult {
  if (!isSafeFilename(file.name)) {
    return {
      success: false,
      message: "Invalid file name.",
    };
  }

  if (!Number.isSafeInteger(file.size) || file.size <= 0) {
    return {
      success: false,
      message: "The selected file is empty or invalid.",
    };
  }

  if (file.size > maxSizeBytes) {
    return {
      success: false,
      message: `File size must not exceed ${maxSizeBytes / (1024 * 1024)} MiB.`,
    };
  }

  const contentTypeResult = attachmentContentTypeSchema.safeParse(file.type);

  if (!contentTypeResult.success) {
    return {
      success: false,
      message: "Only PDF, PNG, JPEG and WEBP files are allowed.",
    };
  }

  const contentType = contentTypeResult.data;
  const extension = getFileExtension(file.name);

  if (!allowedExtensions[contentType].includes(extension)) {
    return {
      success: false,
      message: "File extension does not match the file type.",
    };
  }

  return {
    success: true,
    data: {
      filename: file.name,
      contentType,
      size: file.size,
    },
  };
}

// Convert file sizes into human-readable values.
export function formatAttachmentSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return "Unknown size";
  }

  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KiB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
}
