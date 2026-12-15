import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";
import bcrypt from "bcrypt";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});

const prisma = new PrismaClient({
  adapter,
});

// Create a task only if it doesn't already exist.
async function ensureTask(userId: number, title: string, description: string, completed: boolean) {
  const existingTask = await prisma.task.findFirst({
    where: {
      userId,
      title,
    },
  });

  if (existingTask) {
    console.log(`Task already exists: ${title}`);
    return;
  }

  await prisma.task.create({
    data: {
      userId,
      title,
      description,
      completed,
    },
  });

  console.log(`Created task: ${title}`);
}

async function main() {
  console.log("Starting seed...");

  const users = [
    {
      username: "jay",
      email: "jay@example.com",
      password: "123456",
      role: "user",
      tasks: [
        {
          title: "Learn Node.js",
          description: "Practice Express APIs",
          completed: false,
        },
        {
          title: "Learn PostgreSQL",
          description: "Practice SQL queries",
          completed: false,
        },
        {
          title: "Learn Prisma",
          description: "Practice Prisma ORM",
          completed: true,
        },
      ],
    },
    {
      username: "admin",
      email: "admin@example.com",
      password: "admin123",
      role: "admin",
      tasks: [
        {
          title: "Manage Users",
          description: "Practice user management",
          completed: false,
        },
        {
          title: "Review Tasks",
          description: "Review task progress",
          completed: true,
        },
      ],
    },
    {
      username: "rahul",
      email: "rahul@example.com",
      password: "rahul123",
      role: "user",
      tasks: [
        {
          title: "Learn TypeScript",
          description: "Practice TypeScript basics",
          completed: false,
        },
        {
          title: "Learn Express",
          description: "Build REST APIs",
          completed: false,
        },
      ],
    },
  ];

  for (const userData of users) {
    const passwordHash = await bcrypt.hash(userData.password, 10);

    const user = await prisma.user.upsert({
      where: {
        email: userData.email,
      },
      update: {},
      create: {
        username: userData.username,
        email: userData.email,
        passwordHash,
        role: userData.role,
      },
    });

    console.log(`Ensured user: ${user.username}`);

    for (const task of userData.tasks) {
      await ensureTask(user.id, task.title, task.description, task.completed);
    }
  }

  console.log("Seed completed!");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
