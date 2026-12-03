import { beforeEach, describe, expect, it, vi } from "vitest";

import { render, screen, waitFor } from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import { createTaskDirectAction } from "@/app/dashboard/prisma/actions";

import TaskForm from "./task-form";

// Mock functions
const mocks = vi.hoisted(() => ({
  invalidateQueries: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

// Mock Server Action
vi.mock("@/app/dashboard/prisma/actions", () => ({
  createTaskDirectAction: vi.fn(),
}));

// Mock TanStack Query
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({
    invalidateQueries: mocks.invalidateQueries,
  }),
}));

// Mock Sonner toast
vi.mock("sonner", () => ({
  toast: {
    success: mocks.toastSuccess,
    error: mocks.toastError,
  },
}));

const mockedCreateTaskAction = vi.mocked(createTaskDirectAction);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("TaskForm", () => {
  // Test 1: Render the form
  it("should render the task form correctly", () => {
    render(<TaskForm />);

    expect(screen.getByRole("textbox", { name: /task title/i })).toBeInTheDocument();

    expect(screen.getByRole("textbox", { name: /description/i })).toBeInTheDocument();

    expect(screen.getByRole("button", { name: /add task/i })).toBeInTheDocument();
  });

  // Test 2: Enter task details
  it("should allow users to enter task details", async () => {
    const user = userEvent.setup();

    render(<TaskForm />);

    const titleInput = screen.getByRole("textbox", {
      name: /task title/i,
    });

    const descriptionInput = screen.getByRole("textbox", {
      name: /description/i,
    });

    await user.type(titleInput, "Learn React Testing Library");

    await user.type(descriptionInput, "Practice testing React components");

    expect(titleInput).toHaveValue("Learn React Testing Library");

    expect(descriptionInput).toHaveValue("Practice testing React components");
  });

  // Test 3: Validation error
  it("should display validation errors when submission fails", async () => {
    const user = userEvent.setup();

    mockedCreateTaskAction.mockResolvedValue({
      ok: false,
      errors: {
        title: ["Task title is required"],
      },
    });

    render(<TaskForm />);

    const titleInput = screen.getByRole("textbox", {
      name: /task title/i,
    });

    await user.click(screen.getByRole("button", { name: /add task/i }));

    expect(await screen.findByText("Task title is required")).toBeInTheDocument();

    expect(titleInput).toHaveValue("");

    expect(mocks.toastError).toHaveBeenCalledWith("Task title is required");
  });

  // Test 4: Successful submission
  it("should reset the form after successful submission", async () => {
    const user = userEvent.setup();

    mockedCreateTaskAction.mockResolvedValue({
      ok: true,
      errors: {},
    });

    render(<TaskForm />);

    const titleInput = screen.getByRole("textbox", {
      name: /task title/i,
    });

    const descriptionInput = screen.getByRole("textbox", {
      name: /description/i,
    });

    await user.type(titleInput, "Learn React Testing Library");

    await user.type(descriptionInput, "Practice component testing");

    await user.click(screen.getByRole("button", { name: /add task/i }));

    await waitFor(() => {
      expect(titleInput).toHaveValue("");
      expect(descriptionInput).toHaveValue("");
    });

    expect(mocks.toastSuccess).toHaveBeenCalledWith("Task created successfully!");

    expect(mocks.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ["tasks"],
    });
  });
});
