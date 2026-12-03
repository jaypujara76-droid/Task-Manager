import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { getSession } from "@/lib/auth";
import { ActionError, safeAction } from "../safe-actions";

import { initialActionState } from "@/app/dashboard/task-action-state";

vi.mock("server-only", () => ({}));

vi.mock("@/lib/auth", () => ({
  getSession: vi.fn(),
}));

const mockSession = {
  id: 1,
  role: "user",
} as NonNullable<Awaited<ReturnType<typeof getSession>>>;

const schema = z.object({
  title: z.string().min(1, "Please enter a task title."),
});

const getInput = (formData: FormData) => ({
  title: formData.get("title"),
});

function createFormData(title?: string) {
  const formData = new FormData();

  if (title !== undefined) {
    formData.set("title", title);
  }

  return formData;
}

describe("safeAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(getSession).mockResolvedValue(mockSession);
  });

  it("should reject unauthenticated users", async () => {
    vi.mocked(getSession).mockResolvedValue(null);

    const handler = vi.fn();

    const action = safeAction(schema, getInput, handler);

    const result = await action(initialActionState, createFormData("Learn Next.js"));

    expect(result.ok).toBe(false);

    expect(result.errors.form).toEqual(["Your session has expired. Please log in again."]);

    expect(handler).not.toHaveBeenCalled();
  });

  it("should return validation errors for invalid input", async () => {
    const handler = vi.fn();

    const action = safeAction(schema, getInput, handler);

    const result = await action(initialActionState, createFormData(""));

    expect(result.ok).toBe(false);

    expect(result.errors.title).toEqual(["Please enter a task title."]);

    expect(handler).not.toHaveBeenCalled();
  });

  it("should execute the handler for valid input", async () => {
    const handler = vi.fn().mockResolvedValue(undefined);

    const action = safeAction(schema, getInput, handler);

    const result = await action(initialActionState, createFormData("Learn TypeScript"));

    expect(result).toEqual({
      ok: true,
      errors: {},
    });

    expect(handler).toHaveBeenCalledOnce();
  });

  it("should pass validated data and session to the handler", async () => {
    const handler = vi.fn().mockResolvedValue(undefined);

    const action = safeAction(schema, getInput, handler);

    await action(initialActionState, createFormData("Build Task Manager"));

    expect(handler).toHaveBeenCalledWith({ title: "Build Task Manager" }, mockSession);
  });

  it("should handle expected ActionError errors", async () => {
    const handler = vi.fn().mockRejectedValue(new ActionError("Task could not be created."));

    const action = safeAction(schema, getInput, handler);

    const result = await action(initialActionState, createFormData("Learn React"));

    expect(result.ok).toBe(false);

    expect(result.errors.form).toEqual(["Task could not be created."]);
  });

  it("should handle unexpected errors", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const handler = vi.fn().mockRejectedValue(new Error("Database connection failed"));

    const action = safeAction(schema, getInput, handler);

    const result = await action(initialActionState, createFormData("Learn Prisma"));

    expect(result.ok).toBe(false);

    expect(result.errors.form).toEqual(["Something went wrong. Please try again."]);

    expect(consoleSpy).toHaveBeenCalled();

    consoleSpy.mockRestore();
  });
  it("should handle errors thrown during authentication", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    vi.mocked(getSession).mockRejectedValue(new Error("Authentication service unavailable"));

    const handler = vi.fn();
    const action = safeAction(schema, getInput, handler);

    const result = await action(initialActionState, createFormData("Learn Next.js"));

    expect(result.ok).toBe(false);
    expect(result.errors.form).toEqual(["Something went wrong. Please try again."]);
    expect(handler).not.toHaveBeenCalled();

    consoleSpy.mockRestore();
  });

  it("should handle errors thrown during input extraction", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const failingGetInput = () => {
      throw new Error("Input extraction failed");
    };

    const handler = vi.fn();
    const action = safeAction(schema, failingGetInput, handler);

    const result = await action(initialActionState, createFormData("Learn Next.js"));

    expect(result.ok).toBe(false);
    expect(result.errors.form).toEqual(["Something went wrong. Please try again."]);
    expect(handler).not.toHaveBeenCalled();

    consoleSpy.mockRestore();
  });
});
