import type { Request, Response, NextFunction } from "express";

import { AppError } from "../errors/AppError.js";
import { BadRequestError } from "../errors/BadRequestError.js";
import { logger } from "../config/logger.js";
import { captureApplicationError } from "../config/sentry.js";

type HttpParsingError = Error & {
  type?: string;
  status?: number;
};

export const errorHandler = (err: Error, req: Request, res: Response, next: NextFunction) => {
  const requestLogger = req.log ?? logger;

  const parsingError = err as HttpParsingError;

  const isInvalidJson = parsingError.type === "entity.parse.failed" && parsingError.status === 400;

  const isPayloadTooLarge = parsingError.type === "entity.too.large" && parsingError.status === 413;

  // Log unexpected errors and server-side application errors.
  if (
    !isInvalidJson &&
    !isPayloadTooLarge &&
    (!(err instanceof AppError) || err.statusCode >= 500)
  ) {
    const statusCode = err instanceof AppError ? err.statusCode : 500;

    requestLogger.error(
      {
        errorType: err.name,
        statusCode,
      },
      "Application error",
    );

    captureApplicationError(err, {
      ...(req.id !== undefined && {
        requestId: String(req.id),
      }),
      method: req.method,
      statusCode,
    });
  }

  // Delegate if the response has already started.
  if (res.headersSent) {
    next(err);
    return;
  }

  // Handle malformed JSON.
  if (isInvalidJson) {
    res.status(400).json({
      success: false,
      message: "Invalid JSON request body",
    });

    return;
  }

  // Handle oversized request bodies.
  if (isPayloadTooLarge) {
    res.status(413).json({
      success: false,
      message: "Request body is too large",
    });

    return;
  }

  // Handle validation errors.
  if (err instanceof BadRequestError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      errors: err.errors,
    });

    return;
  }

  // Handle known application errors.
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.statusCode >= 500 ? "Internal Server Error" : err.message,
    });

    return;
  }

  // Handle unexpected errors.
  res.status(500).json({
    success: false,
    message: "Internal Server Error",
  });
};
