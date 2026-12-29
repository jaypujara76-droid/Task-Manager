import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import DashboardPage from "./dashboard-client";

// Create mock functions
const mocks = vi.hoisted(() => ({
  useQuery: vi.fn(),
  useMutation: vi.fn(),
  invalidateQueries: vi.fn(),
  clear: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
  getTasks: vi.fn(),
  replaceTask: vi.fn(),
  deleteTask: vi.fn(),
}));

// Mock TanStack Query
vi.mock("@tanstack/react-query", () => ({
  useQuery: mocks.useQuery,
  useMutation: mocks.useMutation,
  useQueryClient: () => ({
    invalidateQueries: mocks.invalidateQueries,
    clear: mocks.clear,
    setQueryData: vi.fn(),
  }),
}));

// Mock Next.js router
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: mocks.replace,
    refresh: mocks.refresh,
  }),
}));

// Mock API functions
vi.mock("@/lib/task-api", () => ({
  getTasks: mocks.getTasks,
  replaceTask: mocks.replaceTask,
  deleteTask: mocks.deleteTask,
}));

vi.mock("@/lib/auth-api", () => ({
  logout: vi.fn(),
}));

vi.mock("@/hooks/use-task-events", () => ({
  useTaskEvents: () => "connected",
}));

// Mock child components
vi.mock("@/components/tasks/task-form", () => ({
  default: () => <div>Create Task Form</div>,
}));

vi.mock("@/components/tasks/edit-task-form", () => ({
  default: () => <div>Edit Task Form</div>,
}));

beforeEach(() => {
  vi.clearAllMocks();
});

const mockUser = {
  id: 1,
  username: "testuser",
  email: "test@example.com",
  role: "user",
};

describe("DashboardPage", () => {
  it("should display the loading skeleton while tasks are loading", () => {
    mocks.useQuery.mockReturnValue({
      isPending: true,
      isFetching: true,
      isError: false,
      data: undefined,
      error: null,
      refetch: vi.fn(),
    });

    mocks.useMutation.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    });

    render(<DashboardPage user={mockUser} />);

    // Check that the loading skeleton is displayed
    expect(document.querySelector(".animate-pulse")).toBeInTheDocument();

    // Dashboard content should not be displayed yet
    // The dashboard shell should remain visible while tasks are loading.
    expect(screen.getByRole("heading", { name: "User Dashboard" })).toBeInTheDocument();

    expect(screen.getByRole("tablist", { name: "Dashboard sections" })).toBeInTheDocument();

    expect(screen.getByRole("status", { name: "Loading tasks" })).toBeInTheDocument();

    // The empty state should not appear before loading finishes.
    expect(screen.queryByText("No tasks yet")).not.toBeInTheDocument();
  });
});

it("should display an empty state when there are no tasks", () => {
  mocks.useQuery.mockReturnValue({
    isPending: false,
    isFetching: false,
    isError: false,
    data: {
      data: [],
      nextCursor: null,
      totalTasks: 0,
      completedTasks: 0,
      remainingTasks: 0,
    },
    error: null,
    refetch: vi.fn(),
  });

  mocks.useMutation.mockReturnValue({
    mutate: vi.fn(),
    isPending: false,
  });

  render(<DashboardPage user={mockUser} />);

  expect(screen.getByText("No tasks yet")).toBeInTheDocument();

  expect(screen.getByText("Create your first task to get started.")).toBeInTheDocument();
});

it("should display an error message and retry button when loading tasks fails", async () => {
  const refetchMock = vi.fn();

  mocks.useQuery.mockReturnValue({
    isPending: false,
    isFetching: false,
    isError: true,
    data: undefined,
    error: new Error("Failed to load tasks"),
    refetch: refetchMock,
  });

  mocks.useMutation.mockReturnValue({
    mutate: vi.fn(),
    isPending: false,
  });

  render(<DashboardPage user={mockUser} />);

  expect(screen.getByRole("alert")).toHaveTextContent("Failed to load tasks");

  expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();

  const user = userEvent.setup();

  await user.click(screen.getByRole("button", { name: /retry/i }));

  expect(refetchMock).toHaveBeenCalledTimes(1);
});
