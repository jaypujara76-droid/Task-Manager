import { describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";

import { server } from "@/test/msw/server";
import { getTasks, createTask, replaceTask, deleteTask } from "./task-api";

import type { CreateTaskInput, ReplaceTaskInput } from "@task-manager/shared";

describe("Task API integration tests", () => {
  it("should fetch tasks successfully using MSW", async () => {
    const result = await getTasks();

    expect(result.data).toHaveLength(2);
    expect(result.totalTasks).toBe(2);
    expect(result.completedTasks).toBe(1);
    expect(result.remainingTasks).toBe(1);
  });

  it("should throw ApiError when the API returns a 500 error", async () => {
    server.use(
      http.get("*/api/v1/tasks", () => {
        return HttpResponse.json({ message: "Internal server error" }, { status: 500 });
      }),
    );

    await expect(getTasks()).rejects.toMatchObject({
      name: "ApiError",
      message: "Internal server error",
      status: 500,
    });
  });

  it("should create a task successfully", async () => {
    const input: CreateTaskInput = {
      title: "Learn integration testing",
      description: "Practice POST requests with MSW",
    };

    const createdTask = {
      id: 3,
      ...input,
      completed: false,
      ownerId: 1,
    };

    server.use(
      http.post("*/api/v1/tasks", async ({ request }) => {
        const body = await request.json();

        expect(body).toEqual(input);

        return HttpResponse.json(createdTask, { status: 201 });
      }),
    );

    const result = await createTask(input);

    expect(result).toEqual(createdTask);
  });
  it("should update a task successfully", async () => {
    const input: ReplaceTaskInput = {
      title: "Learn MSW properly",
      description: "Practice PUT requests",
      completed: true,
    };

    const updatedTask = {
      id: 1,
      ...input,
      ownerId: 1,
    };

    server.use(
      http.put("*/api/v1/tasks/1", async ({ request }) => {
        const body = await request.json();

        expect(body).toEqual(input);

        return HttpResponse.json(updatedTask);
      }),
    );

    const result = await replaceTask(1, input);

    expect(result).toEqual(updatedTask);
    expect(result.completed).toBe(true);
  });

  it("should delete a task successfully", async () => {
    server.use(
      http.delete("*/api/v1/tasks/1", () => {
        return HttpResponse.json({
          message: "Task deleted successfully",
        });
      }),
    );

    const result = await deleteTask(1);

    expect(result).toEqual({
      message: "Task deleted successfully",
    });
  });
});
