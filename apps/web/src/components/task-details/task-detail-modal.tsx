"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useRouter } from "next/navigation";

type TaskDetailModalProps = {
  children: ReactNode;
};

export function TaskDetailModal({ children }: TaskDetailModalProps) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (dialog?.open) {
        dialog.close();
      }

      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus();
      }
    };
  }, []);

  function closeModal() {
    router.back();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="task-modal-heading"
      onCancel={(event) => {
        event.preventDefault();
        closeModal();
      }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 text-slate-900 shadow-xl backdrop:bg-black/50"
    >
      <header className="mb-6 flex items-center justify-between gap-4">
        <h1 id="task-modal-heading" className="text-lg font-semibold">
          Task details
        </h1>

        <button
          type="button"
          onClick={closeModal}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-indigo-600"
        >
          Close
        </button>
      </header>

      {children}
    </dialog>
  );
}
