import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test.describe("Task detail routing", () => {
  let taskTitle: string;

  test.beforeEach(async ({ page }) => {
    const suffix = randomUUID().slice(0, 8);
    const username = `routing-${suffix}`;
    const password = "RoutingTest@123";

    taskTitle = `Routing task ${suffix}`;

    await page.goto("/signup");

    await page.getByLabel("Username").fill(username);
    await page.getByLabel("Email").fill(`${username}@example.com`);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByLabel("Confirm Password").fill(password);

    await page.getByRole("button", { name: "Create account", exact: true }).click();

    await page.goto("/login");

    await page.getByLabel("Username").fill(username);
    await page.getByLabel("Password", { exact: true }).fill(password);

    await page.getByRole("button", { name: "Sign in", exact: true }).click();

    await expect(page.getByRole("tablist", { name: "Dashboard sections" })).toBeVisible();

    await page.getByRole("tab", { name: "Create a task" }).click();

    await page.getByLabel("Task title").fill(taskTitle);
    await page.getByLabel("Description").fill("Advanced routing exercise");

    await page.getByRole("button", { name: "Add Task", exact: true }).click();

    await expect(page.getByLabel("Task title")).toHaveValue("");

    await page.getByRole("tab", { name: "Your tasks" }).click();

    await expect(page.getByRole("link", { name: taskTitle, exact: true })).toBeVisible();
  });

  test("opens task details in an intercepted modal", async ({ page }) => {
    await page.getByRole("link", { name: taskTitle, exact: true }).click();

    await expect(page).toHaveURL(/\/dashboard\/prisma\/tasks\/\d+$/);

    const dialog = page.getByRole("dialog", { name: "Task details" });

    await expect(dialog).toBeVisible();

    await expect(dialog.getByRole("heading", { name: taskTitle })).toBeVisible();

    await expect(dialog.getByText("Advanced routing exercise")).toBeVisible();

    await expect(page.getByRole("heading", { name: "User Dashboard" })).toBeAttached();
  });

  test("closes the modal using the Close button", async ({ page }) => {
    await page.getByRole("link", { name: taskTitle, exact: true }).click();

    const dialog = page.getByRole("dialog", { name: "Task details" });

    await expect(dialog).toBeVisible();

    await dialog.getByRole("button", { name: "Close", exact: true }).click();

    await expect(page).toHaveURL(/\/dashboard\/prisma$/);
    await expect(dialog).toHaveCount(0);
  });

  test("closes the modal using Escape", async ({ page }) => {
    await page.getByRole("link", { name: taskTitle, exact: true }).click();

    const dialog = page.getByRole("dialog", { name: "Task details" });

    await expect(dialog).toBeVisible();

    await page.keyboard.press("Escape");

    await expect(page).toHaveURL(/\/dashboard\/prisma$/);
    await expect(dialog).toHaveCount(0);
  });

  test("supports browser back and forward navigation", async ({ page }) => {
    await page.getByRole("link", { name: taskTitle, exact: true }).click();

    const dialog = page.getByRole("dialog", { name: "Task details" });

    await expect(dialog).toBeVisible();

    await page.goBack();

    await expect(page).toHaveURL(/\/dashboard\/prisma$/);
    await expect(dialog).toHaveCount(0);

    await page.goForward();

    await expect(dialog).toBeVisible();

    await expect(dialog.getByRole("heading", { name: taskTitle })).toBeVisible();
  });

  test("renders a standalone task page after refresh", async ({ page }) => {
    await page.getByRole("link", { name: taskTitle, exact: true }).click();

    await expect(page.getByRole("dialog", { name: "Task details" })).toBeVisible();

    await page.reload();

    await expect(page).toHaveURL(/\/dashboard\/prisma\/tasks\/\d+$/);

    await expect(page.getByRole("dialog")).toHaveCount(0);

    await expect(page.getByRole("heading", { name: taskTitle })).toBeVisible();

    await expect(page.getByRole("heading", { name: "User Dashboard" })).toHaveCount(0);

    await page.getByRole("link", { name: "Back to dashboard" }).click();

    await expect(page).toHaveURL(/\/dashboard\/prisma$/);
  });

  test("redirects unauthenticated task detail requests to login", async ({ page, context }) => {
    await page.getByRole("link", { name: taskTitle, exact: true }).click();

    await expect(page.getByRole("dialog", { name: "Task details" })).toBeVisible();

    const detailUrl = page.url();

    await context.clearCookies();

    await page.goto(detailUrl);

    await expect(page).toHaveURL(/\/login(?:\?|$)/);
  });
});
