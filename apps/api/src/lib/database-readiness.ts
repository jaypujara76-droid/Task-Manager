import prisma from "./prisma.js";

const READINESS_TIMEOUT_MS = 3000;

export async function checkDatabaseReadiness(): Promise<void> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  try {
    await Promise.race([
      prisma.$queryRaw`SELECT 1`,

      new Promise<never>((_resolve, reject) => {
        timeoutId = setTimeout(() => {
          reject(new Error("Database readiness check timed out"));
        }, READINESS_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
    }
  }
}
