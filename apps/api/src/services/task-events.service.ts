import { randomUUID } from "node:crypto";
import { Redis } from "ioredis";
import { z } from "zod";

import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { redis, isRedisReady } from "../config/redis.js";

import { broadcastTaskEvent, type TaskEvent } from "./sse.service.js";

const TASK_EVENTS_CHANNEL = "task-manager:events:tasks";

const instanceId = randomUUID();

const taskEventSchema = z.object({
  origin: z.string().uuid(),
  type: z.enum(["task.created", "task.updated", "task.deleted"]),
  taskId: z.number().int().positive(),
  ownerId: z.number().int().positive(),
});

let subscriber: Redis | null = null;

export async function connectTaskEvents(): Promise<void> {
  if (env.NODE_ENV === "test" || !env.REDIS_URL || subscriber) {
    return;
  }

  const connection = new Redis(env.REDIS_URL, {
    lazyConnect: true,
    connectTimeout: 3000,
    commandTimeout: 3000,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    autoResubscribe: true,

    retryStrategy(times) {
      return Math.min(times * 500, 5000);
    },
  });

  subscriber = connection;

  connection.on("error", (error) => {
    logger.warn({ errorType: error.name }, "Task events subscriber error");
  });

  connection.on("message", (channel, message) => {
    if (channel !== TASK_EVENTS_CHANNEL) {
      return;
    }

    try {
      const result = taskEventSchema.safeParse(JSON.parse(message));

      if (!result.success) {
        logger.warn("Invalid realtime event received");
        return;
      }

      const event = result.data;

      // Ignore events already delivered locally.
      if (event.origin === instanceId) {
        return;
      }

      broadcastTaskEvent(event);
    } catch {
      logger.warn("Unable to process realtime event");
    }
  });

  connection.on("ready", () => {
    void connection
      .subscribe(TASK_EVENTS_CHANNEL)
      .then(() => {
        logger.info("Redis task events subscriber ready");
      })
      .catch(() => {
        logger.warn("Unable to subscribe to task events");
      });
  });

  try {
    await connection.connect();
  } catch {
    logger.warn("Redis realtime unavailable; local SSE remains active");
  }
}

export async function publishTaskEvent(event: TaskEvent): Promise<void> {
  // Always notify clients connected to this API instance.
  broadcastTaskEvent(event);

  // Redis is optional for single-instance operation.
  if (!redis || !isRedisReady()) {
    return;
  }

  try {
    await redis.publish(
      TASK_EVENTS_CHANNEL,
      JSON.stringify({
        ...event,
        origin: instanceId,
      }),
    );
  } catch {
    logger.warn({ eventType: event.type }, "Unable to publish task event to Redis");
  }
}

export function disconnectTaskEvents(): void {
  subscriber?.disconnect();
  subscriber = null;
}
