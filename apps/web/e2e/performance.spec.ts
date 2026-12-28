import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";

test.describe("React Performance Lab", () => {
  test.beforeEach(async ({ page }) => {
    const username = `perf_${randomUUID().slice(0, 12)}`;
    const email = `${username}@example.com`;
    const password = "E2ePassword123";

    await page.goto("/signup");

    await page.getByLabel("Username").fill(username);
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByLabel("Confirm Password").fill(password);

    await page.getByRole("button", { name: "create account" }).click();

    await expect(page).toHaveURL(/\/login$/);

    await page.getByLabel("Username").fill(username);
    await page.getByLabel("Password", { exact: true }).fill(password);

    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page).toHaveURL(/\/dashboard(?:\/|$)/);

    await expect(page.getByRole("tablist", { name: "Dashboard sections" })).toBeVisible();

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

    await scrollRegion.scrollIntoViewIfNeeded();

    await scrollRegion.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });

    const lastTask = page.getByText("Task 5000", { exact: true });

    await expect(lastTask).toBeVisible();

    await lastTask.scrollIntoViewIfNeeded();

    await expect(lastTask).toBeInViewport();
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

    await expect(page.getByText("Task 5000", { exact: true })).toBeVisible();

    await expect(page.getByText("Task 1", { exact: true })).toHaveCount(0);

    await scrollRegion.evaluate((element) => {
      element.scrollTop = 0;
    });

    const updatedCheckbox = page.getByRole("checkbox", {
      name: /^Mark Task 1 as completed$/,
    });

    await expect(updatedCheckbox).toBeVisible();
    await expect(updatedCheckbox).not.toBeChecked();
  });

  test("filters tasks and displays an empty state", async ({ page }) => {
    const search = page.getByLabel("Search tasks");

    await search.fill("Task 5000");

    await expect(page.getByText("Task 5000", { exact: true })).toBeVisible();

    await expect(page.locator('ul[aria-label="Performance tasks"] > li')).toHaveCount(1);

    await search.fill("nonexistent-task-xyz");

    await expect(page.getByText("No matching tasks found.")).toBeVisible();

    await search.clear();

    await expect(page.getByText("Task 1", { exact: true })).toBeVisible();
  });

  test("resets benchmark state when switching modes", async ({ page }) => {
    const counterCard = page
      .getByRole("region", {
        name: "Performance statistics",
      })
      .locator("div")
      .filter({
        has: page.getByText("Counter", { exact: true }),
      });

    await page.getByLabel("Search tasks").fill("Task 5000");

    await page.getByRole("button", { name: "Increment counter" }).click();

    await expect(counterCard.getByText("1", { exact: true })).toBeVisible();

    await page.getByLabel("Benchmark mode").selectOption("memoized");

    await expect(page.getByLabel("Search tasks")).toHaveValue("");

    await expect(page.locator('ul[aria-label="Performance tasks"] > li')).toHaveCount(5000);

    await expect(counterCard.getByText("0", { exact: true })).toBeVisible();
  });
});
