import { describe, expect, it, vi, beforeEach } from "vitest";
import type { Request, Response, NextFunction } from "express";

import { errorHandler } from "../middlewares/error.middleware.js";
import { AppError } from "../errors/AppError.js";
import { BadRequestError } from "../errors/BadRequestError.js";
import { ForbiddenError } from "../errors/ForbiddenError.js";
import { logger } from "../config/logger.js";
import { captureApplicationError } from "../config/sentry.js";

vi.mock("../config/sentry.js", () => ({
  captureApplicationError: vi.fn(),
}));
vi.mock("../config/logger.js", () => ({
  logger: {
    error: vi.fn(),
  },
}));

describe("errorHandler middleware", () => {
  let res: {
    status: ReturnType<typeof vi.fn>;
    json: ReturnType<typeof vi.fn>;
    headersSent: boolean;
  };

  let next: NextFunction;

  beforeEach(() => {
    vi.clearAllMocks();

    res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
      headersSent: false,
    };

    next = vi.fn();
  });

  it("handles BadRequestError with validation details", () => {
    const error = new BadRequestError("Validation failed", [
      {
        field: "title",
        message: "Title is required",
      },
    ]);

    errorHandler(error, {} as Request, res as unknown as Response, next);

    expect(res.status).toHaveBeenCalledWith(400);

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

    expect(logger.error).not.toHaveBeenCalled();
  });

  it("handles other AppError instances", () => {
    const error = new ForbiddenError("Access denied");

    errorHandler(error, {} as Request, res as unknown as Response, next);

    expect(res.status).toHaveBeenCalledWith(403);

    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Access denied",
    });

    expect(logger.error).not.toHaveBeenCalled();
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

  it("logs unexpected errors using the global logger", () => {
    const error = new Error("Unexpected database error");

    errorHandler(error, {} as Request, res as unknown as Response, next);

    expect(logger.error).toHaveBeenCalledWith(
      {
        errorType: "Error",
        statusCode: 500,
      },
      "Application error",
    );
  });

  it("uses the request-specific logger when available", () => {
    const requestLogger = {
      error: vi.fn(),
    };

    const req = {
      log: requestLogger,
    } as unknown as Request;

    errorHandler(new Error("Unexpected error"), req, res as unknown as Response, next);

    expect(requestLogger.error).toHaveBeenCalledWith(
      {
        errorType: "Error",
        statusCode: 500,
      },
      "Application error",
    );

    expect(logger.error).not.toHaveBeenCalled();
  });

  it("delegates errors when headers have already been sent", () => {
    res.headersSent = true;

    const error = new Error("Response already started");

    errorHandler(error, {} as Request, res as unknown as Response, next);

    expect(next).toHaveBeenCalledWith(error);
    expect(res.status).not.toHaveBeenCalled();
    expect(res.json).not.toHaveBeenCalled();
  });

  it("logs server-side AppErrors without exposing internal messages", () => {
    const error = new AppError("Internal database details", 503);

    errorHandler(error, {} as Request, res as unknown as Response, next);

    expect(logger.error).toHaveBeenCalledWith(
      {
        errorType: "AppError",
        statusCode: 503,
      },
      "Application error",
    );

    expect(res.status).toHaveBeenCalledWith(503);

    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Internal Server Error",
    });
  });
  it("handles malformed JSON with HTTP 400", () => {
    const error = Object.assign(new SyntaxError("Unexpected token"), {
      type: "entity.parse.failed",
      status: 400,
    });

    errorHandler(error, {} as Request, res as unknown as Response, next);

    expect(res.status).toHaveBeenCalledWith(400);

    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Invalid JSON request body",
    });

    expect(logger.error).not.toHaveBeenCalled();
  });

  it("handles oversized request bodies with HTTP 413", () => {
    const error = Object.assign(new Error("Request entity too large"), {
      type: "entity.too.large",
      status: 413,
    });

    errorHandler(error, {} as Request, res as unknown as Response, next);

    expect(res.status).toHaveBeenCalledWith(413);

    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Request body is too large",
    });

    expect(logger.error).not.toHaveBeenCalled();
  });
  it("reports unexpected errors to Sentry with request context", () => {
    const error = new Error("Unexpected database error");

    const req = {
      id: "test-request-id",
      method: "POST",
    } as Request;

    errorHandler(error, req, res as unknown as Response, next);

    expect(captureApplicationError).toHaveBeenCalledWith(error, {
      requestId: "test-request-id",
      method: "POST",
      statusCode: 500,
    });
  });

  it("does not report expected client errors to Sentry", () => {
    const error = new ForbiddenError("Access denied");

    errorHandler(error, {} as Request, res as unknown as Response, next);

    expect(captureApplicationError).not.toHaveBeenCalled();
  });

  it("reports server-side AppErrors to Sentry", () => {
    const error = new AppError("Service unavailable", 503);

    const req = {
      id: "test-request-id",
      method: "GET",
    } as Request;

    errorHandler(error, req, res as unknown as Response, next);

    expect(captureApplicationError).toHaveBeenCalledWith(error, {
      requestId: "test-request-id",
      method: "GET",
      statusCode: 503,
    });
  });
});
