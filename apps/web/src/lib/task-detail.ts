import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { taskSchema } from "@task-manager/shared";
import { serverApiUrl } from "./server-api-url";

export const getTaskDetail = cache(async (taskId: string) => {
  if (!/^[1-9]\d*$/.test(taskId)) {
    notFound();
  }

  const id = Number(taskId);

  if (!Number.isSafeInteger(id)) {
    notFound();
  }

  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;

  if (!token) {
    redirect("/login");
  }

  const response = await fetch(`${serverApiUrl}/api/v1/tasks/${id}`, {
    method: "GET",
    headers: {
      Cookie: `token=${token}`,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });

  if (response.status === 401) {
    redirect("/login");
  }

  if (response.status === 404 || response.status === 403) {
    notFound();
  }

  if (!response.ok) {
    throw new Error("Unable to load task details.");
  }

  const data = await response.json();

  return taskSchema.parse(data);
});
