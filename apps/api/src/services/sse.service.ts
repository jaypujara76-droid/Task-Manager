import type { Response } from "express";
import { randomUUID } from "node:crypto";

export type TaskEventType = "task.created" | "task.updated" | "task.deleted";

export type TaskEvent = {
  type: TaskEventType;
  taskId: number;
  ownerId: number;
};

type SseClient = {
  id: string;
  userId: number;
  role: "admin" | "user";
  response: Response;
};

const clients = new Map<string, SseClient>();

const MAX_CLIENTS = 1000;
const MAX_CLIENTS_PER_USER = 10;

export function canAcceptSseClient(userId: number): boolean {
  if (clients.size >= MAX_CLIENTS) {
    return false;
  }

  let userConnections = 0;

  for (const client of clients.values()) {
    if (client.userId === userId) {
      userConnections++;
    }
  }

  return userConnections < MAX_CLIENTS_PER_USER;
}

export function addSseClient(userId: number, role: "admin" | "user", response: Response): string {
  const id = randomUUID();

  clients.set(id, {
    id,
    userId,
    role,
    response,
  });

  return id;
}

export function removeSseClient(clientId: string): void {
  clients.delete(clientId);
}

export function getSseClientCount(): number {
  return clients.size;
}

export function writeSseMessage(response: Response, message: string): void {
  if (response.destroyed || response.writableEnded) {
    return;
  }

  try {
    const accepted = response.write(message);

    if (!accepted) {
      response.destroy();
    }
  } catch {
    response.destroy();
  }
}

export function broadcastTaskEvent(event: TaskEvent): void {
  const message =
    `event: ${event.type}\n` +
    `data: ${JSON.stringify({
      taskId: event.taskId,
    })}\n\n`;

  for (const client of clients.values()) {
    const canReceive = client.role === "admin" || client.userId === event.ownerId;

    if (!canReceive) {
      continue;
    }

    if (client.response.destroyed || client.response.writableEnded) {
      removeSseClient(client.id);
      continue;
    }

    writeSseMessage(client.response, message);
  }
}
