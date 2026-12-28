import { Router } from "express";

import {
  createTaskInputSchema,
  replaceTaskInputSchema,
  taskQuerySchema,
} from "@task-manager/shared";

import { publishTaskEvent } from "../services/task-events.service.js";
import { validateBody } from "../middlewares/validate.middleware.js";
import { NotFoundError } from "../errors/NotFoundError.js";
import { authenticate } from "../middlewares/authenticate.middleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { BadRequestError } from "../errors/BadRequestError.js";
import prisma from "../lib/prisma.js";
import { getTaskSummary, invalidateTaskSummary } from "../services/task-summary.service.js";
import { cleanupTaskAttachments } from "../services/attachment.service.js";
import { AppError } from "../errors/AppError.js";
const router = Router();

router.use(authenticate);

router.get(
  "/summary",
  asyncHandler(async (req, res) => {
    const currentUser = req.user!;

    const startTime = performance.now();

    const { summary, cacheStatus } = await getTaskSummary(currentUser);

    const durationMs = Number((performance.now() - startTime).toFixed(2));

    req.log.info(
      {
        cacheStatus,
        durationMs,
        operation: "task-summary",
      },
      "Task summary retrieved",
    );

    res.setHeader("X-Cache", cacheStatus);
    res.setHeader("Cache-Control", "private, no-store");

    res.status(200).json(summary);
  }),
);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const currentUser = req.user!;

    // Validate query parameters using Zod
    const result = taskQuerySchema.safeParse(req.query);

    if (!result.success) {
      throw new BadRequestError("Invalid query parameters", result.error.flatten());
    }

    const { status, cursor, limit } = result.data;

    // Base condition for role-based access control
    const userWhere = {
      ...(currentUser.role !== "admin" && {
        userId: currentUser.userId,
      }),
    };

    // Apply status filtering and cursor pagination
    const where = {
      ...userWhere,

      ...(status !== undefined && {
        completed: status === "completed",
      }),

      ...(cursor !== undefined && {
        id: {
          lt: Number(cursor),
        },
      }),
    };

    // Fetch paginated tasks and summary counts in parallel
    const [tasks, totalTasks, completedTasks] = await Promise.all([
      // Fetch one extra task to check whether another page exists
      prisma.task.findMany({
        where,
        take: limit + 1,
        orderBy: {
          id: "desc",
        },
      }),

      // Count all tasks belonging to the current user
      prisma.task.count({
        where: userWhere,
      }),

      // Count all completed tasks belonging to the current user
      prisma.task.count({
        where: {
          ...userWhere,
          completed: true,
        },
      }),
    ]);

    // Determine whether another page exists
    const hasMore = tasks.length > limit;

    // Remove the extra record
    const paginatedTasks = hasMore ? tasks.slice(0, limit) : tasks;

    // Map Prisma records to API response format
    const response = paginatedTasks.map((task) => ({
      id: task.id,
      title: task.title,
      description: task.description ?? "",
      completed: task.completed,
      ownerId: task.userId,
      dueAt: task.dueAt?.toISOString() ?? null,
    }));

    // Generate the next cursor
    const lastTask = paginatedTasks.at(-1);

    const nextCursor = hasMore && lastTask ? String(lastTask.id) : null;

    // Calculate remaining tasks
    const remainingTasks = totalTasks - completedTasks;

    // Return paginated tasks and global summary counts
    res.status(200).json({
      data: response,
      nextCursor,
      totalTasks,
      completedTasks,
      remainingTasks,
    });
  }),
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const currentUser = req.user!;

    const task = await prisma.task.findFirst({
      where:
        currentUser.role === "admin"
          ? {
              id,
            }
          : {
              id,
              userId: currentUser.userId,
            },
    });

    if (!task) {
      throw new NotFoundError("Task not found");
    }

    const response = {
      id: task.id,
      title: task.title,
      description: task.description ?? "",
      completed: task.completed,
      ownerId: task.userId,
      dueAt: task.dueAt?.toISOString() ?? null,
    };

    res.status(200).json(response);
  }),
);

