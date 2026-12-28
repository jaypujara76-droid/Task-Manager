import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { Queue, QueueEvents, Worker } from "bullmq";

async function main() {
  const queueName = `task-manager-retry-test-${randomUUID()}`;

  const connection = {
    host: "127.0.0.1",
    port: 6379,
    maxRetriesPerRequest: null,
  };

  const attemptTimes: number[] = [];

  const queue = new Queue(queueName, {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: {
        type: "exponential",
        delay: 2000,
      },
    },
  });

  const queueEvents = new QueueEvents(queueName, {
    connection,
  });

  const worker = new Worker(
    queueName,
    async (job) => {
      const attempt = job.attemptsMade + 1;

      attemptTimes.push(Date.now());

      console.log(`Processing attempt ${attempt}`);

      if (attempt < 3) {
        console.log("Simulated email failure");

        throw new Error("Temporary SMTP failure");
      }

      console.log("Simulated email delivery succeeded");

      return {
        delivered: true,
        attempt,
      };
    },
    { connection },
  );

  worker.on("failed", (job) => {
    console.log(`Attempt ${job?.attemptsMade} failed`);
  });

  worker.on("error", (error) => {
    console.error("Worker error:", error.message);
  });

  try {
    await Promise.all([
      queue.waitUntilReady(),
      queueEvents.waitUntilReady(),
      worker.waitUntilReady(),
    ]);

    const job = await queue.add("test-email-retry", {
      taskId: 1,
    });

    console.log("Job queued:", job.id);

    const result = await job.waitUntilFinished(queueEvents, 30000);

    const completedJob = await queue.getJob(job.id!);

    assert.ok(completedJob);
    assert.equal(await completedJob.getState(), "completed");
    assert.equal(completedJob.attemptsMade, 3);
    assert.equal(attemptTimes.length, 3);
    assert.equal(result.delivered, true);

    const [first, second, third] = attemptTimes;

    assert.ok(first !== undefined);
    assert.ok(second !== undefined);
    assert.ok(third !== undefined);

    const firstDelay = second - first;
    const secondDelay = third - second;

    assert.ok(firstDelay >= 1900);
    assert.ok(secondDelay >= 3900);

    console.log("\n--- RETRY VERIFICATION ---");
    console.log("Total attempts:", completedJob.attemptsMade);
    console.log("First retry delay:", firstDelay, "ms");
    console.log("Second retry delay:", secondDelay, "ms");
    console.log("Final state:", await completedJob.getState());
    console.log("PASS: Automatic retries verified");
  } finally {
    await worker.close();
    await queueEvents.close();

    try {
      await queue.obliterate({ force: true });
    } finally {
      await queue.close();
    }

    console.log("Isolated test queue cleaned up");
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
