import { Worker, UnrecoverableError } from "bullmq";
import { z } from "zod";

import { createWorkerRedisConnection } from "../config/queue-redis.js";
import { logger } from "../config/logger.js";

import {
  EMAIL_QUEUE_NAME,
  createEmailQueue,
  type EmailQueueJobData,
} from "../queues/email.queue.js";

import { queueDueSoonReminders, processTaskReminder } from "../services/task-reminder.service.js";

const reminderJobSchema = z.object({
  taskId: z.number().int().positive(),
  dueAt: z.string().datetime(),
});

export function createEmailWorker() {
  const connection = createWorkerRedisConnection();

  const { queue, connection: queueConnection } = createEmailQueue();

  const worker = new Worker<EmailQueueJobData>(
    EMAIL_QUEUE_NAME,

    async (job) => {
      logger.info(
        {
          jobId: job.id,
          jobName: job.name,
          attempt: job.attemptsMade + 1,
        },
        "Processing background job",
      );

      switch (job.name) {
        case "scan-task-reminders": {
          return queueDueSoonReminders(queue);
        }

        case "task-due-soon": {
          const result = reminderJobSchema.safeParse(job.data);

          if (!result.success) {
            throw new UnrecoverableError("Invalid task reminder job data");
          }

          return processTaskReminder(result.data);
        }

        default: {
          throw new UnrecoverableError("Unsupported background job");
        }
      }
    },

    {
      connection,
      concurrency: 2,
    },
  );

  worker.on("completed", (job) => {
    logger.info(
      {
        jobId: job.id,
        jobName: job.name,
        attemptsMade: job.attemptsMade,
      },
      "Background job completed",
    );
  });

  worker.on("failed", (job, error) => {
    logger.warn(
      {
        jobId: job?.id,
        jobName: job?.name,
        attemptsMade: job?.attemptsMade,
        maxAttempts: job?.opts.attempts,
        errorType: error.name,
      },
      "Background job attempt failed",
    );
  });

  worker.on("error", (error) => {
    logger.error({ errorType: error.name }, "Background worker error");
  });

  return {
    worker,
    connection,
    queue,
    queueConnection,
  };
}
