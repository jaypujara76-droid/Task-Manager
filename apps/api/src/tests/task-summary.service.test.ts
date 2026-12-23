import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  count: vi.fn(),
  getCache: vi.fn(),
  setCache: vi.fn(),
  deleteCache: vi.fn(),
}));

vi.mock("../lib/prisma.js", () => ({
  default: {
    task: {
      count: mocks.count,
    },
  },
}));

vi.mock("../services/cache.service.js", () => ({
  getCache: mocks.getCache,
  setCache: mocks.setCache,
  deleteCache: mocks.deleteCache,
}));

import {
  getTaskSummary,
  getTaskSummaryCacheKey,
  invalidateTaskSummary,
} from "../services/task-summary.service.js";

const user = {
  userId: 3,
  role: "user" as const,
};

const admin = {
  userId: 1,
  role: "admin" as const,
};

const summary = {
  totalTasks: 6,
  completedTasks: 1,
  remainingTasks: 5,
};

describe("Task Summary Service", () => {
  beforeEach(() => {
    vi.resetAllMocks();

    mocks.getCache.mockResolvedValue(null);
    mocks.setCache.mockResolvedValue(true);
    mocks.deleteCache.mockResolvedValue(true);

    mocks.count.mockResolvedValueOnce(6).mockResolvedValueOnce(1);
  });

  it("generates a user-specific cache key", () => {
    expect(getTaskSummaryCacheKey(user)).toBe("tasks:summary:user:3");
  });

  it("generates a global admin cache key", () => {
    expect(getTaskSummaryCacheKey(admin)).toBe("tasks:summary:admin:all");
  });

  it("generates different cache keys for different users", () => {
    const anotherUser = {
      userId: 5,
      role: "user" as const,
    };

    expect(getTaskSummaryCacheKey(user)).not.toBe(getTaskSummaryCacheKey(anotherUser));
  });

  it("returns cached data without querying PostgreSQL", async () => {
    mocks.getCache.mockResolvedValue(summary);

    const result = await getTaskSummary(user);

    expect(result).toEqual({
      summary,
      cacheStatus: "HIT",
    });

    expect(mocks.getCache).toHaveBeenCalledWith("tasks:summary:user:3", expect.anything());

    expect(mocks.count).not.toHaveBeenCalled();
    expect(mocks.setCache).not.toHaveBeenCalled();
  });

  it("queries PostgreSQL and caches data on a cache miss", async () => {
    const result = await getTaskSummary(user);

    expect(result).toEqual({
      summary,
      cacheStatus: "MISS",
    });

    expect(mocks.count).toHaveBeenCalledTimes(2);

    expect(mocks.count).toHaveBeenNthCalledWith(1, {
      where: {
        userId: 3,
      },
    });

    expect(mocks.count).toHaveBeenNthCalledWith(2, {
      where: {
        userId: 3,
        completed: true,
      },
    });

    expect(mocks.setCache).toHaveBeenCalledWith("tasks:summary:user:3", summary);
  });

  it("queries all tasks for an administrator", async () => {
    const result = await getTaskSummary(admin);

    expect(result.cacheStatus).toBe("MISS");

    expect(mocks.count).toHaveBeenNthCalledWith(1, {
      where: {},
    });

    expect(mocks.count).toHaveBeenNthCalledWith(2, {
      where: {
        completed: true,
      },
    });

    expect(mocks.setCache).toHaveBeenCalledWith("tasks:summary:admin:all", summary);
  });

  it("returns BYPASS when cache storage fails", async () => {
    mocks.setCache.mockResolvedValue(false);

    const result = await getTaskSummary(user);

    expect(result).toEqual({
      summary,
      cacheStatus: "BYPASS",
    });

    expect(mocks.count).toHaveBeenCalledTimes(2);
  });

  it("invalidates the owner and administrator cache keys", async () => {
    const result = await invalidateTaskSummary(3);

    expect(result).toBe(true);

    expect(mocks.deleteCache).toHaveBeenCalledWith(
      "tasks:summary:user:3",
      "tasks:summary:admin:all",
    );
  });

  it("returns false when invalidation fails", async () => {
    mocks.deleteCache.mockResolvedValue(false);

    const result = await invalidateTaskSummary(3);

    expect(result).toBe(false);
  });

  it("propagates database errors", async () => {
    mocks.count.mockReset();
    mocks.count.mockRejectedValue(new Error("Database unavailable"));

    await expect(getTaskSummary(user)).rejects.toThrow("Database unavailable");

    expect(mocks.setCache).not.toHaveBeenCalled();
  });
});
