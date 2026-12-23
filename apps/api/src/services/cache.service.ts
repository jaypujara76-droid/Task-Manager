import { z } from "zod";

import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { redis } from "../config/redis.js";

export async function getCache<T>(key: string, schema: z.ZodType<T>): Promise<T | null> {
  if (!redis || redis.status !== "ready") {
    return null;
  }

  try {
    const cachedValue = await redis.get(key);

    if (cachedValue === null) {
      return null;
    }

    const parsed = schema.safeParse(JSON.parse(cachedValue));

    if (!parsed.success) {
      logger.warn("Invalid cached data");
      return null;
    }

    return parsed.data;
  } catch {
    logger.warn("Failed to retrieve cached data");
    return null;
  }
}

export async function setCache<T>(
  key: string,
  value: T,
  ttl: number = env.CACHE_TTL_SECONDS,
): Promise<boolean> {
  if (!redis || redis.status !== "ready") {
    return false;
  }

  try {
    await redis.set(key, JSON.stringify(value), "EX", ttl);

    return true;
  } catch {
    logger.warn("Failed to store cached data");
    return false;
  }
}

export async function deleteCache(...keys: string[]): Promise<boolean> {
  if (keys.length === 0) {
    return true;
  }

  if (!redis || redis.status !== "ready") {
    return false;
  }

  try {
    await redis.del(...keys);

    return true;
  } catch {
    logger.warn("Failed to invalidate cached data");
    return false;
  }
}
