"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import TaskDueDateInput from "./task-due-date-input";
import { updateTaskAction } from "@/app/dashboard/actions";
import { initialActionState } from "@/app/dashboard/task-action-state";

import SubmitButton from "./submit-button";

type EditTaskFormProps = {
  taskId: number;
  initialValues: {
    title: string;
    description: string;
    completed: boolean;
    dueAt?: string | null | undefined;
  };
  onSuccess: () => void;
  onCancel: () => void;
};

export default function EditTaskForm({
  taskId,
  initialValues,
  onSuccess,
  onCancel,
}: EditTaskFormProps) {
  const [state, formAction, isPending] = useActionState(updateTaskAction, initialActionState);

  useEffect(() => {
    if (state.ok) {
      toast.success("Task updated successfully!");
      onSuccess();
      return;
    }

    const message =
      state.errors.form?.[0] ??
      state.errors.title?.[0] ??
      state.errors.description?.[0] ??
      state.errors.dueAt?.[0];

    if (message) {
      toast.error(message);
    }
  }, [state, onSuccess]);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="taskId" value={taskId} />

      <input type="hidden" name="completed" value={String(initialValues.completed)} />

      <div>
        <label htmlFor={`edit-title-${taskId}`}>Task title</label>

        <input
          id={`edit-title-${taskId}`}
          name="title"
          defaultValue={initialValues.title}
          placeholder="Enter task title"
          maxLength={200}
          aria-invalid={Boolean(state.errors.title)}
          aria-describedby={state.errors.title ? `edit-title-error-${taskId}` : undefined}
          className="w-full rounded-lg border px-4 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          required
        />

        {state.errors.title && (
          <p id={`edit-title-error-${taskId}`} className="mt-1 text-sm text-red-600">
            {state.errors.title[0]}
          </p>
        )}
      </div>

      <div>
        <label htmlFor={`edit-description-${taskId}`}>Description</label>

        <textarea
          id={`edit-description-${taskId}`}
          name="description"
          defaultValue={initialValues.description}
          placeholder="Enter description"
          rows={3}
          className="w-full rounded-lg border px-4 py-3"
        />

        {state.errors.description && (
          <p className="mt-1 text-sm text-red-600">{state.errors.description[0]}</p>
        )}
      </div>

      {state.errors.form && <p className="text-sm text-red-600">{state.errors.form[0]}</p>}
      <TaskDueDateInput
        id={`edit-due-date-${taskId}`}
        initialValue={initialValues.dueAt ?? null}
        error={state.errors.dueAt?.[0]}
      />
      <div className="flex gap-3">
        <SubmitButton isPending={isPending} />

        <button
          type="button"
          onClick={onCancel}
          disabled={isPending}
          className="rounded-lg border px-5 py-3 font-medium disabled:opacity-60"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
