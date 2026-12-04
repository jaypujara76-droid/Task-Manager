import { describe, expect, it, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";

import { authorize } from "../middlewares/authorize.middleware.js";
import { ForbiddenError } from "../errors/ForbiddenError.js";

function createRequest(role?: "admin" | "user"): Request {
  return {
    user: role
      ? {
          userId: 1,
          username: role,
          role,
        }
      : undefined,
  } as unknown as Request;
}

describe("authorize middleware", () => {
  it("allows admin only to access admin only routes ", () => {
    const req = createRequest("admin");
    const next = vi.fn() as NextFunction;

    const middleware = authorize("admin");

    middleware(req, {} as Response, next);

    expect(next).toHaveBeenCalledOnce();
    expect(next).toHaveBeenCalledWith();
  });

  it("rejects normal user from accessing admin only routes", () => {
    const req = createRequest("user");
    const next = vi.fn() as NextFunction;

    const middleware = authorize("admin");

    expect(() => middleware(req, {} as Response, next)).toThrow(ForbiddenError);

    expect(next).not.toHaveBeenCalled();
  });

  it("allows a normal user to access user only routes", () => {
    const req = createRequest("user");
    const next = vi.fn() as NextFunction;

    const middleware = authorize("user");

    middleware(req, {} as Response, next);
    expect(next).toHaveBeenCalledOnce();
  });

  it("allows users with any of the specified roles", () => {
    const req = createRequest("user");
    const next = vi.fn() as NextFunction;
    const middleware = authorize("admin", "user");

    middleware(req, {} as Response, next);

    expect(next).toHaveBeenCalledOnce();
  });

  it("rejects requests when req.user is missing", () => {
    const req = createRequest();
    const next = vi.fn() as NextFunction;

    const middleware = authorize("admin");

    expect(() => middleware(req, {} as Response, next)).toThrow(ForbiddenError);

    expect(next).not.toHaveBeenCalled();
  });
});
