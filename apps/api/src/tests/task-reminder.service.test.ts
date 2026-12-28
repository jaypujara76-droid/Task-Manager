import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findMany: vi.fn(),
  findFirst: vi.fn(),
  updateMany: vi.fn(),
  sendEmail: vi.fn(),
  queueAdd: vi.fn(),
  env: {
    TASK_REMINDERS_ENABLED: true,
    TASK_REMINDER_MINUTES: 30,
  },
}));

vi.mock("../config/env.js", () => ({
  env: mocks.env,
}));

vi.mock("../config/logger.js", () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("../lib/prisma.js", () => ({
  default: {
    task: {
      findMany: mocks.findMany,
      findFirst: mocks.findFirst,
      updateMany: mocks.updateMany,
    },
  },
}));

vi.mock("../services/email.service.js", () => ({
  sendEmail: mocks.sendEmail,
}));

import type { Queue } from "bullmq";

import type { EmailQueueJobData } from "../queues/email.queue.js";

import { queueDueSoonReminders, processTaskReminder } from "../services/task-reminder.service.js";

const queue = {
  add: mocks.queueAdd,
} as unknown as Queue<EmailQueueJobData>;

describe("Task reminder service", () => {
  let dueAt: Date;

  beforeEach(() => {
    vi.resetAllMocks();

    mocks.env.TASK_REMINDERS_ENABLED = true;

    dueAt = new Date(Date.now() + 10 * 60 * 1000);

    mocks.findMany.mockResolvedValue([
      {
        id: 1,
        dueAt,
      },
    ]);

    mocks.findFirst.mockResolvedValue({
      id: 1,
      title: "Learn BullMQ",
      dueAt,
      user: {
        username: "TestUser",
        email: "test@example.com",
      },
    });

    mocks.sendEmail.mockResolvedValue({
      messageId: "test-message-id",
      previewUrl: null,
    });

    mocks.updateMany.mockResolvedValue({
      count: 1,
    });
  });

  it("queues an eligible task reminder", async () => {
    const result = await queueDueSoonReminders(queue);

    expect(result).toEqual({
      eligibleTasks: 1,
    });

    expect(mocks.queueAdd).toHaveBeenCalledWith(
      "task-due-soon",
      {
        taskId: 1,
        dueAt: dueAt.toISOString(),
      },
      {
        jobId: `task-reminder-1-${dueAt.getTime()}`,
      },
    );
  });

  it("uses a deterministic job ID across repeated scans", async () => {
    await queueDueSoonReminders(queue);
    await queueDueSoonReminders(queue);

    expect(mocks.queueAdd).toHaveBeenCalledTimes(2);

    const expectedArguments = [
      "task-due-soon",
      {
        taskId: 1,
        dueAt: dueAt.toISOString(),
      },
      {
        jobId: `task-reminder-1-${dueAt.getTime()}`,
      },
    ];

    expect(mocks.queueAdd).toHaveBeenNthCalledWith(1, ...expectedArguments);

    expect(mocks.queueAdd).toHaveBeenNthCalledWith(2, ...expectedArguments);
  });

  it("does not queue jobs when reminders are disabled", async () => {
    mocks.env.TASK_REMINDERS_ENABLED = false;

    const result = await queueDueSoonReminders(queue);

    expect(result).toEqual({
      eligibleTasks: 0,
    });

    expect(mocks.findMany).not.toHaveBeenCalled();
    expect(mocks.queueAdd).not.toHaveBeenCalled();
  });

  it("does not queue jobs when no eligible tasks exist", async () => {
    mocks.findMany.mockResolvedValue([]);

    const result = await queueDueSoonReminders(queue);

    expect(result).toEqual({
      eligibleTasks: 0,
    });

    expect(mocks.queueAdd).not.toHaveBeenCalled();
  });

  it("sends a reminder to the task owner", async () => {
    const result = await processTaskReminder({
      taskId: 1,
      dueAt: dueAt.toISOString(),
    });

    expect(mocks.sendEmail).toHaveBeenCalledWith({
      to: "test@example.com",
      subject: "Task Manager - Task Due Soon",
      text: expect.stringContaining("Learn BullMQ"),
    });

    expect(result).toEqual({
      success: true,
      messageId: "test-message-id",
    });
  });

  it("records reminderSentAt after successful delivery", async () => {
    await processTaskReminder({
      taskId: 1,
      dueAt: dueAt.toISOString(),
    });

    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: {
        id: 1,
        dueAt,
        reminderSentAt: null,
      },
      data: {
        reminderSentAt: expect.any(Date),
      },
    });
  });

  it("skips tasks that are no longer eligible", async () => {
    mocks.findFirst.mockResolvedValue(null);

    const result = await processTaskReminder({
      taskId: 1,
      dueAt: dueAt.toISOString(),
    });

    expect(result).toEqual({
      skipped: true,
      reason: "task-no-longer-eligible",
    });

    expect(mocks.sendEmail).not.toHaveBeenCalled();
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it("skips processing when reminders are disabled", async () => {
    mocks.env.TASK_REMINDERS_ENABLED = false;

    const result = await processTaskReminder({
      taskId: 1,
      dueAt: dueAt.toISOString(),
    });

    expect(result).toEqual({
      skipped: true,
      reason: "disabled",
    });

    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });

  it("propagates SMTP errors so BullMQ can retry", async () => {
    mocks.sendEmail.mockRejectedValue(new Error("Temporary SMTP failure"));

    await expect(
      processTaskReminder({
        taskId: 1,
        dueAt: dueAt.toISOString(),
      }),
    ).rejects.toThrow("Temporary SMTP failure");

    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it("succeeds after two temporary email failures", async () => {
    mocks.sendEmail
      .mockRejectedValueOnce(new Error("SMTP failure 1"))
      .mockRejectedValueOnce(new Error("SMTP failure 2"))
      .mockResolvedValueOnce({
        messageId: "recovered-message-id",
        previewUrl: null,
      });

    const data = {
      taskId: 1,
      dueAt: dueAt.toISOString(),
    };

    await expect(processTaskReminder(data)).rejects.toThrow("SMTP failure 1");

    await expect(processTaskReminder(data)).rejects.toThrow("SMTP failure 2");

    expect(mocks.updateMany).not.toHaveBeenCalled();

    const result = await processTaskReminder(data);

    expect(result).toEqual({
      success: true,
      messageId: "recovered-message-id",
    });

    expect(mocks.sendEmail).toHaveBeenCalledTimes(3);
    expect(mocks.updateMany).toHaveBeenCalledTimes(1);
  });

  it("filters out completed, expired and already reminded tasks", async () => {
    await queueDueSoonReminders(queue);

    expect(mocks.findMany).toHaveBeenCalledWith({
      where: {
        completed: false,
        reminderSentAt: null,
        dueAt: {
          gt: expect.any(Date),
          lte: expect.any(Date),
        },
      },
      select: {
        id: true,
        dueAt: true,
      },
    });
  });

  it("rechecks the original deadline before sending", async () => {
    await processTaskReminder({
      taskId: 1,
      dueAt: dueAt.toISOString(),
    });

    expect(mocks.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 1,
          completed: false,
          reminderSentAt: null,
          dueAt: {
            equals: dueAt,
            gt: expect.any(Date),
            lte: expect.any(Date),
          },
        },
      }),
    );
  });
});
