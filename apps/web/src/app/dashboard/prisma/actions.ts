"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createTaskInputSchema, replaceTaskInputSchema } from "@task-manager/shared";

import prisma from "@/lib/prisma";
import { ActionError, safeAction } from "@/lib/safe-actions";

import type { ActionState } from "../task-action-state";

// Include taskId in the update validation.
const updateTaskSchema = replaceTaskInputSchema.extend({
  taskId: z.coerce.number().int().positive(),
});

// CREATE TASK
const createTask = safeAction(
  createTaskInputSchema,

  (formData: FormData) => ({
    title: String(formData.get("title") ?? ""),
    description: String(formData.get("description") ?? ""),
  }),

  async (data: z.infer<typeof createTaskInputSchema>, session) => {
    await prisma.task.create({
      data: {
        title: data.title,
        description: data.description,
        userId: session.id,
      },
    });

    revalidatePath("/dashboard/prisma");
  },
);

// UPDATE TASK
const updateTask = safeAction(
  updateTaskSchema,

  (formData: FormData) => ({
    taskId: formData.get("taskId"),
    title: String(formData.get("title") ?? ""),
    description: String(formData.get("description") ?? ""),
    completed: formData.get("completed") === "true",
  }),

  async (input: z.infer<typeof updateTaskSchema>, session) => {
    const { taskId, ...data } = input;

    const result = await prisma.task.updateMany({
      where:
        session.role === "admin"
          ? { id: taskId }
          : {
              id: taskId,
              userId: session.id,
            },
      data: {
        title: data.title,
        description: data.description,
        completed: data.completed,
      },
    });

    if (result.count === 0) {
      throw new ActionError("Task not found or you don't have permission to update it.");
    }

    revalidatePath("/dashboard");
  },
);

// EXPORT SERVER ACTIONS
export async function createTaskDirectAction(
  prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return createTask(prevState, formData);
}

export async function updateTaskDirectAction(
  prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return updateTask(prevState, formData);
}
