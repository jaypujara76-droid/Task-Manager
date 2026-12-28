"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createTaskInputSchema, replaceTaskInputSchema } from "@task-manager/shared";

import { serverApiUrl } from "@/lib/server-api-url";
import { ActionError, safeAction } from "../../lib/safe-actions";

import type { ActionState } from "./task-action-state";

// Include taskId in the update validation schema.
const updateTaskSchema = replaceTaskInputSchema.extend({
  taskId: z.coerce.number().int().positive(),
});
function readDueAt(formData: FormData) {
  const value = formData.get("dueAt");

  if (value === null) {
    return undefined;
  }

  if (value === "") {
    return null;
  }

  return value;
}
// Helper to forward the authentication cookie to Express.
async function getAuthCookie() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;

  if (!token) {
    throw new ActionError("Your session has expired. Please log in again.");
  }

  return `token=${token}`;
}

// CREATE TASK
const createTask = safeAction(
  createTaskInputSchema,

  (formData: FormData) => ({
    taskId: formData.get("taskId"),
    title: String(formData.get("title") ?? ""),
    description: String(formData.get("description") ?? ""),
    completed: formData.get("completed") === "true",
    dueAt: readDueAt(formData),
  }),

  async (data: z.infer<typeof createTaskInputSchema>) => {
    const cookie = await getAuthCookie();

    let response: Response;

    try {
      response = await fetch(`${serverApiUrl}/api/v1/tasks`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: cookie,
        },
        body: JSON.stringify(data),
        cache: "no-store",
      });
    } catch {
      throw new ActionError("Unable to connect to the server. Please try again.");
    }

    const result = await response.json().catch(() => null);

    if (!response.ok) {
      throw new ActionError(
        typeof result?.message === "string" ? result.message : "Unable to create task.",
      );
    }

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

  async (input: z.infer<typeof updateTaskSchema>) => {
    const { taskId, ...data } = input;
    const cookie = await getAuthCookie();

    let response: Response;

    try {
      response = await fetch(`${serverApiUrl}/api/v1/tasks/${taskId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Cookie: cookie,
        },
        body: JSON.stringify(data),
        cache: "no-store",
      });
    } catch {
      throw new ActionError("Unable to connect to the server. Please try again.");
    }

    const result = await response.json().catch(() => null);

    if (!response.ok) {
      throw new ActionError(
        typeof result?.message === "string" ? result.message : "Unable to update task.",
      );
    }

    revalidatePath("/dashboard");
  },
);

// Export async Server Action functions.
export async function createTaskAction(
  prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return createTask(prevState, formData);
}

export async function updateTaskAction(
  prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return updateTask(prevState, formData);
}
