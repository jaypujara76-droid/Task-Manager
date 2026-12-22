import { Router } from "express";
import type { Request, Response } from "express";

import type { HealthResponse, ReadinessResponse } from "../types/health.js";

import { checkDatabaseReadiness } from "../lib/database-readiness.js";

const router = Router();

// Liveness check
router.get("/health", (_req: Request, res: Response<HealthResponse>) => {
  const response: HealthResponse = {
    status: "ok",
    message: "Server is working",
  };

  res.json(response);
});

// Readiness check
router.get("/ready", async (req: Request, res: Response<ReadinessResponse>) => {
  try {
    await checkDatabaseReadiness();

    res.status(200).json({
      status: "ready",
      database: "up",
    });
  } catch {
    req.log.warn(
      {
        dependency: "postgresql",
      },
      "Database readiness check failed",
    );

    res.status(503).json({
      status: "not_ready",
      database: "down",
    });
  }
});

export default router;
