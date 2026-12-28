import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII=",
  "base64",
);

const filename = "e2e-attachment.png";

async function createUserAndTask(page: Page) {
  const username = `e2e_${randomUUID().slice(0, 12)}`;
  const email = `${username}@example.com`;
  const password = "E2ePassword123";
  const taskTitle = `Attachment Task ${randomUUID().slice(0, 8)}`;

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

  await page.getByRole("tab", { name: "Create a task", exact: true }).click();

  await page.getByLabel("Task title").fill(taskTitle);

  await page.getByLabel("Description").fill("Attachment E2E test task.");

  await page.getByRole("button", { name: "Add Task", exact: true }).click();

  await expect(page.getByLabel("Task title")).toHaveValue("");

  await page.getByRole("tab", { name: "Your tasks", exact: true }).click();

  const task = page.locator("article").filter({
    hasText: taskTitle,
  });

  await expect(task).toBeVisible();

  return task;
}

test.describe("Task attachments", () => {
  test("uploads, persists, downloads and deletes an attachment", async ({ page }) => {
    const task = await createUserAndTask(page);

    await task.getByRole("button", { name: "Attachments", exact: true }).click();

    await expect(task.getByText("No attachments yet.")).toBeVisible();

    await task.getByLabel("Select a file").setInputFiles({
      name: filename,
      mimeType: "image/png",
      buffer: PNG,
    });

    await task.getByRole("button", { name: "Upload file" }).click();

    await expect(task.getByRole("heading", { name: "Attached files (1)" })).toBeVisible();

    await expect(
      task.getByRole("button", {
        name: `Download ${filename}`,
      }),
    ).toBeVisible();

    // Verify persistence after refreshing the browser.
    await page.reload();

    await task.getByRole("button", { name: "Attachments", exact: true }).click();

    await expect(task.getByRole("heading", { name: "Attached files (1)" })).toBeVisible();

    // Verify actual browser download.
    const downloadPromise = page.waitForEvent("download");

    await task
      .getByRole("button", {
        name: `Download ${filename}`,
      })
      .click();

    const download = await downloadPromise;

    expect(download.suggestedFilename()).toBe(filename);

    const downloadedPath = await download.path();

    if (!downloadedPath) {
      throw new Error("Downloaded file path is missing.");
    }

    const downloadedContent = await readFile(downloadedPath);

    expect(downloadedContent.equals(PNG)).toBe(true);

    // Cancel deletion.
    page.once("dialog", (dialog) => dialog.dismiss());

    await task
      .getByRole("button", {
        name: `Delete ${filename}`,
      })
      .click();

    await expect(
      task.getByRole("button", {
        name: `Download ${filename}`,
      }),
    ).toBeVisible();

    // Confirm deletion.
    page.once("dialog", (dialog) => dialog.accept());

    await task
      .getByRole("button", {
        name: `Delete ${filename}`,
      })
      .click();

    await expect(task.getByText("No attachments yet.")).toBeVisible();

    await expect(task.getByRole("heading", { name: "Attached files (0)" })).toBeVisible();
  });

  test("rejects unsupported file types", async ({ page }) => {
    const task = await createUserAndTask(page);

    await task.getByRole("button", { name: "Attachments", exact: true }).click();

    await task.getByLabel("Select a file").setInputFiles({
      name: "invalid.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Unsupported file"),
    });

    await expect(task.getByRole("alert")).toBeVisible();

    await expect(task.getByRole("button", { name: "Upload file" })).toBeDisabled();
  });

  test("rejects files larger than 5 MiB", async ({ page }) => {
    const task = await createUserAndTask(page);

    await task.getByRole("button", { name: "Attachments", exact: true }).click();

    await task.getByLabel("Select a file").setInputFiles({
      name: "large.png",
      mimeType: "image/png",
      buffer: Buffer.alloc(6 * 1024 * 1024),
    });

    await expect(task.getByRole("alert")).toBeVisible();

    await expect(task.getByRole("button", { name: "Upload file" })).toBeDisabled();
  });
});
