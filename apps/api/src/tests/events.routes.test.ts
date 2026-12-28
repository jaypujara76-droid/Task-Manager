import { createServer, get } from "node:http";
import type { AddressInfo } from "node:net";
import type { Response } from "express";

import { beforeEach, describe, expect, it, vi } from "vitest";

import jwt from "jsonwebtoken";
import request from "supertest";

const prismaMocks = vi.hoisted(() => ({
  findUserUnique: vi.fn(),
}));

vi.mock("../lib/prisma.js", () => ({
  default: {
    user: {
      findUnique: prismaMocks.findUserUnique,
    },
  },
}));

process.env.NODE_ENV ??= "test";

process.env.DATABASE_URL ??= "postgresql://test:test@localhost:5432/task_manager_test";

process.env.JWT_SECRET = "task-manager-vitest-secret-only-2026";

const testJwtSecret = process.env.JWT_SECRET;

const app = (await import("../app.js")).default;

const { addSseClient, removeSseClient, getSseClientCount } =
  await import("../services/sse.service.js");

const endpoint = "/api/v1/events/tasks";

const user = {
  id: 1,
  username: "jay",
  role: "user",
};

function createToken() {
  return jwt.sign(
    {
      userId: user.id,
      username: user.username,
      role: user.role,
    },
    testJwtSecret,
    { expiresIn: "5m" },
  );
}

beforeEach(() => {
  prismaMocks.findUserUnique.mockReset();
  prismaMocks.findUserUnique.mockResolvedValue(user);
});

describe("SSE endpoint authentication", () => {
  it("rejects unauthenticated requests", async () => {
    const response = await request(app).get(endpoint);

    expect(response.status).toBe(401);
  });

  it("rejects invalid tokens", async () => {
    const response = await request(app).get(endpoint).set("Cookie", "token=invalid-token");

    expect(response.status).toBe(401);
  });

  it("rejects expired tokens", async () => {
    const token = jwt.sign(
      {
        userId: user.id,
        username: user.username,
        role: user.role,
      },
      testJwtSecret,
      { expiresIn: -60 },
    );

    const response = await request(app).get(endpoint).set("Cookie", `token=${token}`);

    expect(response.status).toBe(401);
  });

  it("rejects tokens without an expiration claim", async () => {
    const token = jwt.sign(
      {
        userId: user.id,
        username: user.username,
        role: user.role,
      },
      testJwtSecret,
    );

    const response = await request(app).get(endpoint).set("Cookie", `token=${token}`);

    expect(response.status).toBe(401);

    expect(response.body.message).toBe("Invalid session expiration");
  });

  it("rejects users who no longer exist", async () => {
    prismaMocks.findUserUnique.mockResolvedValueOnce(null);

    const response = await request(app).get(endpoint).set("Cookie", `token=${createToken()}`);

    expect(response.status).toBe(401);
  });

  it("rejects incomplete token payloads", async () => {
    const token = jwt.sign({ userId: user.id }, testJwtSecret, { expiresIn: "5m" });

    const response = await request(app).get(endpoint).set("Cookie", `token=${token}`);

    expect(response.status).toBe(401);
  });

  it("rejects connections above the per-user limit", async () => {
    const clientIds: string[] = [];

    const mockResponse = {
      destroyed: false,
      writableEnded: false,
      write: vi.fn().mockReturnValue(true),
      destroy: vi.fn(),
    } as unknown as Response;

    try {
      for (let index = 0; index < 10; index++) {
        clientIds.push(addSseClient(user.id, "user", mockResponse));
      }

      const response = await request(app).get(endpoint).set("Cookie", `token=${createToken()}`);

      expect(response.status).toBe(429);

      expect(response.body.message).toBe("Too many realtime connections");
    } finally {
      for (const clientId of clientIds) {
        removeSseClient(clientId);
      }
    }
  });
});

describe("SSE streaming connection", () => {
  it("opens an authenticated stream and cleans up after disconnect", async () => {
    const server = createServer(app);

    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", resolve);
    });

    const address = server.address() as AddressInfo;

    try {
      const result = await new Promise<{
        status: number | undefined;
        contentType: string | undefined;
        cacheControl: string | undefined;
        buffering: string | undefined;
        body: string;
        activeConnections: number;
      }>((resolve, reject) => {
        const req = get(
          {
            hostname: "127.0.0.1",
            port: address.port,
            path: endpoint,
            headers: {
              Cookie: `token=${createToken()}`,
            },
          },
          (res) => {
            let body = "";

            res.setEncoding("utf8");

            res.on("data", (chunk: string) => {
              body += chunk;

              if (body.includes('event: connected\ndata: {"connected":true}\n\n')) {
                resolve({
                  status: res.statusCode,
                  contentType: res.headers["content-type"],
                  cacheControl: res.headers["cache-control"],
                  buffering: res.headers["x-accel-buffering"] as string | undefined,
                  body,
                  activeConnections: getSseClientCount(),
                });

                res.destroy();
                req.destroy();
              }
            });

            res.on("end", () => {
              reject(new Error("Stream ended before the connected event"));
            });

            res.on("error", reject);
          },
        );

        req.setTimeout(3000, () => {
          req.destroy(new Error("SSE connection timed out"));
        });

        req.on("error", reject);
      });

      expect(result.status).toBe(200);

      expect(result.contentType).toContain("text/event-stream");

      expect(result.cacheControl).toContain("no-cache");
      expect(result.cacheControl).toContain("no-store");
      expect(result.buffering).toBe("no");

      expect(result.body).toContain("retry: 3000\n\n");

      expect(result.body).toContain('event: connected\ndata: {"connected":true}\n\n');

      expect(result.activeConnections).toBe(1);

      await vi.waitFor(() => {
        expect(getSseClientCount()).toBe(0);
      });
    } finally {
      server.closeAllConnections();

      await new Promise<void>((resolve) => {
        server.close(() => resolve());
      });
    }
  });
});
