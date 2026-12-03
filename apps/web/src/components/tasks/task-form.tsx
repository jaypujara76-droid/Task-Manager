"use client";

import { useActionState, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { createTaskDirectAction } from "@/app/dashboard/prisma/actions";
import { initialActionState } from "@/app/dashboard/task-action-state";

import SubmitButton from "./submit-button";

export default function TaskForm() {
  const queryClient = useQueryClient();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  const [state, formAction, isPending] = useActionState(createTaskDirectAction, initialActionState);

  useEffect(() => {
    if (state.ok) {
      toast.success("Task created successfully!");

      setTitle("");
      setDescription("");

      void queryClient.invalidateQueries({
        queryKey: ["tasks"],
      });
    } else {
      const message =
        state.errors.form?.[0] ?? state.errors.title?.[0] ?? state.errors.description?.[0];

      if (message) {
        toast.error(message);
      }
    }
  }, [state, queryClient]);

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label htmlFor="task-title">Task title</label>

        <input
          id="task-title"
          name="title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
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
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Enter description"
          rows={3}
          className="w-full rounded-lg border px-4 py-3"
        />

        {state.errors.description && (
          <p className="mt-1 text-sm text-red-600">{state.errors.description[0]}</p>
        )}
      </div>

      {state.errors.form && <p className="text-sm text-red-600">{state.errors.form[0]}</p>}

      <SubmitButton isPending={isPending} label="Add Task" />
    </form>
  );
}
