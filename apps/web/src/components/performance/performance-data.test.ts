import { describe, expect, it } from "vitest";
import { generatePerformanceTasks } from "./performance-data";

describe("generatePerformanceTasks", () => {
  it("generates 5000 tasks by default", () => {
    expect(generatePerformanceTasks()).toHaveLength(5000);
  });

  it("supports a custom task count", () => {
    expect(generatePerformanceTasks(10)).toHaveLength(10);
  });

  it("generates unique task IDs", () => {
    const tasks = generatePerformanceTasks();

    expect(new Set(tasks.map((task) => task.id)).size).toBe(5000);
  });

  it("generates sequential task IDs", () => {
    const tasks = generatePerformanceTasks();

    expect(tasks[0]?.id).toBe(1);
    expect(tasks[4999]?.id).toBe(5000);
  });

  it("generates valid task priorities", () => {
    const tasks = generatePerformanceTasks();

    expect(tasks.every((task) => ["low", "medium", "high"].includes(task.priority))).toBe(true);
  });

  it("generates deterministic task data", () => {
    expect(generatePerformanceTasks(10)).toEqual(generatePerformanceTasks(10));
  });

  it("supports an empty dataset", () => {
    expect(generatePerformanceTasks(0)).toEqual([]);
  });
});
