import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

test.describe("Accessible dashboard tabs", () => {
  test.beforeEach(async ({ page }) => {
    const username = `e2e_${randomUUID().slice(0, 12)}`;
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
  });

  test("displays the correct default tab and panel", async ({ page }) => {
    const tasksTab = page.getByRole("tab", {
      name: "Your tasks",
      exact: true,
    });

    const createTab = page.getByRole("tab", {
      name: "Create a task",
      exact: true,
    });

    await expect(tasksTab).toHaveAttribute("aria-selected", "true");
    await expect(tasksTab).toHaveAttribute("tabindex", "0");

    await expect(createTab).toHaveAttribute("aria-selected", "false");
    await expect(createTab).toHaveAttribute("tabindex", "-1");

    await expect(page.getByRole("tabpanel", { name: "Your tasks" })).toBeVisible();

    await expect(page.getByLabel("Task title")).toBeHidden();
  });

  test("switches panels using mouse interaction", async ({ page }) => {
    const tasksTab = page.getByRole("tab", {
      name: "Your tasks",
      exact: true,
    });

    const createTab = page.getByRole("tab", {
      name: "Create a task",
      exact: true,
    });

    await createTab.click();

    await expect(createTab).toHaveAttribute("aria-selected", "true");

    await expect(page.getByRole("tabpanel", { name: "Create a task" })).toBeVisible();

    await expect(page.getByLabel("Task title")).toBeVisible();

    await tasksTab.click();

    await expect(tasksTab).toHaveAttribute("aria-selected", "true");
    await expect(page.getByLabel("Task title")).toBeHidden();
  });

  test("supports arrow keys, Home and End navigation", async ({ page }) => {
    const tasksTab = page.getByRole("tab", {
      name: "Your tasks",
      exact: true,
    });

    const createTab = page.getByRole("tab", {
      name: "Create a task",
      exact: true,
    });

    await tasksTab.focus();

    await page.keyboard.press("ArrowRight");

    await expect(createTab).toBeFocused();
    await expect(createTab).toHaveAttribute("aria-selected", "true");

    await page.keyboard.press("ArrowLeft");

    await expect(tasksTab).toBeFocused();
    await expect(tasksTab).toHaveAttribute("aria-selected", "true");

    await page.keyboard.press("End");

    await expect(createTab).toBeFocused();
    await expect(createTab).toHaveAttribute("aria-selected", "true");

    await page.keyboard.press("Home");

    await expect(tasksTab).toBeFocused();
    await expect(tasksTab).toHaveAttribute("aria-selected", "true");

    // Verify wraparound navigation.
    await page.keyboard.press("ArrowLeft");

    await expect(createTab).toBeFocused();

    await page.keyboard.press("ArrowRight");

    await expect(tasksTab).toBeFocused();
  });

  test("preserves draft form values when switching tabs", async ({ page }) => {
    const tasksTab = page.getByRole("tab", {
      name: "Your tasks",
      exact: true,
    });

    const createTab = page.getByRole("tab", {
      name: "Create a task",
      exact: true,
    });

    await createTab.click();

    await page.getByLabel("Task title").fill("Unsubmitted draft");

    await page.getByLabel("Description").fill("This draft should be preserved.");

    await tasksTab.click();

    await expect(page.getByLabel("Task title")).toBeHidden();

    await createTab.click();

    await expect(page.getByLabel("Task title")).toHaveValue("Unsubmitted draft");

    await expect(page.getByLabel("Description")).toHaveValue("This draft should be preserved.");
  });

  test("keeps summary cards visible in both tabs", async ({ page }) => {
    const summary = page.getByRole("region", {
      name: "Task summary",
    });

    await expect(summary).toBeVisible();

    await expect(summary.getByText("Total tasks", { exact: true })).toBeVisible();
    await expect(summary.getByText("Completed", { exact: true })).toBeVisible();
    await expect(summary.getByText("Remaining", { exact: true })).toBeVisible();

    await page.getByRole("tab", { name: "Create a task", exact: true }).click();

    await expect(summary).toBeVisible();

    await page.getByRole("tab", { name: "Your tasks", exact: true }).click();

    await expect(summary).toBeVisible();
  });

  test("skips inactive tabs and hidden form controls during Tab navigation", async ({ page }) => {
    const tasksTab = page.getByRole("tab", {
      name: "Your tasks",
      exact: true,
    });

    await tasksTab.focus();

    await page.keyboard.press("Tab");

    await expect(page.getByRole("tabpanel", { name: "Your tasks" })).toBeFocused();

    await expect(page.getByLabel("Task title")).not.toBeFocused();
  });
});
