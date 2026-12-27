"use client";

import { useId, useState } from "react";

import { AttachmentUpload } from "./attachment-upload";
import { AttachmentList } from "./attachment-list";

type TaskAttachmentsProps = {
  taskId: number;
};

export function TaskAttachments({ taskId }: TaskAttachmentsProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const [hasOpened, setHasOpened] = useState(false);

  const panelId = useId();

  function handleToggle() {
    if (!isExpanded) {
      setHasOpened(true);
    }

    setIsExpanded((previous) => !previous);
  }

  return (
    <section className="mt-4 border-t border-slate-200 pt-3">
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={isExpanded}
        aria-controls={panelId}
        className="flex w-full items-center justify-between
                   rounded-lg px-3 py-2 text-sm font-medium
                   text-slate-700 hover:bg-slate-50"
      >
        <span className="flex items-center gap-2">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
          </svg>
          Attachments
        </span>

        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`h-4 w-4 transition-transform ${isExpanded ? "rotate-180" : ""}`}
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      <div id={panelId} hidden={!isExpanded}>
        {hasOpened && (
          <div className="mt-3 space-y-4">
            <AttachmentUpload taskId={taskId} />

            <AttachmentList taskId={taskId} />
          </div>
        )}
      </div>
    </section>
  );
}
