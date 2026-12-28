import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("user can create a task using the dashboard tabs", async ({ page }) => {
  const username = `e2e_user_${randomUUID().slice(0, 12)}`;
  const email = `${username}@example.com`;
  const password = "E2ePassword123";

  const taskTitle = `E2E Task ${randomUUID().slice(0, 8)}`;
  const taskDescription = "This is a test task created during E2E testing.";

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

  // Open the task creation panel.
  await page.getByRole("tab", { name: "Create a task", exact: true }).click();

  await page.getByLabel("Task title").fill(taskTitle);
  await page.getByLabel("Description").fill(taskDescription);

  await page.getByRole("button", { name: "Add Task", exact: true }).click();

  // Wait for successful form submission and reset.
  await expect(page.getByLabel("Task title")).toHaveValue("");

  // Return to the task list.
  await page.getByRole("tab", { name: "Your tasks", exact: true }).click();

  const task = page.locator("article").filter({
    hasText: taskTitle,
  });

  await expect(task).toBeVisible();
  await expect(task.getByText(taskDescription)).toBeVisible();
});
