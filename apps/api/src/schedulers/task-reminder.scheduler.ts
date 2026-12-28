import type { Queue } from "bullmq";

import { env } from "../config/env.js";
import { logger } from "../config/logger.js";

import type { EmailQueueJobData } from "../queues/email.queue.js";

export const TASK_REMINDER_SCHEDULER_ID = "task-reminder-scheduler";

export async function registerTaskReminderScheduler(queue: Queue<EmailQueueJobData>) {
  if (!env.TASK_REMINDERS_ENABLED) {
    await queue.removeJobScheduler(TASK_REMINDER_SCHEDULER_ID);

    logger.info("Task reminder scheduler disabled");

    return;
  }

  await queue.upsertJobScheduler(
    TASK_REMINDER_SCHEDULER_ID,

    {
      every: env.TASK_REMINDER_INTERVAL_MS,
    },

    {
      name: "scan-task-reminders",
      data: {},
    },
  );

  logger.info(
    {
      schedulerId: TASK_REMINDER_SCHEDULER_ID,
      intervalMs: env.TASK_REMINDER_INTERVAL_MS,
      reminderMinutes: env.TASK_REMINDER_MINUTES,
    },
    "Task reminder scheduler registered",
  );
}
