import { z } from "zod";

import prisma from "../lib/prisma.js";
import { getCache, setCache, deleteCache } from "./cache.service.js";

const taskSummarySchema = z.object({
  totalTasks: z.number().int().nonnegative(),
  completedTasks: z.number().int().nonnegative(),
  remainingTasks: z.number().int().nonnegative(),
});

export type TaskSummary = z.infer<typeof taskSummarySchema>;

type CurrentUser = {
  userId: number;
  role: "admin" | "user";
};

export function getTaskSummaryCacheKey(currentUser: CurrentUser): string {
  return currentUser.role === "admin"
    ? "tasks:summary:admin:all"
    : `tasks:summary:user:${currentUser.userId}`;
}

export async function getTaskSummary(currentUser: CurrentUser): Promise<{
  summary: TaskSummary;
  cacheStatus: "HIT" | "MISS" | "BYPASS";
}> {
  const cacheKey = getTaskSummaryCacheKey(currentUser);

  // Step 1: Check Redis.
  const cachedSummary = await getCache(cacheKey, taskSummarySchema);

  if (cachedSummary !== null) {
    return {
      summary: cachedSummary,
      cacheStatus: "HIT",
    };
  }

  // Step 2: Apply role-based access control.
  const userWhere = currentUser.role === "admin" ? {} : { userId: currentUser.userId };

  // Step 3: Fetch counts from PostgreSQL.
  const [totalTasks, completedTasks] = await Promise.all([
    prisma.task.count({
      where: userWhere,
    }),

    prisma.task.count({
      where: {
        ...userWhere,
        completed: true,
      },
    }),
  ]);

  const summary: TaskSummary = {
    totalTasks,
    completedTasks,
    remainingTasks: totalTasks - completedTasks,
  };

  // Step 4: Store the result in Redis.
  const stored = await setCache(cacheKey, summary);

  return {
    summary,
    cacheStatus: stored ? "MISS" : "BYPASS",
  };
}
export async function invalidateTaskSummary(ownerId: number): Promise<boolean> {
  return deleteCache(`tasks:summary:user:${ownerId}`, "tasks:summary:admin:all");
}
