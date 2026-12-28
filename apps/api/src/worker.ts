import dotenv from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const currentDir = dirname(fileURLToPath(import.meta.url));

dotenv.config({
  path: resolve(currentDir, "../../../.env"),
});

const { logger } = await import("./config/logger.js");

const { env } = await import("./config/env.js");

const { emailTransporter } = await import("./config/email.js");

const { default: prisma } = await import("./lib/prisma.js");

const { createEmailWorker } = await import("./workers/email.worker.js");

const { registerTaskReminderScheduler } = await import("./schedulers/task-reminder.scheduler.js");

if (env.TASK_REMINDERS_ENABLED && !emailTransporter) {
  throw new Error("Task reminders require email configuration");
}

const { worker, connection, queue, queueConnection } = createEmailWorker();

let shuttingDown = false;

async function shutdown(signal: string) {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;

  logger.info({ signal }, "Background worker shutting down");

  try {
    await worker.close();
    await queue.close();

    await prisma.$disconnect();

    logger.info("Background worker stopped successfully");
  } catch (error) {
    logger.error(
      {
        errorType: error instanceof Error ? error.name : "UnknownError",
      },
      "Worker shutdown failed",
    );

    process.exitCode = 1;
  } finally {
    connection.disconnect();
    queueConnection.disconnect();
    emailTransporter?.close();
  }
}

process.once("SIGINT", () => {
  void shutdown("SIGINT");
});

process.once("SIGTERM", () => {
  void shutdown("SIGTERM");
});

try {
  await worker.waitUntilReady();
  await queue.waitUntilReady();

  await registerTaskReminderScheduler(queue);

  logger.info(
    {
      remindersEnabled: env.TASK_REMINDERS_ENABLED,
    },
    "Background worker started",
  );
} catch (error) {
  logger.error(
    {
      errorType: error instanceof Error ? error.name : "UnknownError",
    },
    "Background worker startup failed",
  );

  process.exitCode = 1;

  await shutdown("startup-failure");
}
