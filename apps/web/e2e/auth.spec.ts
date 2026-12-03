import { test, expect } from "@playwright/test";

test("user can sign up and then log in successfully", async ({ page }) => {
  //unique user
  const username = `e2e_user_${Date.now()}`;
  const email = `${username}@example.com`;
  const password = "E2ePassword123";

  await page.goto("/signup");

  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm Password").fill(password);

  await page.getByRole("button", { name: "create account" }).click();

  // Wait for the automatic redirect to the login page.
  await expect(page).toHaveURL(/\/login$/);

  //Log in with the newly created user
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password", { exact: true }).fill(password);

  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/dashboard(?:\/|$)/);
});
