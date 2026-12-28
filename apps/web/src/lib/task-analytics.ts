import "server-only";

import { cookies } from "next/headers";
import { z } from "zod";

import { serverApiUrl } from "./server-api-url";

const taskAnalyticsSchema = z.object({
  totalTasks: z.number().int().nonnegative(),
  completedTasks: z.number().int().nonnegative(),
  remainingTasks: z.number().int().nonnegative(),
});

export type TaskAnalytics = z.infer<typeof taskAnalyticsSchema>;

export async function getTaskAnalytics(): Promise<TaskAnalytics> {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;

  if (!token) {
    throw new Error("Authentication required.");
  }

  const response = await fetch(`${serverApiUrl}/api/v1/tasks/summary`, {
    method: "GET",
    headers: {
      Cookie: `token=${token}`,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw new Error("Unable to load task analytics.");
  }

  const data = await response.json();

  return taskAnalyticsSchema.parse(data);
}
