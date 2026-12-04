import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import type { Request, Response, NextFunction } from "express";

import { errorHandler } from "../middlewares/error.middleware.js";
import { BadRequestError } from "../errors/BadRequestError.js";
import { ForbiddenError } from "../errors/ForbiddenError.js";

describe("errorHandler middleware", () => {
  let res: {
    status: ReturnType<typeof vi.fn>;
    json: ReturnType<typeof vi.fn>;
  };

  let next: NextFunction;
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    };

    next = vi.fn();

    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("handles BadRequestError with validation details", () => {
    const error = new BadRequestError("Validation failed", [
      {
        field: "title",
        message: "Title is required",
      },
    ]);

    errorHandler(error, {} as Request, res as unknown as Response, next);

    expect(res.status).toHaveBeenCalledWith(error.statusCode);

    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Validation failed",
      errors: [
        {
          field: "title",
          message: "Title is required",
        },
      ],
    });

    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("handles other AppError instances", () => {
    const error = new ForbiddenError("Access denied");

    errorHandler(error, {} as Request, res as unknown as Response, next);

    expect(res.status).toHaveBeenCalledWith(error.statusCode);

    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Access denied",
    });

    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it("handles unexpected errors with HTTP 500", () => {
    const error = new Error("Database connection failed");

    errorHandler(error, {} as Request, res as unknown as Response, next);

    expect(res.status).toHaveBeenCalledWith(500);

    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Internal Server Error",
    });
  });

  it("logs unexpected errors", () => {
    const error = new Error("Unexpected database error");

    errorHandler(error, {} as Request, res as unknown as Response, next);

    expect(consoleErrorSpy).toHaveBeenCalledWith(error);
  });
});
