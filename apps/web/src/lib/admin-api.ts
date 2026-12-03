import { z } from "zod";

import { apiClient } from "./api-client";

// Recent user response
const recentUserSchema = z.object({
  id: z.number(),
  username: z.string(),
  email: z.string().email(),
  role: z.string(),
  createdAt: z.string().datetime(),
});

// Recent task response
const recentTaskSchema = z.object({
  id: z.number(),
  title: z.string(),
  description: z.string().nullable(),
  completed: z.boolean(),
  createdAt: z.string().datetime(),
  user: z.object({
    username: z.string(),
    email: z.string().email(),
  }),
});

// Complete admin dashboard response
const adminDashboardSchema = z.object({
  success: z.literal(true),
  data: z.object({
    totalUsers: z.number(),
    totalTasks: z.number(),
    completedTasks: z.number(),
    pendingTasks: z.number(),
    recentUsers: z.array(recentUserSchema),
    recentTasks: z.array(recentTaskSchema),
  }),
});

// Infer TypeScript types from Zod
export type AdminDashboard = z.infer<typeof adminDashboardSchema>["data"];

// GET /admin/dashboard
export async function getAdminDashboard(): Promise<AdminDashboard> {
  const response = await apiClient("/admin/dashboard", adminDashboardSchema);

  return response.data;
}

// All users response schema
const adminUsersSchema = z.object({
  success: z.literal(true),
  data: z.array(recentUserSchema),
});

// Infer user type
export type AdminUser = z.infer<typeof recentUserSchema>;

// GET /admin/users
export async function getAdminUsers(): Promise<AdminUser[]> {
  const response = await apiClient("/admin/users", adminUsersSchema);

  return response.data;
}
