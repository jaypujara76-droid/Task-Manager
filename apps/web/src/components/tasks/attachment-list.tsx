"use client";

import { useState } from "react";
import { toast } from "sonner";

import {
  useAttachments,
  useDownloadAttachment,
  useDeleteAttachment,
} from "@/hooks/use-attachments";

import { formatAttachmentSize } from "@/lib/attachment-validation";

type AttachmentListProps = {
  taskId: number;
};

export function AttachmentList({ taskId }: AttachmentListProps) {
  const attachmentsQuery = useAttachments(taskId);

  const downloadMutation = useDownloadAttachment(taskId);

  const deleteMutation = useDeleteAttachment(taskId);

  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const [deletingId, setDeletingId] = useState<string | null>(null);

  const isBusy = downloadingId !== null || deletingId !== null;

  async function handleDownload(attachmentId: string) {
    if (isBusy) return;

    setDownloadingId(attachmentId);

    try {
      const result = await downloadMutation.mutateAsync(attachmentId);

      const url = new URL(result.downloadUrl);

      const isLocalStorage =
        url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);

      if ((url.protocol !== "https:" && !isLocalStorage) || url.username || url.password) {
        throw new Error("Invalid attachment download URL.");
      }

      const response = await fetch(result.downloadUrl, {
        credentials: "omit",
        redirect: "error",
        referrerPolicy: "no-referrer",
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error(`Download failed with status ${response.status}.`);
      }

      const blob = await response.blob();

      const objectUrl = URL.createObjectURL(blob);

      try {
        const link = document.createElement("a");

        link.href = objectUrl;
        link.download = result.filename;

        document.body.appendChild(link);

        try {
          link.click();
        } finally {
          link.remove();
        }
      } finally {
        window.setTimeout(() => {
          URL.revokeObjectURL(objectUrl);
        }, 1000);
      }

      toast.success("Attachment download started.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to download attachment.");
    } finally {
      downloadMutation.reset();
      setDownloadingId(null);
    }
  }

  async function handleDelete(attachmentId: string, filename: string) {
    if (isBusy) return;

    const confirmed = window.confirm(`Are you sure you want to delete "${filename}"?`);

    if (!confirmed) return;

    setDeletingId(attachmentId);

    try {
      await deleteMutation.mutateAsync(attachmentId);

      toast.success("Attachment deleted successfully.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to delete attachment.");
    } finally {
      deleteMutation.reset();
      setDeletingId(null);
    }
  }

  if (attachmentsQuery.isPending) {
    return (
      <p role="status" className="text-sm text-slate-500">
        Loading attachments...
      </p>
    );
  }

  if (attachmentsQuery.isError) {
    return (
      <div
        role="alert"
        className="space-y-2 rounded-lg border
                   border-red-200 bg-red-50 p-3"
      >
        <p className="text-sm text-red-700">
          {attachmentsQuery.error instanceof Error
            ? attachmentsQuery.error.message
            : "Unable to load attachments."}
        </p>

        <button
          type="button"
          onClick={() => void attachmentsQuery.refetch()}
          disabled={attachmentsQuery.isFetching}
          className="rounded-lg bg-red-600 px-3 py-2
                     text-sm text-white disabled:opacity-50"
        >
          Retry
        </button>
      </div>
    );
  }

  const attachments = attachmentsQuery.data ?? [];

  return (
    <section className="space-y-3">
      <h4 className="text-sm font-semibold text-slate-800">
        Attached files ({attachments.length})
      </h4>

      {attachments.length === 0 ? (
        <p
          className="rounded-lg border border-dashed
                      border-slate-300 p-4 text-center
                      text-sm text-slate-500"
        >
          No attachments yet.
        </p>
      ) : (
        <ul className="space-y-2">
          {attachments.map((attachment) => (
            <li
              key={attachment.id}
              className="flex flex-col gap-3 rounded-lg
                         border border-slate-200 bg-white p-3
                         sm:flex-row sm:items-center
                         sm:justify-between"
            >
              <div className="min-w-0">
                <p
                  className="break-all text-sm font-medium
                              text-slate-800"
                >
                  {attachment.filename}
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  {formatAttachmentSize(attachment.size)}
                  {" · "}
                  {attachment.contentType}
                </p>

                <p className="mt-1 text-xs text-slate-400">
                  Uploaded {new Date(attachment.createdAt).toLocaleDateString()}
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownload(attachment.id)}
                  disabled={isBusy}
                  aria-label={`Download ${attachment.filename}`}
                  className="rounded-lg border border-indigo-200
                             px-3 py-2 text-sm text-indigo-600
                             hover:bg-indigo-50 disabled:opacity-50"
                >
                  {downloadingId === attachment.id ? "Downloading..." : "Download"}
                </button>

                <button
                  type="button"
                  onClick={() => void handleDelete(attachment.id, attachment.filename)}
                  disabled={isBusy}
                  aria-label={`Delete ${attachment.filename}`}
                  className="rounded-lg border border-red-200
                             px-3 py-2 text-sm text-red-600
                             hover:bg-red-50 disabled:opacity-50"
                >
                  {deletingId === attachment.id ? "Deleting..." : "Delete"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
