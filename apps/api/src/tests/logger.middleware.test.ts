import { beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import pino from "pino";
import request from "supertest";
import { Writable } from "node:stream";

const { logs } = vi.hoisted(() => ({
  logs: [] as string[],
}));

vi.mock("../config/logger.js", () => {
  const destination = new Writable({
    write(chunk, _encoding, callback) {
      logs.push(chunk.toString());
      callback();
    },
  });

  return {
    logger: pino(
      {
        level: "info",
      },
      destination,
    ),
  };
});

import { logger } from "../middlewares/logger.middleware.js";

const app = express();

app.use(logger);
app.use(express.json());

// Successful response.
app.get("/success", (_req, res) => {
  res.status(200).json({
    success: true,
  });
});

// Client error response.
app.get("/bad-request", (_req, res) => {
  res.status(400).json({
    success: false,
  });
});

// Server error response.
app.get("/server-error", (_req, res) => {
  res.status(500).json({
    success: false,
  });
});

// Request and response containing sensitive information.
app.post("/sensitive", (_req, res) => {
  res.setHeader("Set-Cookie", "token=fake-session-secret");

  res.status(200).json({
    success: true,
  });
});

// Server error containing a sensitive message.
app.get("/sensitive-error", (_req, res) => {
  Object.assign(res, {
    err: new Error("fake-database-secret"),
  });

  res.status(500).json({
    success: false,
  });
});

function getLastLog() {
  return JSON.parse(logs[logs.length - 1]!);
}

beforeEach(() => {
  logs.length = 0;
});

describe("HTTP logger middleware", () => {
  it("generates a valid UUID request ID", async () => {
    const response = await request(app).get("/success");

    expect(response.headers["x-request-id"]).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });

  it("generates different IDs for different requests", async () => {
    const first = await request(app).get("/success");
    const second = await request(app).get("/success");

    expect(first.headers["x-request-id"]).not.toBe(second.headers["x-request-id"]);
  });

  it("correlates the response request ID with the log", async () => {
    const response = await request(app).get("/success");

    const log = getLastLog();

    expect(log.req.id).toBe(response.headers["x-request-id"]);

    expect(log.req.method).toBe("GET");
    expect(log.req.url).toBe("/success");
  });

  it("logs successful requests at INFO level", async () => {
    await request(app).get("/success");

    const log = getLastLog();

    expect(log.level).toBe(30);
    expect(log.res.statusCode).toBe(200);
    expect(log.msg).toBe("Request completed");
  });

  it("logs client errors at WARN level", async () => {
    await request(app).get("/bad-request");

    const log = getLastLog();

    expect(log.level).toBe(40);
    expect(log.res.statusCode).toBe(400);
  });

  it("logs server errors at ERROR level", async () => {
    await request(app).get("/server-error");

    const log = getLastLog();

    expect(log.level).toBe(50);
    expect(log.res.statusCode).toBe(500);
    expect(log.msg).toBe("Request failed");
  });

  it("records the response duration", async () => {
    await request(app).get("/success");

    const log = getLastLog();

    expect(typeof log.responseTime).toBe("number");
    expect(log.responseTime).toBeGreaterThanOrEqual(0);
  });

  it("excludes sensitive query parameters", async () => {
    await request(app).get("/success?token=fake-query-secret");

    const log = getLastLog();

    expect(log.req.url).toBe("/success");

    expect(logs.join("")).not.toContain("fake-query-secret");
  });

  it("excludes sensitive headers, cookies and request bodies", async () => {
    await request(app)
      .post("/sensitive")
      .set("Authorization", "Bearer fake-auth-secret")
      .set("Cookie", "token=fake-cookie-secret")
      .send({
        password: "fake-password-secret",
      });

    const log = getLastLog();
    const output = logs.join("");

    expect(log.req.headers).toBeUndefined();
    expect(log.req.body).toBeUndefined();
    expect(log.res.headers).toBeUndefined();

    expect(output).not.toContain("fake-auth-secret");
    expect(output).not.toContain("fake-cookie-secret");
    expect(output).not.toContain("fake-password-secret");
    expect(output).not.toContain("fake-session-secret");
  });

  it("excludes sensitive error messages and stack traces", async () => {
    await request(app).get("/sensitive-error");

    const log = getLastLog();

    expect(log.err.type).toBe("Error");
    expect(log.err.message).toBeUndefined();
    expect(log.err.stack).toBeUndefined();

    expect(logs.join("")).not.toContain("fake-database-secret");
  });
});
