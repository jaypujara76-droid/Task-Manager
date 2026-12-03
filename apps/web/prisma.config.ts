import dotenv from "dotenv";
import { defineConfig, env } from "prisma/config";

dotenv.config({ path: "../../.env" });

export default defineConfig({
  schema: "../api/prisma/schema.prisma",

  datasource: {
    url: env("DATABASE_URL"),
  },
});
