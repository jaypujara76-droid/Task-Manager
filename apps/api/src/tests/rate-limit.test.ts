import { describe, expect, it } from "vitest";
import request from "supertest";

// Set environment variables before importing the application
process.env.NODE_ENV ??= "test";
process.env.DATABASE_URL ??= "postgresql://test:test@localhost:5432/task_manager_test";
process.env.JWT_SECRET = "task-manager-vitest-secret-only-2026";

const app = (await import("../app.js")).default;

describe("Login rate limiting", () => {
  it("rejects the 11th login request with HTTP 429", async () => {
    const responses = [];

    // Send 10 requests within the allowed limit
    for (let i = 0; i < 10; i++) {
      const response = await request(app).post("/api/v1/login").send({});

      responses.push(response);
    }

    // All first 10 requests should reach the login handler
    for (const response of responses) {
      expect(response.status).toBe(400);
    }

    // The 11th request should be rate limited
    const limitedResponse = await request(app).post("/api/v1/login").send({});

    expect(limitedResponse.status).toBe(429);

    expect(limitedResponse.body).toEqual({
      success: false,
      message: "Too many login attempts. Please try again later.",
    });
  });
});
