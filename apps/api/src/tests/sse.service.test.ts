import type { Response } from "express";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  addSseClient,
  removeSseClient,
  broadcastTaskEvent,
  canAcceptSseClient,
  getSseClientCount,
  writeSseMessage,
} from "../services/sse.service.js";

function createMockResponse() {
  const response = {
    write: vi.fn().mockReturnValue(true),
    destroy: vi.fn(),
    destroyed: false,
    writableEnded: false,
  };

  return {
    mock: response,
    response: response as unknown as Response,
  };
}

const clientIds: string[] = [];

function registerClient(userId: number, role: "user" | "admin" = "user") {
  const { mock, response } = createMockResponse();

  const clientId = addSseClient(userId, role, response);

  clientIds.push(clientId);

  return { clientId, mock, response };
}

afterEach(() => {
  for (const clientId of clientIds) {
    removeSseClient(clientId);
  }

  clientIds.length = 0;
  vi.clearAllMocks();
});

describe("SSE service", () => {
  it("registers a new client", () => {
    registerClient(3);

    expect(getSseClientCount()).toBe(1);
  });

  it("removes a disconnected client", () => {
    const { clientId } = registerClient(3);

    removeSseClient(clientId);

    expect(getSseClientCount()).toBe(0);
  });

  it("allows a new connection", () => {
    expect(canAcceptSseClient(3)).toBe(true);
  });

  it("enforces the per-user connection limit", () => {
    for (let index = 0; index < 10; index++) {
      registerClient(3);
    }

    expect(canAcceptSseClient(3)).toBe(false);
    expect(canAcceptSseClient(5)).toBe(true);
  });

  it("sends task events to the task owner", () => {
    const owner = registerClient(3);

    broadcastTaskEvent({
      type: "task.created",
      taskId: 100,
      ownerId: 3,
    });

    expect(owner.mock.write).toHaveBeenCalledWith('event: task.created\ndata: {"taskId":100}\n\n');
  });

  it("does not send events to unrelated users", () => {
    const unrelatedUser = registerClient(5);

    broadcastTaskEvent({
      type: "task.created",
      taskId: 100,
      ownerId: 3,
    });

    expect(unrelatedUser.mock.write).not.toHaveBeenCalled();
  });

  it("sends task events to administrators", () => {
    const admin = registerClient(1, "admin");

    broadcastTaskEvent({
      type: "task.updated",
      taskId: 100,
      ownerId: 3,
    });

    expect(admin.mock.write).toHaveBeenCalledWith('event: task.updated\ndata: {"taskId":100}\n\n');
  });

  it("sends events to multiple tabs of the same user", () => {
    const firstTab = registerClient(3);
    const secondTab = registerClient(3);

    broadcastTaskEvent({
      type: "task.deleted",
      taskId: 100,
      ownerId: 3,
    });

    expect(firstTab.mock.write).toHaveBeenCalledTimes(1);
    expect(secondTab.mock.write).toHaveBeenCalledTimes(1);
  });

  it.each(["task.created", "task.updated", "task.deleted"] as const)(
    "formats the %s event correctly",
    (type) => {
      const client = registerClient(3);

      broadcastTaskEvent({
        type,
        taskId: 42,
        ownerId: 3,
      });

      expect(client.mock.write).toHaveBeenCalledWith(`event: ${type}\ndata: {"taskId":42}\n\n`);
    },
  );

  it("does not expose ownerId in the event payload", () => {
    const client = registerClient(3);

    broadcastTaskEvent({
      type: "task.created",
      taskId: 100,
      ownerId: 3,
    });

    const message = client.mock.write.mock.calls[0]?.[0];

    expect(typeof message).toBe("string");
    expect(message).not.toContain("ownerId");
  });

  it("does not write to a destroyed connection", () => {
    const { mock, response } = createMockResponse();

    mock.destroyed = true;

    writeSseMessage(response, ": heartbeat\n\n");

    expect(mock.write).not.toHaveBeenCalled();
  });

  it("does not write to an ended connection", () => {
    const { mock, response } = createMockResponse();

    mock.writableEnded = true;

    writeSseMessage(response, ": heartbeat\n\n");

    expect(mock.write).not.toHaveBeenCalled();
  });

  it("destroys a connection experiencing backpressure", () => {
    const { mock, response } = createMockResponse();

    mock.write.mockReturnValue(false);

    writeSseMessage(response, ": heartbeat\n\n");

    expect(mock.destroy).toHaveBeenCalledOnce();
  });

  it("destroys a connection when writing fails", () => {
    const { mock, response } = createMockResponse();

    mock.write.mockImplementation(() => {
      throw new Error("Connection closed");
    });

    writeSseMessage(response, ": heartbeat\n\n");

    expect(mock.destroy).toHaveBeenCalledOnce();
  });

  it("removes stale clients during broadcasting", () => {
    const client = registerClient(3);

    client.mock.destroyed = true;

    broadcastTaskEvent({
      type: "task.updated",
      taskId: 100,
      ownerId: 3,
    });

    expect(getSseClientCount()).toBe(0);
  });
});
