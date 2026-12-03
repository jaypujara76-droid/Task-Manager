import { z } from "zod";

import {
  taskSchema,
  createTaskInputSchema,
  replaceTaskInputSchema,
  type CreateTaskInput,
  type ReplaceTaskInput,
} from "@task-manager/shared";

import { apiClient } from "./api-client";

// Response schema for paginated tasks
const paginatedTasksSchema = z.object({
  data: z.array(taskSchema),
  nextCursor: z.string().nullable(),
  totalTasks: z.number(),
  completedTasks: z.number(),
  remainingTasks: z.number(),
});

// Infer the response type from Zod
export type PaginatedTasks = z.infer<typeof paginatedTasksSchema>;

// Read JWT from Storage

function validateTaskId(id: number): void {
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error("Task ID must be a positive integer.");
  }
}

// GET /tasks
export async function getTasks(cursor?: string, limit = 10): Promise<PaginatedTasks> {
  const params = new URLSearchParams({
    limit: String(limit),
  });

  if (cursor) {
    params.set("cursor", cursor);
  }

  return apiClient(`/tasks?${params.toString()}`, paginatedTasksSchema);
}

// POST /tasks
export async function createTask(input: CreateTaskInput) {
  const validatedInput = createTaskInputSchema.parse(input);

  return apiClient("/tasks", taskSchema, {
    method: "POST",
    body: JSON.stringify(validatedInput),
  });
}

// PUT /tasks/:id
export async function replaceTask(id: number, input: ReplaceTaskInput) {
  const validatedInput = replaceTaskInputSchema.parse(input);
  validateTaskId(id);
  return apiClient(`/tasks/${id}`, taskSchema, {
    method: "PUT",
    body: JSON.stringify(validatedInput),
  });
}

// DELETE /tasks/:id
const deleteTaskResponseSchema = z.object({
  message: z.string(),
});

export async function deleteTask(id: number) {
  validateTaskId(id);

  return apiClient(`/tasks/${id}`, deleteTaskResponseSchema, {
    method: "DELETE",
  });
}
