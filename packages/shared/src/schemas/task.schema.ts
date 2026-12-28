import { z } from "zod";

export const taskDueDateSchema = z.string().datetime({ offset: true }).nullable();

export const taskSchema = z.object({
  id: z.number().int().positive(),
  title: z.string().trim().min(1),
  description: z.string(),
  completed: z.boolean(),
  ownerId: z.number().int().positive(),
  dueAt: taskDueDateSchema.optional(),
});

export const createTaskInputSchema = z.object({
  title: z.string().trim().min(1, "Please enter a task title."),
  description: z.string().trim().min(1, "Please enter a task description."),
  dueAt: taskDueDateSchema.optional(),
});

export const replaceTaskInputSchema = z.object({
  title: z.string().trim().min(1),
  description: z.string(),
  completed: z.boolean(),
  dueAt: taskDueDateSchema.optional(),
});

export type Task = z.infer<typeof taskSchema>;
export type CreateTaskInput = z.infer<typeof createTaskInputSchema>;
export type ReplaceTaskInput = z.infer<typeof replaceTaskInputSchema>;
