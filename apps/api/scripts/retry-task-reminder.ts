import dotenv from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const currentDir = dirname(fileURLToPath(import.meta.url));

dotenv.config({
  path: resolve(currentDir, "../../../.env"),
});

const { env } = await import("../src/config/env.js");

const { createEmailQueue } = await import("../src/queues/email.queue.js");

if (
  env.NODE_ENV !== "development" ||
  env.SMTP_HOST !== "smtp.ethereal.email" ||
  !env.REDIS_URL ||
  !["localhost", "127.0.0.1"].includes(new URL(env.REDIS_URL).hostname)
) {
  throw new Error("This script is restricted to local Ethereal testing.");
}

const jobId = process.argv[2];

if (!jobId || !jobId.startsWith("task-reminder-")) {
  throw new Error("Provide a valid task reminder job ID.");
}

const { queue, connection } = createEmailQueue();

try {
  await queue.waitUntilReady();

  const job = await queue.getJob(jobId);

  if (!job || job.name !== "task-due-soon") {
    throw new Error("Reminder job not found.");
  }

  const state = await job.getState();

  if (state !== "failed") {
    throw new Error("Only failed reminder jobs can be retried.");
  }

  await job.retry("failed");

  console.log("PASS: Reminder job queued for retry.");
  console.log("Job ID:", jobId);
} finally {
  try {
    await queue.close();
  } finally {
    connection.disconnect();
  }
}
