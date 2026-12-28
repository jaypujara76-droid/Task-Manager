import dotenv from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const currentDir = dirname(fileURLToPath(import.meta.url));

dotenv.config({
  path: resolve(currentDir, "../../../.env"),
});

const { env } = await import("./config/env.js");

// Initialize Sentry before loading the application.
await import("./config/sentry.js");

const { logger } = await import("./config/logger.js");

// Import Redis connection function.
const { connectRedis } = await import("./config/redis.js");
const { connectTaskEvents } = await import("./services/task-events.service.js");
const { default: app } = await import("./app.js");

// Initialize Redis without blocking server startup.
void connectRedis();
void connectTaskEvents();
app.listen(env.PORT, () => {
  logger.info(
    {
      port: env.PORT,
      sentryEnabled: env.NODE_ENV !== "test" && Boolean(env.SENTRY_DSN),
    },
    "Server started successfully",
  );
});
