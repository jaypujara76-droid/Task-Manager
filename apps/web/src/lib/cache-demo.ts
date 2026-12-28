import "server-only";

import { cacheLife, cacheTag } from "next/cache";

export const CACHE_DEMO_TAG = "dashboard-cache-demo";

export async function getCachedDashboardInfo() {
  "use cache";

  cacheLife("minutes");
  cacheTag(CACHE_DEMO_TAG);

  return {
    application: "Task Manager",
    framework: "Next.js",
    generatedAt: new Date().toISOString(),
  };
}
