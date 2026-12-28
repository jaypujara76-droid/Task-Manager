import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import cookieParser from "cookie-parser";

import healthRouter from "./routes/health.routes.js";
import taskRouter from "./routes/task.routes.js";
import authRouter from "./routes/auth.routes.js";
import adminRouter from "./routes/admin.routes.js";
import attachmentRouter from "./routes/attachment.routes.js";
import eventsRouter from "./routes/events.routes.js";

import { logger } from "./middlewares/logger.middleware.js";
import { errorHandler } from "./middlewares/error.middleware.js";
import swaggerUi from "swagger-ui-express";
import { openApiDocument } from "./docs/openapi.js";
import { env } from "./config/env.js";
const app = express();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,

  // Only allow the configurable limit in development.
  // Production and API unit tests retain the existing protection.
  limit: env.NODE_ENV === "development" ? env.LOGIN_RATE_LIMIT : 10,

  standardHeaders: "draft-8",
  legacyHeaders: false,

  message: {
    success: false,
    message: "Too many login attempts. Please try again later.",
  },
});

// Request logger must run before other middleware.
app.use(logger);

app.use(helmet());

app.use(
  cors({
    origin: env.CORS_ORIGINS,
    credentials: true,
    exposedHeaders: ["X-Request-ID", "X-Cache"],
  }),
);

// Limit incoming JSON request bodies to 10 KB.
app.use(express.json({ limit: "10kb" }));

app.use(cookieParser());

// Swagger API documentation
app.use("/docs", swaggerUi.serve, swaggerUi.setup(openApiDocument));

// Raw OpenAPI specification
app.get("/docs.json", (_req, res) => {
  res.json(openApiDocument);
});
// Routes
app.use(healthRouter);

app.use("/api/v1/login", loginLimiter);
app.use("/api/v1/admin", adminRouter);

app.use("/api/v1", authRouter);
app.use("/api/v1/events", eventsRouter);

app.use("/api/v1/tasks", attachmentRouter);
app.use("/api/v1/tasks", taskRouter);

app.use(errorHandler);

export default app;
