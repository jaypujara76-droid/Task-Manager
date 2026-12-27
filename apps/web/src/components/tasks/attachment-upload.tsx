"use client";

import { useId, useRef, useState } from "react";
import { toast } from "sonner";

import { useUploadAttachment } from "@/hooks/use-attachments";

import {
  ATTACHMENT_FILE_ACCEPT,
  validateAttachmentFile,
  formatAttachmentSize,
} from "@/lib/attachment-validation";

type AttachmentUploadProps = {
  taskId: number;
};

export function AttachmentUpload({ taskId }: AttachmentUploadProps) {
  const inputId = useId();

  const inputRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [validationError, setValidationError] = useState<string | null>(null);

  const uploadMutation = useUploadAttachment(taskId);

  function clearSelection() {
    setSelectedFile(null);
    setValidationError(null);

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    setValidationError(null);

    const file = event.target.files?.[0];

    if (!file) {
      setSelectedFile(null);
      return;
    }

    const validation = validateAttachmentFile(file);

    if (!validation.success) {
      setSelectedFile(null);
      setValidationError(validation.message);

      event.target.value = "";

      return;
    }

    setSelectedFile(file);
  }

  async function handleUpload() {
    if (!selectedFile || uploadMutation.isPending) {
      return;
    }

    try {
      await uploadMutation.mutateAsync(selectedFile);

      toast.success("Attachment uploaded successfully.");

      clearSelection();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to upload attachment.";

      toast.error(message);
    } finally {
      uploadMutation.reset();
    }
  }

  return (
    <section className="space-y-3 rounded-md border p-3">
      <h4 className="text-sm font-semibold">Upload attachment</h4>

      <div className="space-y-1">
        <label htmlFor={inputId} className="text-sm font-medium">
          Select a file
        </label>

        <input
          id={inputId}
          ref={inputRef}
          type="file"
          accept={ATTACHMENT_FILE_ACCEPT}
          onChange={handleFileChange}
          disabled={uploadMutation.isPending}
          aria-describedby={`${inputId}-help`}
          aria-invalid={Boolean(validationError)}
          className="block w-full text-sm disabled:opacity-50"
        />

        <p id={`${inputId}-help`} className="text-xs text-muted-foreground">
          PDF, PNG, JPEG or WEBP. Maximum size: 5 MiB.
        </p>
      </div>

      {validationError && (
        <p role="alert" className="text-sm text-red-600">
          {validationError}
        </p>
      )}

      {selectedFile && (
        <div className="rounded-md bg-muted p-2 text-sm">
          <p className="break-all font-medium">{selectedFile.name}</p>

          <p className="text-xs text-muted-foreground">{formatAttachmentSize(selectedFile.size)}</p>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleUpload}
          disabled={!selectedFile || uploadMutation.isPending}
          className="rounded-md bg-primary px-3 py-2 text-sm
                     text-primary-foreground disabled:cursor-not-allowed
                     disabled:opacity-50"
        >
          {uploadMutation.isPending ? "Uploading..." : "Upload file"}
        </button>

        {selectedFile && (
          <button
            type="button"
            onClick={clearSelection}
            disabled={uploadMutation.isPending}
            className="rounded-md border px-3 py-2 text-sm
                       disabled:opacity-50"
          >
            Clear
          </button>
        )}
      </div>

      {uploadMutation.isPending && (
        <p role="status" className="text-xs text-muted-foreground">
          Uploading and verifying your file. Please wait.
        </p>
      )}
    </section>
  );
}
