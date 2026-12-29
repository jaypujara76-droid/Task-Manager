import { defineConfig, devices } from "@playwright/test";
import dotenv from "dotenv";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";

const currentDir = dirname(fileURLToPath(import.meta.url));

dotenv.config({ path: resolve(currentDir, "../../.env") });

const databaseUrl = process.env.E2E_DATABASE_URL;

if (!databaseUrl) {
  throw new Error("E2E_DATABASE_URL is required.");
}

const database = new URL(databaseUrl);

if (
  !["localhost", "127.0.0.1"].includes(database.hostname) ||
  database.pathname !== "/task_manager_e2e" ||
  database.port !== (process.env.CI ? "5432" : "5433")
) {
  throw new Error("E2E tests require the isolated local E2E database.");
}

const apiUrl = "http://localhost:3002";
const webUrl = "http://localhost:3003";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,

  timeout: 60_000,

  reporter: "html",

  use: {
    baseURL: webUrl,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    acceptDownloads: true,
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
      url: `${apiUrl}/docs.json`,
      reuseExistingServer: false,
      timeout: 120_000,

      env: {
        NODE_ENV: "development",
        PORT: "3002",
        CORS_ORIGINS: webUrl,
        DATABASE_URL: databaseUrl,
        JWT_SECRET: "playwright-local-e2e-test-secret-only-2026",
        LOGIN_RATE_LIMIT: "100",

        SENTRY_DSN: "",
        REDIS_URL: "",

        S3_ENDPOINT: "http://127.0.0.1:8334",
        S3_REGION: "us-east-1",
        S3_ACCESS_KEY_ID: "task_manager_e2e",
        S3_SECRET_ACCESS_KEY: "local-e2e-storage-secret-only",
        S3_BUCKET: "task-attachments-e2e",

        UPLOAD_MAX_SIZE_BYTES: "5242880",
        UPLOAD_URL_TTL_SECONDS: "300",
      },
    },
    {
      command: "pnpm dev --port 3003",
      cwd: currentDir,
      url: webUrl,
      reuseExistingServer: false,
      timeout: 120_000,

      env: {
        NODE_ENV: "development",
        PORT: "3003",
        NEXT_PUBLIC_API_URL: apiUrl,
        API_INTERNAL_URL: apiUrl,
        DATABASE_URL: databaseUrl,
        DASHBOARD_STREAMING_DEMO: "true",
        DASHBOARD_STREAMING_DELAY_MS: "8000",
      },
    },
  ],
});
