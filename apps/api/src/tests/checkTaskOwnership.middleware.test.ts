import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";

const prismaMocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
}));

vi.mock("../lib/prisma.js", () => ({
  default: {
    task: {
      findUnique: prismaMocks.findUnique,
    },
  },
}));

import { checkTaskOwnership } from "../middlewares/checkTaskOwnership.middleware.js";
import { NotFoundError } from "../errors/NotFoundError.js";
import { ForbiddenError } from "../errors/ForbiddenError.js";

function createRequest(userId: number, role: "user" | "admin" = "user"): Request {
  return {
    params: {
      id: "1",
    },
    user: {
      userId,
      username: role === "admin" ? "admin" : "jay",
      role,
    },
  } as unknown as Request;
}

describe("checkTaskOwnership middleware", () => {
  let next: NextFunction;

  beforeEach(() => {
    vi.clearAllMocks();
    next = vi.fn();

    prismaMocks.findUnique.mockResolvedValue({
      id: 1,
      userId: 1,
    });
  });

  it("forwards NotFoundError when the task does not exist", async () => {
    prismaMocks.findUnique.mockResolvedValue(null);

    await checkTaskOwnership(createRequest(1), {} as Response, next);

    expect(next).toHaveBeenCalledWith(expect.any(NotFoundError));
  });

  it("allows an admin to access any task", async () => {
    prismaMocks.findUnique.mockResolvedValue({
      id: 1,
      userId: 100,
    });

    await checkTaskOwnership(createRequest(2, "admin"), {} as Response, next);

    expect(next).toHaveBeenCalledOnce();
    expect(next).toHaveBeenCalledWith();
  });

  it("allows a user to access their own task", async () => {
    await checkTaskOwnership(createRequest(1), {} as Response, next);

    expect(next).toHaveBeenCalledOnce();
    expect(next).toHaveBeenCalledWith();
  });

  it("forwards ForbiddenError when a user accesses another user's task", async () => {
    prismaMocks.findUnique.mockResolvedValue({
      id: 1,
      userId: 100,
    });

    await checkTaskOwnership(createRequest(1), {} as Response, next);

    expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError));
  });

  it("forwards database errors to the next middleware", async () => {
    const databaseError = new Error("Database connection failed");

    prismaMocks.findUnique.mockRejectedValue(databaseError);

    await checkTaskOwnership(createRequest(1), {} as Response, next);

    expect(next).toHaveBeenCalledWith(databaseError);
  });
});
