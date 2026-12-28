import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import userEvent from "@testing-library/user-event";
import { mockTasks } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import DashboardPage from "./dashboard-client";

// Mock Next.js navigation
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
}));

// Mock logout
vi.mock("@/lib/auth-api", () => ({
  logout: vi.fn(),
}));

// Mock child components to keep this test focused on the dashboard query
vi.mock("@/components/tasks/task-form", () => ({
  default: () => <div>Create Task Form</div>,
}));

vi.mock("@/components/tasks/edit-task-form", () => ({
  default: () => <div>Edit Task Form</div>,
}));
vi.mock("@/hooks/use-task-events", () => ({
  useTaskEvents: () => "connected",
}));

const mockUser = {
  id: 1,
  username: "testuser",
  email: "test@example.com",
  role: "user",
};

// Create a fresh QueryClient for every test
function renderDashboard() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        refetchOnWindowFocus: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <DashboardPage user={mockUser} />
    </QueryClientProvider>,
  );
}

describe("DashboardPage integration tests", () => {
  it("should fetch and display tasks using TanStack Query and MSW", async () => {
    renderDashboard();

    // Wait for the API response and verify the tasks
    expect(await screen.findByText("Learn MSW")).toBeInTheDocument();

    expect(screen.getByText("Write integration tests")).toBeInTheDocument();

    // Verify task status
    expect(screen.getByText("Pending")).toBeInTheDocument();
    expect(screen.getAllByText("Completed")).toHaveLength(2);
  });

  it("should display an error when the API request fails", async () => {
    server.use(
      http.get("*/api/v1/tasks", () => {
        return HttpResponse.json({ message: "Internal server error" }, { status: 500 });
      }),
    );

    renderDashboard();

    // Wait for the error message
    expect(await screen.findByText("Internal server error")).toBeInTheDocument();

    expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();
  });
  it("should successfully fetch tasks after clicking Retry", async () => {
    const user = userEvent.setup();

    let requestCount = 0;

    server.use(
      http.get("*/api/v1/tasks", () => {
        requestCount++;

        if (requestCount === 1) {
          return HttpResponse.json({ message: "Internal server error" }, { status: 500 });
        }

        return HttpResponse.json({
          data: mockTasks,
          nextCursor: null,
          totalTasks: mockTasks.length,
          completedTasks: mockTasks.filter((task) => task.completed).length,
          remainingTasks: mockTasks.filter((task) => !task.completed).length,
        });
      }),
    );

    renderDashboard();

    expect(await screen.findByText("Internal server error")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /retry/i }));

    expect(await screen.findByText("Learn MSW")).toBeInTheDocument();

    expect(screen.getByText("Write integration tests")).toBeInTheDocument();

    expect(requestCount).toBe(2);
  });
  it("should update a task successfully using MSW and TanStack Query", async () => {
    const user = userEvent.setup();

    // Keep an updated copy of the task
    const [firstMockTask, secondMockTask] = mockTasks;

    if (!firstMockTask || !secondMockTask) {
      throw new Error("Mock tasks are missing.");
    }

    const originalDueAt = "2026-12-29T12:00:45.123Z";

    let updatedTask = {
      ...firstMockTask,
      dueAt: originalDueAt,
    };

    // Store the PUT request body for verification
    let updateRequestBody: unknown;

    server.use(
      // GET handler: return the current task data
      http.get("*/api/v1/tasks", () => {
        const tasks = [updatedTask, secondMockTask];

        return HttpResponse.json({
          data: tasks,
          nextCursor: null,
          totalTasks: tasks.length,
          completedTasks: tasks.filter((task) => task.completed).length,
          remainingTasks: tasks.filter((task) => !task.completed).length,
        });
      }),

      // PUT handler: update the task
      http.put("*/api/v1/tasks/:id", async ({ request }) => {
        const body = (await request.json()) as {
          title: string;
          description: string;
          completed: boolean;
        };

        updateRequestBody = body;

        updatedTask = {
          ...updatedTask,
          ...body,
        };

        return HttpResponse.json(updatedTask);
      }),
    );

    renderDashboard();

    // Wait until tasks are loaded
    const completeCheckbox = await screen.findByRole("checkbox", {
      name: /mark learn msw as complete/i,
    });

    // Click the checkbox to complete the task
    await user.click(completeCheckbox);

    // Verify that the task is now completed
    const completedCheckbox = await screen.findByRole("checkbox", {
      name: /mark learn msw as incomplete/i,
    });

    expect(completedCheckbox).toBeChecked();

    // Verify that the frontend sent the correct PUT request
    await waitFor(() => {
      expect(updateRequestBody).toEqual({
        title: "Learn MSW",
        description: "Practice API mocking",
        completed: true,
      });
    });

    // Verify that MSW updated the task
    expect(updatedTask.dueAt).toBe(originalDueAt);

    expect(updateRequestBody).not.toHaveProperty("dueAt");

    await waitFor(() => {
      expect(screen.getByText(/^Due:/)).toHaveAttribute("datetime", originalDueAt);
    });
  });
});
