import { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import {
  taskSchema,
  createTaskInputSchema,
  taskQuerySchema,
  userSchema,
} from "@task-manager/shared";

export const registry = new OpenAPIRegistry();

const signupInputSchema = z.object({
  username: z.string().min(3),
  email: z.string().email(),
  password: z.string().min(6),
});

const loginInputSchema = z.object({
  username: z.string(),
  password: z.string().min(1),
});

// JWT authentication scheme
registry.registerComponent("securitySchemes", "BearerAuth", {
  type: "http",
  scheme: "bearer",
  bearerFormat: "JWT",
});

// Common error response
const errorResponseSchema = z.object({
  message: z.string(),
});

// Task ID parameter
const taskIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

// GET /tasks
registry.registerPath({
  method: "get",
  path: "/tasks",
  tags: ["Tasks"],
  summary: "Get all tasks",
  description: "Returns paginated tasks with status filtering and global summary counts.",
  security: [{ BearerAuth: [] }],
  request: {
    query: taskQuerySchema,
  },
  responses: {
    200: {
      description: "Tasks retrieved successfully",
      content: {
        "application/json": {
          schema: z.object({
            data: z.array(taskSchema),
            nextCursor: z.string().nullable(),
            totalTasks: z.number(),
            completedTasks: z.number(),
            remainingTasks: z.number(),
          }),
        },
      },
    },
    400: {
      description: "Invalid query parameters",
      content: {
        "application/json": {
          schema: errorResponseSchema,
        },
      },
    },
    401: {
      description: "Authentication required",
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/signup",
  tags: ["Authentication"],
  summary: "Register a new user",
  request: {
    body: {
      content: {
        "application/json": {
          schema: signupInputSchema,
        },
      },
    },
  },
  responses: {
    201: {
      description: "User created successfully",
      content: {
        "application/json": {
          schema: z.object({
            message: z.string(),
            user: userSchema.extend({
              email: z.string().email(),
            }),
          }),
        },
      },
    },
    400: {
      description: "Invalid signup details",
    },
    409: {
      description: "Username or email already exists",
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/login",
  tags: ["Authentication"],
  summary: "Login and receive an access token",
  request: {
    body: {
      content: {
        "application/json": {
          schema: loginInputSchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: "Login successful",
      content: {
        "application/json": {
          schema: z.object({
            message: z.string(),
            token: z.string(),
          }),
        },
      },
    },
    400: {
      description: "Username and password are required",
    },
    401: {
      description: "Invalid username or password",
    },
  },
});

registry.registerPath({
  method: "get",
  path: "/tasks/{id}",
  tags: ["Tasks"],
  summary: "Get a task by ID",
  security: [{ BearerAuth: [] }],
  request: {
    params: taskIdParamsSchema,
  },
  responses: {
    200: {
      description: "Task retrieved successfully",
      content: {
        "application/json": {
          schema: taskSchema,
        },
      },
    },
    401: {
      description: "Authentication required",
    },
    404: {
      description: "Task not found",
      content: {
        "application/json": {
          schema: errorResponseSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/tasks",
  tags: ["Tasks"],
  summary: "Create a new task",
  security: [{ BearerAuth: [] }],
  request: {
    body: {
      content: {
        "application/json": {
          schema: createTaskInputSchema,
        },
      },
    },
  },
  responses: {
    201: {
      description: "Task created successfully",
      content: {
        "application/json": {
          schema: taskSchema,
        },
      },
    },
    400: {
      description: "Invalid request body",
      content: {
        "application/json": {
          schema: errorResponseSchema,
        },
      },
    },
    401: {
      description: "Authentication required",
    },
  },
});

registry.registerPath({
  method: "put",
  path: "/tasks/{id}",
  tags: ["Tasks"],
  summary: "Replace an existing task",
  security: [{ BearerAuth: [] }],
  request: {
    params: taskIdParamsSchema,
    body: {
      content: {
        "application/json": {
          schema: createTaskInputSchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: "Task replaced successfully",
      content: {
        "application/json": {
          schema: taskSchema,
        },
      },
    },
    400: {
      description: "Invalid request body",
      content: {
        "application/json": {
          schema: errorResponseSchema,
        },
      },
    },
    401: {
      description: "Authentication required",
    },
    404: {
      description: "Task not found",
    },
  },
});

registry.registerPath({
  method: "delete",
  path: "/tasks/{id}",
  tags: ["Tasks"],
  summary: "Delete a task",
  security: [{ BearerAuth: [] }],
  request: {
    params: taskIdParamsSchema,
  },
  responses: {
    200: {
      description: "Task deleted successfully",
      content: {
        "application/json": {
          schema: z.object({
            message: z.string(),
          }),
        },
      },
    },
    401: {
      description: "Authentication required",
    },
    404: {
      description: "Task not found",
    },
  },
});
