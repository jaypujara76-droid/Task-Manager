import type { Queue } from "bullmq";

import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import prisma from "../lib/prisma.js";

import type { EmailQueueJobData, TaskReminderJobData } from "../queues/email.queue.js";

import { sendEmail } from "./email.service.js";

export async function queueDueSoonReminders(queue: Queue<EmailQueueJobData>) {
  if (!env.TASK_REMINDERS_ENABLED) {
    return { eligibleTasks: 0 };
  }

  const now = new Date();

  const reminderWindow = new Date(now.getTime() + env.TASK_REMINDER_MINUTES * 60 * 1000);

  const tasks = await prisma.task.findMany({
    where: {
      completed: false,
      reminderSentAt: null,

      dueAt: {
        gt: now,
        lte: reminderWindow,
      },
    },

    select: {
      id: true,
      dueAt: true,
    },
  });

  for (const task of tasks) {
    if (!task.dueAt) {
      continue;
    }

    const jobId = `task-reminder-${task.id}-${task.dueAt.getTime()}`;

    await queue.add(
      "task-due-soon",
      {
        taskId: task.id,
        dueAt: task.dueAt.toISOString(),
      },
      {
        jobId,
      },
    );
  }

  logger.info(
    {
      eligibleTasks: tasks.length,
    },
    "Task reminder scan completed",
  );

  return {
    eligibleTasks: tasks.length,
  };
}

export async function processTaskReminder(data: TaskReminderJobData) {
  if (!env.TASK_REMINDERS_ENABLED) {
    return { skipped: true, reason: "disabled" };
  }

  const expectedDueAt = new Date(data.dueAt);

  const now = new Date();

  const reminderWindow = new Date(now.getTime() + env.TASK_REMINDER_MINUTES * 60 * 1000);

  const task = await prisma.task.findFirst({
    where: {
      id: data.taskId,
      completed: false,
      reminderSentAt: null,
      dueAt: {
        equals: expectedDueAt,
        gt: now,
        lte: reminderWindow,
      },
    },

    select: {
      id: true,
      title: true,
      dueAt: true,

      user: {
        select: {
          username: true,
          email: true,
        },
      },
    },
  });

  if (!task || !task.dueAt) {
    logger.info({ taskId: data.taskId }, "Task reminder skipped");

    return {
      skipped: true,
      reason: "task-no-longer-eligible",
    };
  }

  const result = await sendEmail({
    to: task.user.email,

    subject: "Task Manager - Task Due Soon",

    text: [
      `Hello ${task.user.username},`,
      "",
      "This is a reminder that your task is due soon.",
      "",
      `Task: ${task.title}`,
      `Due date (UTC): ${task.dueAt.toISOString()}`,
      "",
      "Please complete your task before the deadline.",
      "",
      "Regards,",
      "Task Manager",
    ].join("\n"),
  });

  await prisma.task.updateMany({
    where: {
      id: task.id,
      dueAt: expectedDueAt,
      reminderSentAt: null,
    },

    data: {
      reminderSentAt: new Date(),
    },
  });

  logger.info(
    {
      taskId: task.id,
      messageId: result.messageId,
    },
    "Task reminder email sent",
  );

  return {
    success: true,
    messageId: result.messageId,
  };
}
