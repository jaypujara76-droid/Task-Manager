import { Redis } from "ioredis";

import { env } from "./env.js";
import { logger } from "./logger.js";

export const redis =
  env.NODE_ENV !== "test" && env.REDIS_URL
    ? new Redis(env.REDIS_URL, {
        lazyConnect: true,
        connectTimeout: 3000,
        commandTimeout: 1000,
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false,

        retryStrategy(times) {
          return Math.min(times * 500, 5000);
        },
      })
    : null;

if (redis) {
  redis.on("connect", () => {
    logger.info("Redis connection established");
  });

  redis.on("ready", () => {
    logger.info("Redis is ready to accept commands");
  });

  redis.on("error", (error) => {
    logger.warn({ errorType: error.name }, "Redis connection error");
  });

  redis.on("reconnecting", (delay: number) => {
    logger.debug({ delay }, "Reconnecting to Redis");
  });

  redis.on("end", () => {
    logger.warn("Redis connection closed");
  });
}

export async function connectRedis(): Promise<void> {
  if (!redis) {
    logger.info("Redis caching is disabled");
    return;
  }

  if (redis.status !== "wait") {
    return;
  }

  try {
    await redis.connect();
  } catch {
    logger.warn("Redis unavailable; application will continue without cache");
  }
}

export function isRedisReady(): boolean {
  return redis?.status === "ready";
}
