import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";

test.describe("React Performance Lab", () => {
  test.beforeEach(async ({ page }) => {
    const uniqueId = randomUUID().slice(0, 12);
    const username = `perf_${uniqueId}`;
    const email = `${username}@example.com`;
    const password = "PerformanceTest123!";

    await page.goto("/signup");

    await page.getByLabel(/^username$/i).fill(username);
    await page.getByLabel(/^email$/i).fill(email);
    await page.getByLabel(/^password$/i).fill(password);
    await page.getByLabel(/confirm password/i).fill(password);

    await page.getByRole("button", { name: /sign up/i }).click();

    await page.waitForURL(/\/login/);

    await page.getByLabel(/^email$/i).fill(email);
    await page.getByLabel(/^password$/i).fill(password);

    await page.getByRole("button", { name: /log in|login/i }).click();

    await page.waitForURL(/\/dashboard/);

    await page.goto("/dashboard/performance");

    await expect(
      page.getByRole("heading", {
        name: "React Performance Lab",
      }),
    ).toBeVisible();
  });

  test("uses virtualized mode by default", async ({ page }) => {
    await expect(page.getByLabel("Benchmark mode")).toHaveValue("virtualized");

    const rows = page.locator('ul[aria-label="Performance tasks"] > li');

    await expect.poll(() => rows.count()).toBeGreaterThan(0);
    await expect.poll(() => rows.count()).toBeLessThan(50);
  });

  test("renders all rows in baseline and memoized modes", async ({ page }) => {
    const mode = page.getByLabel("Benchmark mode");

    const rows = page.locator('ul[aria-label="Performance tasks"] > li');

    await mode.selectOption("baseline");
    await expect(rows).toHaveCount(5000);

    await mode.selectOption("memoized");
    await expect(rows).toHaveCount(5000);

    await mode.selectOption("virtualized");

    await expect.poll(() => rows.count()).toBeGreaterThan(0);
    await expect.poll(() => rows.count()).toBeLessThan(50);
  });

  test("can scroll to the final task", async ({ page }) => {
    const scrollRegion = page.getByRole("region", {
      name: "Scrollable performance tasks",
    });

    await expect(page.getByText("Task 1", { exact: true })).toBeVisible();

    await scrollRegion.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });

    await expect(page.getByText("Task 5000", { exact: true })).toBeInViewport();
  });

  test("preserves checkbox state after scrolling", async ({ page }) => {
    const checkbox = page.getByRole("checkbox", {
      name: /^Mark Task 1 as pending$/,
    });

    await expect(checkbox).toBeChecked();
    await checkbox.uncheck();

    const scrollRegion = page.getByRole("region", {
      name: "Scrollable performance tasks",
    });

    await scrollRegion.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });

    await expect(page.getByText("Task 5000", { exact: true })).toBeInViewport();

    await expect(page.getByText("Task 1", { exact: true })).toHaveCount(0);

    await scrollRegion.evaluate((element) => {
      element.scrollTop = 0;
    });

    await expect(
      page.getByRole("checkbox", {
        name: /^Mark Task 1 as completed$/,
      }),
    ).not.toBeChecked();
  });

  test("filters tasks and displays an empty state", async ({ page }) => {
    const search = page.getByLabel("Search tasks");

    await search.fill("Task 5000");

    await expect(page.getByText("Task 5000", { exact: true })).toBeVisible();

    await expect(page.getByRole("listitem")).toHaveCount(1);

    await search.fill("nonexistent-task-xyz");

    await expect(page.getByText("No matching tasks found.")).toBeVisible();

    await search.clear();

    await expect(page.getByText("Task 1", { exact: true })).toBeVisible();
  });

  test("resets benchmark state when switching modes", async ({ page }) => {
    await page.getByLabel("Search tasks").fill("Task 5000");

    await page.getByRole("button", { name: "Increment counter" }).click();

    await page.getByLabel("Benchmark mode").selectOption("memoized");

    await expect(page.getByLabel("Search tasks")).toHaveValue("");

    await expect(page.locator('ul[aria-label="Performance tasks"] > li')).toHaveCount(5000);

    const counterCard = page
      .getByRole("region", {
        name: "Performance statistics",
      })
      .locator("div")
      .filter({
        has: page.getByText("Counter", { exact: true }),
      });

    await expect(counterCard).toContainText("0");
  });
});