router.post(
  "/",
  validateBody(createTaskInputSchema),
  asyncHandler(async (req, res) => {
    const currentUser = req.user!;

    const newTask = await prisma.task.create({
      data: {
        title: req.body.title,
        description: req.body.description,
        completed: false,
        userId: currentUser.userId,

        dueAt: req.body.dueAt ? new Date(req.body.dueAt) : null,
      },
    });

    await invalidateTaskSummary(newTask.userId);

    await publishTaskEvent({
      type: "task.created",
      taskId: newTask.id,
      ownerId: newTask.userId,
    });
    const response = {
      id: newTask.id,
      title: newTask.title,
      description: newTask.description ?? "",
      completed: newTask.completed,
      ownerId: newTask.userId,
      dueAt: newTask.dueAt?.toISOString() ?? null,
    };

    res.status(201).json(response);
  }),
);
router.put(
  "/:id",
  validateBody(replaceTaskInputSchema),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const currentUser = req.user!;

    if (!Number.isSafeInteger(id) || id <= 0) {
      throw new BadRequestError("Invalid task ID.");
    }

    const where =
      currentUser.role === "admin"
        ? { id }
        : {
            id,
            userId: currentUser.userId,
          };

    const updatedTask = await prisma
      .$transaction(
        async (tx) => {
          // Retrieve the existing task.
          const existingTask = await tx.task.findFirst({
            where,
          });

          if (!existingTask) {
            throw new NotFoundError("Task not found");
          }

          // Preserve the deadline when dueAt is omitted.
          const dueAt =
            req.body.dueAt === undefined
              ? existingTask.dueAt
              : req.body.dueAt === null
                ? null
                : new Date(req.body.dueAt);

          // Compare timestamps rather than Date objects.
          const dueDateChanged = existingTask.dueAt?.getTime() !== dueAt?.getTime();

          // Update the task and reset reminder tracking
          // only when the deadline changes.
          const result = await tx.task.updateMany({
            where,

            data: {
              title: req.body.title,
              description: req.body.description,
              completed: req.body.completed,
              dueAt,

              ...(dueDateChanged && {
                reminderSentAt: null,
              }),
            },
          });

          if (result.count === 0) {
            throw new NotFoundError("Task not found");
          }

          const task = await tx.task.findFirst({
            where,
          });

          if (!task) {
            throw new NotFoundError("Task not found");
          }

          return task;
        },

        {
          isolationLevel: "Serializable",
        },
      )
      .catch((error: unknown) => {
        if (
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          error.code === "P2034"
        ) {
          throw new AppError("Task changed during update. Please retry.", 409);
        }

        throw error;
      });

    // Invalidate the task owner's cached summary.
    await invalidateTaskSummary(updatedTask.userId);

    await publishTaskEvent({
      type: "task.updated",
      taskId: updatedTask.id,
      ownerId: updatedTask.userId,
    });
    const response = {
      id: updatedTask.id,
      title: updatedTask.title,
      description: updatedTask.description ?? "",
      completed: updatedTask.completed,
      ownerId: updatedTask.userId,
      dueAt: updatedTask.dueAt?.toISOString() ?? null,
    };

    res.status(200).json(response);
  }),
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const currentUser = req.user!;

    if (!Number.isSafeInteger(id) || id <= 0) {
      throw new BadRequestError("Invalid task ID.");
    }

    const where =
      currentUser.role === "admin"
        ? { id }
        : {
            id,
            userId: currentUser.userId,
          };

    // Delete the task and its attachment records atomically.
    const deletedTask = await prisma
      .$transaction(
        async (tx) => {
          // Verify task ownership.
          const task = await tx.task.findFirst({
            where,
            select: {
              userId: true,
            },
          });

          if (!task) {
            throw new NotFoundError("Task not found");
          }

          // Retrieve attachment storage keys.
          const attachments = await tx.attachment.findMany({
            where: {
              taskId: id,
            },
            select: {
              id: true,
              storageKey: true,
              pendingKey: true,
              status: true,
            },
          });

          // Delete only the attachment versions we retrieved.
          for (const attachment of attachments) {
            const result = await tx.attachment.deleteMany({
              where: {
                id: attachment.id,
                taskId: id,
                status: attachment.status,
                storageKey: attachment.storageKey,
              },
            });

            if (result.count !== 1) {
              throw new AppError("Task attachments changed. Please retry deletion.", 409);
            }
          }

          // Delete the task after removing attachment records.
          const result = await tx.task.deleteMany({
            where,
          });

          if (result.count === 0) {
            throw new NotFoundError("Task not found");
          }

          return {
            userId: task.userId,
            attachments,
          };
        },
        {
          isolationLevel: "Serializable",
        },
      )
      .catch((error: unknown) => {
        if (
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          (error.code === "P2034" || error.code === "P2003")
        ) {
          throw new AppError("Task changed during deletion. Please retry.", 409);
        }

        throw error;
      });

    // Invalidate the deleted task owner's cache.
    await invalidateTaskSummary(deletedTask.userId);

    await publishTaskEvent({
      type: "task.deleted",
      taskId: id,
      ownerId: deletedTask.userId,
    });

    // Clean up storage only after the transaction commits.
    await cleanupTaskAttachments(deletedTask.attachments);

    res.status(200).json({
      message: "Task deleted successfully",
    });
  }),
);
export default router;
