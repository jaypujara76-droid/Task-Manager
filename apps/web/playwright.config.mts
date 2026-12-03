import { defineConfig, devices } from "@playwright/test";
import dotenv from "dotenv";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";

const currentDir = dirname(fileURLToPath(import.meta.url));

dotenv.config({ path: resolve(currentDir, "../../.env") });

if (!process.env.E2E_DATABASE_URL) {
  throw new Error(
    "E2E_DATABASE_URL is not defined in the environment variables. Please check your .env file.",
  );
}

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  ...(process.env.CI ? { workers: 1 } : {}),

  reporter: "html",

  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },

  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],

  webServer: [
    {
      command: "pnpm run start:e2e",
      cwd: resolve(currentDir, "../api"),
      url: "http://localhost:3002/docs",
      reuseExistingServer: false,
      timeout: 120 * 1000,
      env: {
        NODE_ENV: "test",
        PORT: "3002",
        CORS_ORIGINS: "http://localhost:3000",
        DATABASE_URL: process.env.E2E_DATABASE_URL,
        JWT_SECRET: "playwright-e2e-test-secret",
      },
    },
    {
      command: "pnpm dev",
      cwd: currentDir,
      url: "http://localhost:3000",
      reuseExistingServer: !process.env.CI,
      timeout: 120 * 1000,
      env: {
        PORT: "3000",
        NEXT_PUBLIC_API_URL: "http://localhost:3002",
        DATABASE_URL: process.env.E2E_DATABASE_URL,
      },
    },
  ],
});
