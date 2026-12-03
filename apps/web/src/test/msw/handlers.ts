import { http, HttpResponse } from "msw";
import { taskSchema } from "@task-manager/shared";

export const mockTasks = [
  taskSchema.parse({
    id: 1,
    title: "Learn MSW",
    description: "Practice API mocking",
    completed: false,
    ownerId: 1,
  }),
  taskSchema.parse({
    id: 2,
    title: "Write integration tests",
    description: "Test API requests with MSW",
    completed: true,
    ownerId: 1,
  }),
];

export const handlers = [
  http.get("*/api/v1/tasks", ({ request }) => {
    const url = new URL(request.url);
    const limit = Number(url.searchParams.get("limit") ?? 10);

    return HttpResponse.json({
      data: mockTasks.slice(0, limit),
      nextCursor: null,
      totalTasks: mockTasks.length,
      completedTasks: mockTasks.filter((task) => task.completed).length,
      remainingTasks: mockTasks.filter((task) => !task.completed).length,
    });
  }),
];
