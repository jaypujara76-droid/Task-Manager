"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { createTaskAction } from "@/app/dashboard/actions";
import { initialActionState } from "@/app/dashboard/task-action-state";
import TaskDueDateInput from "./task-due-date-input";
import SubmitButton from "./submit-button";

export default function TaskForm() {
  const queryClient = useQueryClient();
  const formRef = useRef<HTMLFormElement>(null);

  const [dueDateResetKey, setDueDateResetKey] = useState(0);

  const [state, formAction, isPending] = useActionState(
    async (previousState: typeof initialActionState, formData: FormData) => {
      const result = await createTaskAction(previousState, formData);

      if (result.ok) {
        setDueDateResetKey((previous) => previous + 1);
      }

      return result;
    },
    initialActionState,
  );

  useEffect(() => {
    if (state.ok) {
      toast.success("Task created successfully!");

      formRef.current?.reset();

      void queryClient.invalidateQueries({
        queryKey: ["tasks"],
      });
    } else {
      const message =
        state.errors.form?.[0] ??
        state.errors.title?.[0] ??
        state.errors.description?.[0] ??
        state.errors.dueAt?.[0];

      if (message) {
        toast.error(message);
      }
    }
  }, [state, queryClient]);

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      <div>
        <label htmlFor="task-title">Task title</label>

        <input
          id="task-title"
          name="title"
          placeholder="Enter task title"
          maxLength={200}
          className="w-full rounded-lg border px-4 py-3"
        />

        {state.errors.title && <p className="mt-1 text-sm text-red-600">{state.errors.title[0]}</p>}
      </div>

      <div>
        <label htmlFor="task-description">Description</label>

        <textarea
          id="task-description"
          name="description"
          placeholder="Enter description"
          rows={3}
          className="w-full rounded-lg border px-4 py-3"
        />

        {state.errors.description && (
          <p className="mt-1 text-sm text-red-600">{state.errors.description[0]}</p>
        )}

        <TaskDueDateInput
          key={dueDateResetKey}
          id="task-due-date"
          error={state.errors.dueAt?.[0]}
        />
      </div>

      {state.errors.form && <p className="text-sm text-red-600">{state.errors.form[0]}</p>}

      <SubmitButton isPending={isPending} label="Add Task" />
    </form>
  );
}
