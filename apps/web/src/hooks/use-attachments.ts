"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import {
  getAttachments,
  initiateAttachmentUpload,
  uploadAttachmentFile,
  confirmAttachmentUpload,
  getAttachmentDownloadUrl,
  deleteAttachment,
} from "@/lib/attachment-api";

import { validateAttachmentFile } from "@/lib/attachment-validation";

export const attachmentKeys = {
  all: ["attachments"] as const,

  byTask: (taskId: number) => ["attachments", taskId] as const,
};
export function useAttachments(taskId: number, enabled = true) {
  return useQuery({
    queryKey: attachmentKeys.byTask(taskId),

    queryFn: () => getAttachments(taskId),

    enabled: enabled && Number.isInteger(taskId) && taskId > 0 && taskId <= 2147483647,

    staleTime: 30_000,
  });
}
export function useUploadAttachment(taskId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: ["attachments", taskId, "upload"],

    mutationFn: async (file: File) => {
      // Step 1: Validate the selected file.
      const validation = validateAttachmentFile(file);

      if (!validation.success) {
        throw new Error(validation.message);
      }

      // Step 2: Request a presigned upload URL.
      const upload = await initiateAttachmentUpload(taskId, validation.data);

      // Step 3: Upload directly to object storage.
      await uploadAttachmentFile(upload.uploadUrl, file, validation.data.contentType);

      // Step 4: Confirm the uploaded attachment.
      return confirmAttachmentUpload(taskId, upload.attachment.id);
    },

    retry: false,

    onSettled: async () => {
      await queryClient.invalidateQueries({
        queryKey: attachmentKeys.byTask(taskId),
        exact: true,
      });
    },
  });
}
export function useDownloadAttachment(taskId: number) {
  return useMutation({
    mutationKey: ["attachments", taskId, "download"],

    mutationFn: (attachmentId: string) => getAttachmentDownloadUrl(taskId, attachmentId),

    retry: false,

    gcTime: 0,
  });
}
export function useDeleteAttachment(taskId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: ["attachments", taskId, "delete"],

    mutationFn: (attachmentId: string) => deleteAttachment(taskId, attachmentId),

    retry: false,

    onSettled: async () => {
      await queryClient.invalidateQueries({
        queryKey: attachmentKeys.byTask(taskId),
        exact: true,
      });
    },
  });
}
