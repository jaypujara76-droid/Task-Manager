import { Router, Request, Response, NextFunction } from "express";
import { authenticate } from "../middlewares/authenticate.middleware.js";
import { authorize } from "../middlewares/authorize.middleware.js";
import prisma from "../lib/prisma.js";

const router = Router();

// Admin dashboard API
router.get(
  "/dashboard",
  authenticate,
  authorize("admin"),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const [totalUsers, totalTasks, completedTasks, pendingTasks, recentUsers, recentTasks] =
        await Promise.all([
          // Total registered users
          prisma.user.count(),

          // Total tasks
          prisma.task.count(),

          // Completed tasks
          prisma.task.count({
            where: { completed: true },
          }),

          // Pending tasks
          prisma.task.count({
            where: { completed: false },
          }),

          // Latest 5 registered users
          prisma.user.findMany({
            take: 5,
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              username: true,
              email: true,
              role: true,
              createdAt: true,
            },
          }),

          // Latest 5 created tasks
          prisma.task.findMany({
            take: 5,
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              title: true,
              description: true,
              completed: true,
              createdAt: true,
              user: {
                select: {
                  username: true,
                  email: true,
                },
              },
            },
          }),
        ]);

      return res.status(200).json({
        success: true,
        data: {
          totalUsers,
          totalTasks,
          completedTasks,
          pendingTasks,
          recentUsers,
          recentTasks,
        },
      });
    } catch (error) {
      next(error);
    }
  },
);

// Get all registered users
router.get(
  "/users",
  authenticate,
  authorize("admin"),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const users = await prisma.user.findMany({
        orderBy: {
          createdAt: "desc",
        },
        select: {
          id: true,
          username: true,
          email: true,
          role: true,
          createdAt: true,
        },
      });

      return res.status(200).json({
        success: true,
        data: users,
      });
    } catch (error) {
      next(error);
    }
  },
);

export default router;
