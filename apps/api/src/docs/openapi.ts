import { OpenApiGeneratorV3 } from "@asteasolutions/zod-to-openapi";

import { registry } from "./registry.js";

const generator = new OpenApiGeneratorV3(registry.definitions);

export const openApiDocument = generator.generateDocument({
  openapi: "3.0.0",

  info: {
    title: "Task Manager API",
    version: "1.0.0",
    description: "API documentation for the Task Manager application.",
  },

  servers: [
    {
      url: "/api/v1",
      description: "Task Manager API v1",
    },
  ],
});
