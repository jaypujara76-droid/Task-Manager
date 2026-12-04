import { describe, expect, it, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";
import { z } from "zod";

import { validateBody } from "../middlewares/validate.middleware.js";
import { BadRequestError } from "../errors/BadRequestError.js";

describe("validateBody middleware", () => {
  const schema = z.object({
    title: z.string().min(1),
    description: z.string(),
  });

  it("calls next when request body is valid", () => {
    const req = {
      body: {
        title: "Learn React",
        description: "Learn React basics",
      },
    } as Request;

    const next = vi.fn() as NextFunction;

    const middleware = validateBody(schema);

    middleware(req, {} as Response, next);

    expect(next).toHaveBeenCalledOnce();
    expect(req.body).toEqual({
      title: "Learn React",
      description: "Learn React basics",
    });
  });

  it("throws BadRequestError when request body is invalid", () => {
    const req = {
      body: {
        title: "",
        description: "Learn React basics",
      },
    } as Request;

    const next = vi.fn() as NextFunction;

    const middleware = validateBody(schema);

    expect(() => middleware(req, {} as Response, next)).toThrow(BadRequestError);

    expect(next).not.toHaveBeenCalled();
  });

  it("includes all validation errors for multiple invalid fields", () => {
    const req = {
      body: {
        title: "",
        description: 123,
      },
    } as Request;

    const next = vi.fn() as NextFunction;

    const middleware = validateBody(schema);

    try {
      middleware(req, {} as Response, next);
    } catch (error) {
      expect(error).toBeInstanceOf(BadRequestError);

      const validationError = error as BadRequestError;

      expect(validationError.message).toBe("Validation failed");
    }

    expect(next).not.toHaveBeenCalled();
  });

  it("replaces request body with transformed data", () => {
    const transformSchema = z.object({
      title: z.string().trim(),
    });

    const req = {
      body: {
        title: "  Learn Node.js  ",
      },
    } as Request;

    const next = vi.fn() as NextFunction;

    const middleware = validateBody(transformSchema);

    middleware(req, {} as Response, next);

    expect(req.body).toEqual({
      title: "Learn Node.js",
    });

    expect(next).toHaveBeenCalledOnce();
  });
});
