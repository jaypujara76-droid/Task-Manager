import { beforeEach, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
import request from "supertest";

const prismaMocks = vi.hoisted(() => ({
  findUserUnique: vi.fn(),
  findTasks: vi.fn(),
  countTasks: vi.fn(),
  queryRaw: vi.fn(),
}));

vi.mock("../lib/prisma.js", () => ({
  default: {
    $queryRaw: prismaMocks.queryRaw,

    user: {
      findUnique: prismaMocks.findUserUnique,
    },

    task: {
      findMany: prismaMocks.findTasks,
      count: prismaMocks.countTasks,
    },
  },
}));

process.env.NODE_ENV ??= "test";
process.env.DATABASE_URL ??= "postgresql://test:test@localhost:5432/task_manager_test";
process.env.JWT_SECRET = "task-manager-vitest-secret-only-2026";
const testJwtSecret = process.env.JWT_SECRET;

const app = (await import("../app.js")).default;
const userToken = jwt.sign({ userId: 1, username: "jay", role: "user" }, testJwtSecret);
const adminToken = jwt.sign({ userId: 2, username: "admin", role: "admin" }, testJwtSecret);

const users = [
  { id: 1, username: "jay", role: "user" },
  { id: 2, username: "admin", role: "admin" },
];

beforeEach(() => {
  prismaMocks.findUserUnique.mockImplementation(
    async ({ where }: { where: { id: number } }) =>
      users.find((user) => user.id === where.id) ?? null,
  );
  prismaMocks.findTasks.mockResolvedValue([]);
  prismaMocks.countTasks.mockResolvedValue(0);
});

describe("Task API Authentication", () => {
  it("rejects requests without a token", async () => {
    const response = await request(app).get("/api/v1/tasks");

    expect(response.status).toBe(401);
  });

  it("rejects an invalid token", async () => {
    const response = await request(app).get("/api/v1/tasks").set("Cookie", "token=invalid-token");

    expect(response.status).toBe(401);
  });

  it("rejects a token with a non-object payload", async () => {
    const invalidPayloadToken = jwt.sign("invalid-payload", testJwtSecret);

    const response = await request(app)
      .get("/api/v1/tasks")
      .set("Cookie", `token=${invalidPayloadToken}`);

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid token payload");
  });
  it("rejects a token with an incomplete payload", async () => {
    const incompleteToken = jwt.sign({ userId: 1 }, testJwtSecret);

    const response = await request(app)
      .get("/api/v1/tasks")
      .set("Cookie", `token=${incompleteToken}`);

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid token payload");
  });

  it("rejects a token when the user no longer exists", async () => {
    const deletedUserToken = jwt.sign(
      { userId: 999, username: "deleted-user", role: "user" },
      testJwtSecret,
    );

    const response = await request(app)
      .get("/api/v1/tasks")
      .set("Cookie", `token=${deletedUserToken}`);

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("User no longer exists");
  });

  it("handles database errors during authentication", async () => {
    prismaMocks.findUserUnique.mockRejectedValueOnce(new Error("Database connection failed"));

    const response = await request(app).get("/api/v1/tasks").set("Cookie", `token=${userToken}`);

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid or expired token");
  });

  it("allows an authenticated admin", async () => {
    const response = await request(app).get("/api/v1/tasks").set("Cookie", `token=${adminToken}`);
    expect(response.status).toBe(200);

    expect(response.body).toEqual({
      data: [],
      nextCursor: null,
      totalTasks: 0,
      completedTasks: 0,
      remainingTasks: 0,
    });
  });

  it("allows an authenticated user", async () => {
    const response = await request(app).get("/api/v1/tasks").set("Cookie", `token=${userToken}`);

    expect(response.status).toBe(200);

    expect(response.body).toEqual({
      data: [],
      nextCursor: null,
      totalTasks: 0,
      completedTasks: 0,
      remainingTasks: 0,
    });
  });
});

describe("Task API Cursor Pagination", () => {
  const sampleTasks = [
    {
      id: 1,
      title: "Learn React",
      description: "React basics",
      completed: false,
      userId: 1,
    },
    {
      id: 2,
      title: "Learn Node.js",
      description: "Backend development",
      completed: true,
      userId: 1,
    },
    {
      id: 3,
      title: "Learn Prisma",
      description: "Database ORM",
      completed: false,
      userId: 1,
    },
  ];

  it("returns the requested number of tasks and a next cursor", async () => {
    prismaMocks.findTasks.mockResolvedValue(sampleTasks);

    const response = await request(app)
      .get("/api/v1/tasks?limit=2")
      .set("Cookie", `token=${userToken}`);

    expect(response.status).toBe(200);

    expect(response.body.data).toHaveLength(2);
    expect(response.body.nextCursor).toBe("2");

    expect(response.body.data[0]).toEqual({
      id: 1,
      title: "Learn React",
      description: "React basics",
      completed: false,
      ownerId: 1,
      dueAt: null,
    });
  });

  it("returns null as nextCursor when there are no more tasks", async () => {
    prismaMocks.findTasks.mockResolvedValue([sampleTasks[0]]);

    const response = await request(app)
      .get("/api/v1/tasks?limit=2")
      .set("Cookie", `token=${userToken}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.nextCursor).toBeNull();
  });

  it("fetches tasks before the supplied cursor", async () => {
    prismaMocks.findTasks.mockResolvedValue([sampleTasks[0]]);

    const response = await request(app)
      .get("/api/v1/tasks?cursor=2&limit=2")
      .set("Cookie", `token=${userToken}`);

    expect(response.status).toBe(200);

    expect(prismaMocks.findTasks).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: {
            lt: 2,
          },
          userId: 1,
        }),
        take: 3,
        orderBy: {
          id: "desc",
        },
      }),
    );
  });

  it("filters completed tasks", async () => {
    prismaMocks.findTasks.mockResolvedValue([sampleTasks[1]]);

    const response = await request(app)
      .get("/api/v1/tasks?status=completed")
      .set("Cookie", `token=${userToken}`);

    expect(response.status).toBe(200);

    expect(prismaMocks.findTasks).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          completed: true,
          userId: 1,
        }),
      }),
    );
  });

  it("filters pending tasks", async () => {
    prismaMocks.findTasks.mockResolvedValue([sampleTasks[0]]);

    const response = await request(app)
      .get("/api/v1/tasks?status=pending")
      .set("Cookie", `token=${userToken}`);

    expect(response.status).toBe(200);

    expect(prismaMocks.findTasks).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          completed: false,
          userId: 1,
        }),
      }),
    );
  });

  it("rejects an invalid status", async () => {
    const response = await request(app)
      .get("/api/v1/tasks?status=unknown")
      .set("Cookie", `token=${userToken}`);

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Invalid query parameters");
  });

  it("rejects a limit greater than 100", async () => {
    const response = await request(app)
      .get("/api/v1/tasks?limit=500")
      .set("Cookie", `token=${userToken}`);

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it("rejects a negative cursor", async () => {
    const response = await request(app)
      .get("/api/v1/tasks?cursor=-5")
      .set("Cookie", `token=${userToken}`);

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it("allows admins to fetch tasks without a user ownership filter", async () => {
    prismaMocks.findTasks.mockResolvedValue([]);

    const response = await request(app).get("/api/v1/tasks").set("Cookie", `token=${adminToken}`);
    expect(response.status).toBe(200);

    expect(prismaMocks.findTasks).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {},
      }),
    );
  });
});
describe("Health API", () => {
  it("returns the server health status", async () => {
    const response = await request(app).get("/health");

    expect(response.status).toBe(200);

    expect(response.body).toEqual({
      status: "ok",
      message: "Server is working",
    });
  });
  describe("Readiness API", () => {
    it("returns 200 when the database is available", async () => {
      const response = await request(app).get("/ready");

      expect(response.status).toBe(200);

      expect(response.body).toEqual({
        status: "ready",
        database: "up",
      });

      expect(prismaMocks.queryRaw).toHaveBeenCalledTimes(1);

      expect(response.headers["x-request-id"]).toBeDefined();
    });

    it("returns 503 when the database is unavailable", async () => {
      prismaMocks.queryRaw.mockRejectedValueOnce(new Error("Database connection failed"));

      const response = await request(app).get("/ready");

      expect(response.status).toBe(503);

      expect(response.body).toEqual({
        status: "not_ready",
        database: "down",
      });

      expect(response.headers["x-request-id"]).toBeDefined();
    });

    it("returns 503 when the database query times out", async () => {
      prismaMocks.queryRaw.mockImplementationOnce(() => new Promise(() => {}));

      const response = await request(app).get("/ready");

      expect(response.status).toBe(503);

      expect(response.body).toEqual({
        status: "not_ready",
        database: "down",
      });
    }, 10000);

    it("keeps the liveness endpoint independent of the database", async () => {
      prismaMocks.queryRaw.mockRejectedValue(new Error("Database unavailable"));

      const response = await request(app).get("/health");

      expect(response.status).toBe(200);

      expect(response.body).toEqual({
        status: "ok",
        message: "Server is working",
      });

      expect(prismaMocks.queryRaw).not.toHaveBeenCalled();
    });
  });
});
