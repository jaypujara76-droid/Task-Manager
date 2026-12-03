import { test, expect } from "@playwright/test";

test("user can sign up and then log in successfully", async ({ page }) => {
  page.on("console", (message) => {
    console.log("BROWSER:", message.type(), message.text());
  });

  page.on("pageerror", (error) => {
    console.log("PAGE ERROR:", error.message);
  });
  //unique user
  const username = `e2e_user_${Date.now()}`;
  const email = `${username}@example.com`;
  const password = "E2ePassword123";

  const taskTitle = `E2E Task ${Date.now()}`;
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

  await page.getByLabel("Task title").fill(taskTitle);
  await page.getByLabel("Description").fill(taskDescription);

  await page.getByRole("button", { name: "Add Task" }).click();

  await page.waitForTimeout(1000);
  console.log("CURRENT URL:", page.url());
  console.log("PAGE CONTENT:", await page.locator("body").innerText());

  //   await expect(page.getByText("Task created successfully!")).toBeVisible();

  await expect(page.getByText(taskTitle)).toBeVisible();
});
