import { describe, expect, it, vi } from "vitest";
import pino from "pino";
import { Writable } from "node:stream";

import { loggerOptions } from "../config/logger.js";

vi.mock("../config/env.js", () => ({
  env: {
    NODE_ENV: "test",
    LOG_LEVEL: "silent",
  },
}));
function createTestLogger() {
  const logs: string[] = [];

  const destination = new Writable({
    write(chunk, _encoding, callback) {
      logs.push(chunk.toString());
      callback();
    },
  });

  const options = { ...loggerOptions };

  delete options.transport;

  const testLogger = pino(
    {
      ...options,
      level: "info",
    },
    destination,
  );

  return {
    testLogger,
    logs,
  };
}

describe("Logger redaction", () => {
  it("redacts passwords and tokens", () => {
    const { testLogger, logs } = createTestLogger();

    testLogger.info({
      username: "testuser",
      password: "fake-password",
      passwordHash: "fake-hash",
      token: "fake-token",
    });

    const output = JSON.parse(logs[0]!);

    expect(output.username).toBe("testuser");
    expect(output.password).toBe("[REDACTED]");
    expect(output.passwordHash).toBe("[REDACTED]");
    expect(output.token).toBe("[REDACTED]");
  });

  it("redacts nested credentials", () => {
    const { testLogger, logs } = createTestLogger();

    testLogger.info({
      user: {
        username: "testuser",
        password: "fake-password",
        accessToken: "fake-access-token",
        refreshToken: "fake-refresh-token",
      },
    });

    const output = JSON.parse(logs[0]!);

    expect(output.user.username).toBe("testuser");
    expect(output.user.password).toBe("[REDACTED]");
    expect(output.user.accessToken).toBe("[REDACTED]");
    expect(output.user.refreshToken).toBe("[REDACTED]");
  });

  it("redacts authentication headers and cookies", () => {
    const { testLogger, logs } = createTestLogger();

    testLogger.info({
      req: {
        headers: {
          authorization: "Bearer fake-token",
          cookie: "token=fake-cookie",
        },
      },
      res: {
        headers: {
          "set-cookie": "token=fake-session",
        },
      },
    });

    const output = JSON.parse(logs[0]!);

    expect(output.req.headers.authorization).toBe("[REDACTED]");
    expect(output.req.headers.cookie).toBe("[REDACTED]");
    expect(output.res.headers["set-cookie"]).toBe("[REDACTED]");
  });

  it("redacts environment secrets", () => {
    const { testLogger, logs } = createTestLogger();

    testLogger.info({
      JWT_SECRET: "fake-jwt-secret",
      DATABASE_URL: "postgresql://fake-user:fake-password@localhost/db",
      POSTGRES_PASSWORD: "fake-db-password",
    });

    const output = JSON.parse(logs[0]!);

    expect(output.JWT_SECRET).toBe("[REDACTED]");
    expect(output.DATABASE_URL).toBe("[REDACTED]");
    expect(output.POSTGRES_PASSWORD).toBe("[REDACTED]");
  });

  it("does not modify the original object", () => {
    const { testLogger } = createTestLogger();

    const user = {
      username: "testuser",
      password: "fake-password",
    };

    testLogger.info(user);

    expect(user.password).toBe("fake-password");
  });
});
