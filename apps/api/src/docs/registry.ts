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
const taskSummarySchema = z.object({
  totalTasks: z.number().int().nonnegative(),
  completedTasks: z.number().int().nonnegative(),
  remainingTasks: z.number().int().nonnegative(),
});

const cacheResponseHeaders = {
  "X-Cache": {
    description: "Cache status of the task summary",
    schema: {
      type: "string" as const,
      enum: ["HIT", "MISS", "BYPASS"],
    },
  },
};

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
  description:
    "Returns paginated tasks with status filtering and cached summary counts. Users receive their own tasks, while administrators can access all tasks.",
  security: [{ BearerAuth: [] }],
  request: {
    query: taskQuerySchema,
  },
  responses: {
    200: {
      description: "Tasks retrieved successfully",
      headers: cacheResponseHeaders,
      content: {
        "application/json": {
          schema: taskSummarySchema.extend({
            data: z.array(taskSchema),
            nextCursor: z.string().nullable(),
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

// GET /tasks/summary
registry.registerPath({
  method: "get",
  path: "/tasks/summary",
  tags: ["Tasks"],
  summary: "Get cached task summary",
  description:
    "Returns total, completed and remaining task counts. Uses Redis caching with a configurable TTL and falls back to PostgreSQL when Redis is unavailable. Users receive their own statistics, while administrators receive global statistics.",
  security: [{ BearerAuth: [] }],
  responses: {
    200: {
      description: "Task summary retrieved successfully",
      headers: cacheResponseHeaders,
      content: {
        "application/json": {
          schema: taskSummarySchema,
        },
      },
    },
    401: {
      description: "Authentication required",
      content: {
        "application/json": {
          schema: errorResponseSchema,
        },
      },
    },
    500: {
      description: "Internal server error",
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
// Attachment authentication scheme
registry.registerComponent("securitySchemes", "CookieAuth", {
  type: "apiKey",
  in: "cookie",
  name: "token",
});

// Attachment route parameters
const attachmentTaskParamsSchema = z.object({
  taskId: z.coerce.number().int().positive().max(2147483647),
});

const attachmentParamsSchema = attachmentTaskParamsSchema.extend({
  attachmentId: z.uuid(),
});

// Upload initiation request
const initiateAttachmentInputSchema = z.strictObject({
  filename: z.string().min(1).max(255),
  contentType: z.string().min(1).max(100),
  size: z.number().int().positive(),
});

// Common attachment metadata
const attachmentMetadataSchema = z.object({
  id: z.uuid(),
  taskId: z.number().int().positive(),
  filename: z.string(),
  contentType: z.enum(["application/pdf", "image/png", "image/jpeg", "image/webp"]),
  size: z.number().int().positive(),
  createdAt: z.iso.datetime(),
});

// Pending attachment response
const pendingAttachmentSchema = attachmentMetadataSchema.extend({
  status: z.literal("PENDING"),
  expiresAt: z.iso.datetime(),
});

// Confirmed attachment response
const readyAttachmentSchema = attachmentMetadataSchema.extend({
  status: z.literal("READY"),
  updatedAt: z.iso.datetime(),
});

// Attachment listing response
const listedAttachmentSchema = readyAttachmentSchema.extend({
  uploadedById: z.number().int().positive(),
});

// Upload URL response
const initiateAttachmentResponseSchema = z.object({
  attachment: pendingAttachmentSchema,
  uploadUrl: z.url(),
});

// Download URL response
const attachmentDownloadResponseSchema = z.object({
  attachmentId: z.uuid(),
  filename: z.string(),
  downloadUrl: z.url(),
  expiresIn: z.number().int().positive(),
});

// Responses containing sensitive or temporary information
const noStoreResponseHeaders = {
  "Cache-Control": {
    description: "Prevents caching of the response",
    schema: {
      type: "string" as const,
      enum: ["no-store"],
    },
  },
};

// Reusable attachment error responses
function attachmentErrorResponse(description: string) {
  return {
    description,
    content: {
      "application/json": {
        schema: errorResponseSchema,
      },
    },
  };
}
registry.registerPath({
  method: "post",
  path: "/tasks/{taskId}/attachments/initiate",
  tags: ["Attachments"],
  summary: "Initiate an attachment upload",
  description:
    "Creates pending attachment metadata and generates a temporary presigned PUT URL. Upload the file directly to object storage using the declared Content-Type, then call the confirmation endpoint. Supported types are PDF, PNG, JPEG and WEBP. The default maximum file size is 5 MiB and the default URL validity is 300 seconds. Both limits are configurable.",
  security: [{ CookieAuth: [] }],
  request: {
    params: attachmentTaskParamsSchema,
    body: {
      required: true,
      content: {
        "application/json": {
          schema: initiateAttachmentInputSchema,
        },
      },
    },
  },
  responses: {
    201: {
      description: "Upload initiated successfully",
      headers: noStoreResponseHeaders,
      content: {
        "application/json": {
          schema: initiateAttachmentResponseSchema,
        },
      },
    },
    400: attachmentErrorResponse("Invalid task ID, filename, file type or file size"),
    401: attachmentErrorResponse("Authentication required"),
    404: attachmentErrorResponse("Task not found or inaccessible"),
    503: attachmentErrorResponse("Object storage unavailable"),
    500: attachmentErrorResponse("Internal server error"),
  },
});
registry.registerPath({
  method: "post",
  path: "/tasks/{taskId}/attachments/{attachmentId}/confirm",
  tags: ["Attachments"],
  summary: "Confirm an uploaded attachment",
  description:
    "Verifies the uploaded object's size, MIME type and file signature before marking the attachment as READY. Regular users can confirm their own uploads, while administrators can confirm uploads for any accessible task. Repeated confirmation of an already confirmed attachment is supported.",
  security: [{ CookieAuth: [] }],
  request: {
    params: attachmentParamsSchema,
  },
  responses: {
    200: {
      description: "Attachment confirmed successfully",
      content: {
        "application/json": {
          schema: readyAttachmentSchema,
        },
      },
    },
    400: attachmentErrorResponse(
      "Invalid parameters, missing uploaded object or invalid file content",
    ),
    401: attachmentErrorResponse("Authentication required"),
    404: attachmentErrorResponse("Task or attachment not found or inaccessible"),
    409: attachmentErrorResponse("Attachment confirmation conflict"),
    410: attachmentErrorResponse("Pending upload has expired"),
    503: attachmentErrorResponse("Object storage unavailable or verification failed"),
    500: attachmentErrorResponse("Internal server error"),
  },
});
registry.registerPath({
  method: "get",
  path: "/tasks/{taskId}/attachments",
  tags: ["Attachments"],
  summary: "List task attachments",
  description:
    "Returns confirmed READY attachments ordered by creation date, newest first. Task owners and administrators can access the list. Pending uploads are excluded.",
  security: [{ CookieAuth: [] }],
  request: {
    params: attachmentTaskParamsSchema,
  },
  responses: {
    200: {
      description: "Attachments retrieved successfully",
      headers: noStoreResponseHeaders,
      content: {
        "application/json": {
          schema: z.array(listedAttachmentSchema),
        },
      },
    },
    400: attachmentErrorResponse("Invalid task ID"),
    401: attachmentErrorResponse("Authentication required"),
    404: attachmentErrorResponse("Task not found or inaccessible"),
    500: attachmentErrorResponse("Internal server error"),
  },
});
registry.registerPath({
  method: "get",
  path: "/tasks/{taskId}/attachments/{attachmentId}/download",
  tags: ["Attachments"],
  summary: "Generate an attachment download URL",
  description:
    "Generates a temporary presigned GET URL for a confirmed attachment. Only the task owner or an administrator can request the URL. The default validity period is 300 seconds. Treat the returned URL as a temporary access credential.",
  security: [{ CookieAuth: [] }],
  request: {
    params: attachmentParamsSchema,
  },
  responses: {
    200: {
      description: "Download URL generated successfully",
      headers: noStoreResponseHeaders,
      content: {
        "application/json": {
          schema: attachmentDownloadResponseSchema,
        },
      },
    },
    400: attachmentErrorResponse("Invalid request parameters"),
    401: attachmentErrorResponse("Authentication required"),
    404: attachmentErrorResponse("Task or confirmed attachment not found or inaccessible"),
    503: attachmentErrorResponse("Object storage unavailable"),
    500: attachmentErrorResponse("Internal server error"),
  },
});
registry.registerPath({
  method: "delete",
  path: "/tasks/{taskId}/attachments/{attachmentId}",
  tags: ["Attachments"],
  summary: "Delete a task attachment",
  description:
    "Deletes pending or confirmed attachment metadata in a database transaction, followed by best-effort storage cleanup. Task owners and administrators can delete attachments. Storage cleanup failures are logged.",
  security: [{ CookieAuth: [] }],
  request: {
    params: attachmentParamsSchema,
  },
  responses: {
    200: {
      description: "Attachment deleted successfully",
      content: {
        "application/json": {
          schema: z.object({
            message: z.string(),
          }),
        },
      },
    },
    400: attachmentErrorResponse("Invalid request parameters"),
    401: attachmentErrorResponse("Authentication required"),
    404: attachmentErrorResponse("Task or attachment not found or inaccessible"),
    409: attachmentErrorResponse("Attachment deletion conflict"),
    503: attachmentErrorResponse("Object storage unavailable"),
    500: attachmentErrorResponse("Internal server error"),
  },
});
registry.registerPath({
  method: "get",
  path: "/events/tasks",
  tags: ["Realtime"],
  summary: "Subscribe to realtime task events",
  description:
    "Establishes an authenticated Server-Sent Events stream. " +
    "Normal users receive their own task events, while administrators " +
    "receive events for all users. The stream sends heartbeat comments " +
    "and supports automatic reconnection.",
  security: [{ CookieAuth: [] }],
  responses: {
    200: {
      description: "Realtime SSE connection established",
      content: {
        "text/event-stream": {
          schema: {
            type: "string",
            example:
              'event: connected\ndata: {"connected":true}\n\n' +
              'event: task.created\ndata: {"taskId":42}\n\n',
          },
        },
      },
    },
    401: {
      description: "Invalid, missing or expired authentication token",
    },
    429: {
      description: "Too many realtime connections",
    },
    500: {
      description: "Internal server error",
    },
  },
});
