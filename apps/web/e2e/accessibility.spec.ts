import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
test.describe("Application accessibility", () => {
  test("login page has no accessibility violations", async ({ page }) => {
    await page.goto("/login", { waitUntil: "domcontentloaded" });

    await expect(page.getByRole("heading", { name: "Login", exact: true })).toBeVisible();

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();

    expect(results.violations).toEqual([]);
  });

  test("signup page has no accessibility violations", async ({ page }) => {
    await page.goto("/signup", { waitUntil: "domcontentloaded" });

    await expect(page.getByRole("button", { name: "Create account" })).toBeVisible();

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();

    expect(results.violations).toEqual([]);
  });

  test("login supports keyboard navigation", async ({ page }) => {
    await page.goto("/login", { waitUntil: "domcontentloaded" });

    await page.keyboard.press("Tab");

    await expect(page.getByLabel("Username", { exact: true })).toBeFocused();

    await page.keyboard.press("Tab");

    await expect(page.getByLabel("Password", { exact: true })).toBeFocused();
  });

  test("login inputs have accessible names", async ({ page }) => {
    await page.goto("/login", { waitUntil: "domcontentloaded" });

    await expect(page.getByRole("textbox", { name: "Username" })).toBeVisible();

    await expect(page.getByLabel("Password", { exact: true })).toBeVisible();

    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  });
});

test.describe("Authenticated dashboard accessibility", () => {
  test.beforeEach(async ({ page }) => {
    const id = randomUUID().slice(0, 8);
    const username = `a11y_${id}`;
    const password = "TestPassword123!";

    await page.goto("/signup", { waitUntil: "domcontentloaded" });

    await page.getByLabel("Username", { exact: true }).fill(username);

    await page.getByLabel("Email", { exact: true }).fill(`${username}@example.com`);

    await page.getByLabel("Password", { exact: true }).fill(password);

    await page.getByLabel("Confirm Password", { exact: true }).fill(password);

    await page.getByRole("button", { name: "Create account" }).click();

    await page.waitForURL("**/login");

    await page.getByLabel("Username", { exact: true }).fill(username);

    await page.getByLabel("Password", { exact: true }).fill(password);

    await page.getByRole("button", { name: "Sign in", exact: true }).click();

    await expect(
      page.getByRole("tablist", {
        name: "Dashboard sections",
      }),
    ).toBeVisible();

    await expect(
      page.getByRole("status").filter({
        hasText: "Loading tasks",
      }),
    ).toHaveCount(0);
  });

  test("dashboard has no accessibility violations", async ({ page }) => {
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();

    expect(results.violations).toEqual([]);
  });

  test("skip link moves focus to task content", async ({ page }) => {
    await page.reload({ waitUntil: "domcontentloaded" });

    await expect(
      page.getByRole("heading", {
        name: "User Dashboard",
      }),
    ).toBeVisible();

    const skipLink = page.getByRole("link", {
      name: "Skip to task content",
    });

    await page.keyboard.press("Tab");

    await expect(skipLink).toBeFocused();
    await expect(skipLink).toBeInViewport();

    await page.keyboard.press("Enter");

    await expect(page.locator("#dashboard-task-content")).toBeFocused();
  });

  test("create task panel has no accessibility violations", async ({ page }) => {
    await page.getByRole("tab", { name: "Create a task" }).click();

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();

    expect(results.violations).toEqual([]);
  });

  test("delete dialog manages focus and supports Escape", async ({ page }) => {
    await page.getByRole("tab", { name: "Create a task" }).click();

    await page.getByLabel("Task title", { exact: true }).fill("Accessibility test task");
    await page
      .getByLabel("Description", { exact: true })
      .fill("Task created for accessibility dialog testing");

    await page
      .getByRole("button", {
        name: "Add Task",
        exact: true,
      })
      .click();

    await expect(page.getByLabel("Task title", { exact: true })).toHaveValue("");

    await page.getByRole("tab", { name: "Your tasks" }).click();

    const task = page.getByRole("article").filter({
      hasText: "Accessibility test task",
    });

    await expect(task).toBeVisible();

    const deleteButton = task.getByRole("button", {
      name: /delete/i,
    });

    await deleteButton.focus();
    await page.keyboard.press("Enter");

    const dialog = page.getByRole("alertdialog", {
      name: "Delete this task?",
    });

    await expect(dialog).toBeVisible();

    const cancelButton = dialog.getByRole("button", {
      name: "Cancel",
    });

    await expect(cancelButton).toBeFocused();

    await page.keyboard.press("Tab");

    await expect(
      dialog.getByRole("button", {
        name: "Delete",
        exact: true,
      }),
    ).toBeFocused();

    await page.keyboard.press("Shift+Tab");

    await expect(cancelButton).toBeFocused();

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();

    expect(results.violations).toEqual([]);

    await page.keyboard.press("Escape");

    await expect(dialog).toHaveCount(0);
    await expect(deleteButton).toBeFocused();
    await expect(task).toBeVisible();
  });
});
