import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

test.describe("Dashboard streaming", () => {
  test.beforeEach(async ({ page }) => {
    const username = `stream_${randomUUID().slice(0, 8)}`;
    const password = "StreamingTest123!";

    await page.goto("/signup");

    await page.getByLabel("Username", { exact: true }).fill(username);
    await page.getByLabel("Email", { exact: true }).fill(`${username}@example.com`);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByLabel("Confirm password", { exact: true }).fill(password);

    await page
      .getByRole("button", {
        name: "Create account",
        exact: true,
      })
      .click();

    await expect(page).toHaveURL(/\/login/);

    await page.getByLabel("Username", { exact: true }).fill(username);
    await page.getByLabel("Password", { exact: true }).fill(password);

    await page
      .getByRole("button", {
        name: "Sign in",
        exact: true,
      })
      .click();

    await expect(page).toHaveURL(/\/dashboard\/prisma/);

    await expect(
      page.getByRole("progressbar", {
        name: "Task completion rate",
      }),
    ).toBeVisible({ timeout: 15000 });
  });

  test("renders the dashboard before slow analytics finishes", async ({ page }) => {
    await page.reload({ waitUntil: "commit" });

    const skeleton = page.getByRole("region", {
      name: "Loading task analytics",
    });

    const tabs = page.getByRole("tablist", {
      name: "Dashboard sections",
    });

    await expect(tabs).toBeVisible();
    await expect(skeleton).toBeVisible();

    await page
      .getByRole("tab", {
        name: "Create a task",
      })
      .click();

    await expect(
      page.getByRole("tab", {
        name: "Create a task",
      }),
    ).toHaveAttribute("aria-selected", "true");

    await expect(
      page.getByRole("progressbar", {
        name: "Task completion rate",
      }),
    ).toBeVisible({ timeout: 15000 });

    await expect(skeleton).toHaveCount(0);
  });

  test("renders valid analytics for a new user", async ({ page }) => {
    const analytics = page.getByRole("region", {
      name: "Task analytics",
      exact: true,
    });

    await expect(analytics).toBeVisible();

    await expect(analytics.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");

    await expect(
      analytics.getByRole("button", {
        name: "Refresh analytics",
      }),
    ).toBeEnabled();
  });

  test("refreshes analytics without resetting the selected tab", async ({ page }) => {
    const createTab = page.getByRole("tab", {
      name: "Create a task",
    });

    await createTab.click();

    await page
      .getByRole("button", {
        name: "Refresh analytics",
        exact: true,
      })
      .click();

    await expect(
      page.getByRole("button", {
        name: "Refresh analytics",
        exact: true,
      }),
    ).toBeEnabled({ timeout: 15000 });

    await expect(createTab).toHaveAttribute("aria-selected", "true");

    await expect(
      page.getByRole("progressbar", {
        name: "Task completion rate",
      }),
    ).toBeVisible();
  });
});
