import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  publish: vi.fn(),
  isRedisReady: vi.fn(),
  broadcastTaskEvent: vi.fn(),
  connect: vi.fn(),
  subscribe: vi.fn(),
  disconnect: vi.fn(),
  handlers: new Map<string, (...args: never[]) => void>(),
  env: {
    NODE_ENV: "development",
    REDIS_URL: "redis://127.0.0.1:6379",
  },
}));

vi.mock("../config/env.js", () => ({
  env: mocks.env,
}));

vi.mock("../config/logger.js", () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
  },
}));

vi.mock("../config/redis.js", () => ({
  redis: {
    publish: mocks.publish,
  },
  isRedisReady: mocks.isRedisReady,
}));

vi.mock("../services/sse.service.js", () => ({
  broadcastTaskEvent: mocks.broadcastTaskEvent,
}));

vi.mock("ioredis", () => ({
  Redis: class {
    on(event: string, handler: (...args: never[]) => void) {
      mocks.handlers.set(event, handler);
      return this;
    }

    connect = mocks.connect;
    subscribe = mocks.subscribe;
    disconnect = mocks.disconnect;
  },
}));

import {
  connectTaskEvents,
  disconnectTaskEvents,
  publishTaskEvent,
} from "../services/task-events.service.js";

const channel = "task-manager:events:tasks";

const event = {
  type: "task.created" as const,
  taskId: 100,
  ownerId: 3,
};

function emitMessage(message: string, messageChannel = channel) {
  const handler = mocks.handlers.get("message");

  if (!handler) {
    throw new Error("Redis message handler not registered");
  }

  const messageHandler = handler as (channel: string, message: string) => void;

  messageHandler(messageChannel, message);
}

beforeEach(() => {
  vi.resetAllMocks();

  mocks.handlers.clear();

  mocks.env.NODE_ENV = "development";
  mocks.env.REDIS_URL = "redis://127.0.0.1:6379";

  mocks.isRedisReady.mockReturnValue(true);
  mocks.publish.mockResolvedValue(1);
  mocks.connect.mockResolvedValue(undefined);
  mocks.subscribe.mockResolvedValue(1);
});

afterEach(() => {
  disconnectTaskEvents();
});

describe("Task event publishing", () => {
  it("always broadcasts events locally", async () => {
    await publishTaskEvent(event);

    expect(mocks.broadcastTaskEvent).toHaveBeenCalledWith(event);
  });

  it("publishes events to the Redis channel", async () => {
    await publishTaskEvent(event);

    expect(mocks.publish).toHaveBeenCalledWith(channel, expect.any(String));

    const payload = JSON.parse(mocks.publish.mock.calls[0]?.[1] ?? "{}");

    expect(payload).toEqual({
      ...event,
      origin: expect.any(String),
    });
  });

  it("continues local delivery when Redis is unavailable", async () => {
    mocks.isRedisReady.mockReturnValue(false);

    await publishTaskEvent(event);

    expect(mocks.broadcastTaskEvent).toHaveBeenCalledWith(event);

    expect(mocks.publish).not.toHaveBeenCalled();
  });

  it("handles Redis publishing failures", async () => {
    mocks.publish.mockRejectedValueOnce(new Error("Redis unavailable"));

    await expect(publishTaskEvent(event)).resolves.toBeUndefined();

    expect(mocks.broadcastTaskEvent).toHaveBeenCalledOnce();
  });
});

describe("Redis task event subscriber", () => {
  it("connects a dedicated Redis subscriber", async () => {
    await connectTaskEvents();

    expect(mocks.connect).toHaveBeenCalledOnce();
  });

  it("subscribes to the task events channel when ready", async () => {
    await connectTaskEvents();

    const readyHandler = mocks.handlers.get("ready");

    if (!readyHandler) {
      throw new Error("Ready handler not registered");
    }

    readyHandler();

    expect(mocks.subscribe).toHaveBeenCalledWith(channel);
  });

  it("does not create duplicate subscriber connections", async () => {
    await connectTaskEvents();
    await connectTaskEvents();

    expect(mocks.connect).toHaveBeenCalledOnce();
  });

  it("does not connect in the test environment", async () => {
    mocks.env.NODE_ENV = "test";

    await connectTaskEvents();

    expect(mocks.connect).not.toHaveBeenCalled();
  });

  it("does not connect without a Redis URL", async () => {
    mocks.env.REDIS_URL = "";

    await connectTaskEvents();

    expect(mocks.connect).not.toHaveBeenCalled();
  });

  it("handles Redis connection failures", async () => {
    mocks.connect.mockRejectedValueOnce(new Error("Connection failed"));

    await expect(connectTaskEvents()).resolves.toBeUndefined();
  });

  it("broadcasts events received from another API instance", async () => {
    await connectTaskEvents();

    const remoteEvent = {
      ...event,
      origin: randomUUID(),
    };

    emitMessage(JSON.stringify(remoteEvent));

    expect(mocks.broadcastTaskEvent).toHaveBeenCalledWith(remoteEvent);
  });

  it("ignores events originating from the same API instance", async () => {
    await connectTaskEvents();
    await publishTaskEvent(event);

    const publishedMessage = mocks.publish.mock.calls[0]?.[1];

    if (typeof publishedMessage !== "string") {
      throw new Error("No Redis event was published");
    }

    mocks.broadcastTaskEvent.mockClear();

    emitMessage(publishedMessage);

    expect(mocks.broadcastTaskEvent).not.toHaveBeenCalled();
  });

  it("ignores messages from unrelated channels", async () => {
    await connectTaskEvents();

    emitMessage(
      JSON.stringify({
        ...event,
        origin: randomUUID(),
      }),
      "unrelated-channel",
    );

    expect(mocks.broadcastTaskEvent).not.toHaveBeenCalled();
  });

  it("ignores malformed JSON messages", async () => {
    await connectTaskEvents();

    emitMessage("invalid-json");

    expect(mocks.broadcastTaskEvent).not.toHaveBeenCalled();
  });

  it("ignores events that fail schema validation", async () => {
    await connectTaskEvents();

    emitMessage(
      JSON.stringify({
        type: "invalid-event",
        taskId: -1,
        ownerId: 3,
        origin: randomUUID(),
      }),
    );

    expect(mocks.broadcastTaskEvent).not.toHaveBeenCalled();
  });

  it("disconnects the Redis subscriber", async () => {
    await connectTaskEvents();

    disconnectTaskEvents();

    expect(mocks.disconnect).toHaveBeenCalledOnce();
  });
});
