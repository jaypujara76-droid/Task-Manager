import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const mockRedis = vi.hoisted(() => ({
  status: "ready",
  get: vi.fn(),
  set: vi.fn(),
  del: vi.fn(),
}));

vi.mock("../config/redis.js", () => ({
  redis: mockRedis,
}));

vi.mock("../config/env.js", () => ({
  env: {
    CACHE_TTL_SECONDS: 60,
  },
}));

vi.mock("../config/logger.js", () => ({
  logger: {
    warn: vi.fn(),
  },
}));

import { getCache, setCache, deleteCache } from "../services/cache.service.js";

const schema = z.object({
  totalTasks: z.number(),
});

const cacheKey = "tasks:summary:user:3";

describe("Cache Service", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockRedis.status = "ready";
  });

  it("returns cached data on a cache hit", async () => {
    mockRedis.get.mockResolvedValue(JSON.stringify({ totalTasks: 6 }));

    const result = await getCache(cacheKey, schema);

    expect(result).toEqual({ totalTasks: 6 });
    expect(mockRedis.get).toHaveBeenCalledWith(cacheKey);
  });

  it("returns null on a cache miss", async () => {
    mockRedis.get.mockResolvedValue(null);

    const result = await getCache(cacheKey, schema);

    expect(result).toBeNull();
  });

  it("returns null for invalid cached JSON", async () => {
    mockRedis.get.mockResolvedValue("invalid-json");

    const result = await getCache(cacheKey, schema);

    expect(result).toBeNull();
  });

  it("returns null when cached data fails validation", async () => {
    mockRedis.get.mockResolvedValue(JSON.stringify({ totalTasks: "invalid" }));

    const result = await getCache(cacheKey, schema);

    expect(result).toBeNull();
  });

  it("stores data with the default TTL", async () => {
    mockRedis.set.mockResolvedValue("OK");

    const result = await setCache(cacheKey, {
      totalTasks: 6,
    });

    expect(result).toBe(true);

    expect(mockRedis.set).toHaveBeenCalledWith(
      cacheKey,
      JSON.stringify({ totalTasks: 6 }),
      "EX",
      60,
    );
  });

  it("supports a custom TTL", async () => {
    mockRedis.set.mockResolvedValue("OK");

    await setCache(cacheKey, { totalTasks: 6 }, 120);

    expect(mockRedis.set).toHaveBeenCalledWith(
      cacheKey,
      JSON.stringify({ totalTasks: 6 }),
      "EX",
      120,
    );
  });

  it("deletes multiple cache keys", async () => {
    mockRedis.del.mockResolvedValue(2);

    const result = await deleteCache(cacheKey, "tasks:summary:admin:all");

    expect(result).toBe(true);

    expect(mockRedis.del).toHaveBeenCalledWith(cacheKey, "tasks:summary:admin:all");
  });

  it("does not call Redis when no keys are provided", async () => {
    const result = await deleteCache();

    expect(result).toBe(true);
    expect(mockRedis.del).not.toHaveBeenCalled();
  });

  it("bypasses Redis when the connection is unavailable", async () => {
    mockRedis.status = "reconnecting";

    expect(await getCache(cacheKey, schema)).toBeNull();

    expect(await setCache(cacheKey, { totalTasks: 6 })).toBe(false);

    expect(await deleteCache(cacheKey)).toBe(false);

    expect(mockRedis.get).not.toHaveBeenCalled();
    expect(mockRedis.set).not.toHaveBeenCalled();
    expect(mockRedis.del).not.toHaveBeenCalled();
  });

  it("handles Redis read failures", async () => {
    mockRedis.get.mockRejectedValue(new Error("Redis unavailable"));

    expect(await getCache(cacheKey, schema)).toBeNull();
  });

  it("handles Redis write failures", async () => {
    mockRedis.set.mockRejectedValue(new Error("Redis unavailable"));

    expect(await setCache(cacheKey, { totalTasks: 6 })).toBe(false);
  });

  it("handles Redis deletion failures", async () => {
    mockRedis.del.mockRejectedValue(new Error("Redis unavailable"));

    expect(await deleteCache(cacheKey)).toBe(false);
  });
});
