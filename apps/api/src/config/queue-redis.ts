import { Redis } from "ioredis";

import { env } from "./env.js";
import { logger } from "./logger.js";

function getRedisUrl(): string {
  if (!env.REDIS_URL) {
    throw new Error("REDIS_URL is required for background jobs");
  }

  return env.REDIS_URL;
}

// Redis connection used by queue producers.
export function createQueueRedisConnection(): Redis {
  const connection = new Redis(getRedisUrl(), {
    connectTimeout: 3000,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,

    retryStrategy(times) {
      return Math.min(times * 500, 5000);
    },
  });

  connection.on("error", (error) => {
    logger.warn({ errorType: error.name }, "Queue Redis connection error");
  });

  connection.on("ready", () => {
    logger.info("Queue Redis connection ready");
  });

  return connection;
}

// Redis connection used by background workers.
export function createWorkerRedisConnection(): Redis {
  const connection = new Redis(getRedisUrl(), {
    connectTimeout: 3000,
    maxRetriesPerRequest: null,
    enableOfflineQueue: true,

    retryStrategy(times) {
      return Math.min(times * 500, 5000);
    },
  });

  connection.on("error", (error) => {
    logger.warn({ errorType: error.name }, "Worker Redis connection error");
  });

  connection.on("ready", () => {
    logger.info("Worker Redis connection ready");
  });

  return connection;
}
