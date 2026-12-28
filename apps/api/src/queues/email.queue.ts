import { Queue } from "bullmq";

import { createQueueRedisConnection } from "../config/queue-redis.js";
import { logger } from "../config/logger.js";

export const EMAIL_QUEUE_NAME = "task-manager-email";

export interface EmailJobData {
  to: string;
  subject: string;
  text: string;
}

export interface TaskReminderJobData {
  taskId: number;
  dueAt: string;
}

export type EmailQueueJobData = EmailJobData | TaskReminderJobData | Record<string, never>;

export function createEmailQueue() {
  const connection = createQueueRedisConnection();

  const queue = new Queue<EmailQueueJobData>(EMAIL_QUEUE_NAME, {
    connection,

    defaultJobOptions: {
      attempts: 3,

      backoff: {
        type: "exponential",
        delay: 2000,
      },

      removeOnComplete: {
        age: 86400,
        count: 1000,
      },

      removeOnFail: {
        age: 604800,
        count: 5000,
      },
    },
  });

  queue.on("error", (error) => {
    logger.error({ errorType: error.name }, "Email queue error");
  });

  return { queue, connection };
}
