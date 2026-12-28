import pino from "pino";
import { env } from "./env.js";

const isDevelopment = env.NODE_ENV === "development";
const isTest = env.NODE_ENV === "test";

const defaultLogLevel = isTest ? "silent" : isDevelopment ? "debug" : "info";

export const loggerOptions: pino.LoggerOptions = {
  level: env.LOG_LEVEL ?? defaultLogLevel,

  timestamp: pino.stdTimeFunctions.isoTime,

  base: {
    service: "task-manager-api",
    environment: env.NODE_ENV,
  },

  // Protect sensitive information in application logs.
  redact: {
    paths: [
      "password",
      "passwordHash",
      "token",
      "accessToken",
      "refreshToken",
      "authorization",
      "cookie",
      "JWT_SECRET",
      "DATABASE_URL",
      "POSTGRES_PASSWORD",

      "req.headers.authorization",
      "req.headers.cookie",
      'res.headers["set-cookie"]',

      "req.body.password",
      "req.body.confirmPassword",
      "req.body.token",

      "*.password",
      "*.passwordHash",
      "*.token",
      "*.accessToken",
      "*.refreshToken",
      "REDIS_URL",
      "*.REDIS_URL",
      // Object storage credentials
      "S3_ACCESS_KEY_ID",
      "S3_SECRET_ACCESS_KEY",
      "*.S3_ACCESS_KEY_ID",
      "*.S3_SECRET_ACCESS_KEY",

      "AWS_ACCESS_KEY_ID",
      "AWS_SECRET_ACCESS_KEY",
      "*.AWS_ACCESS_KEY_ID",
      "*.AWS_SECRET_ACCESS_KEY",

      "accessKeyId",
      "secretAccessKey",
      "*.accessKeyId",
      "*.secretAccessKey",

      // Presigned URLs contain temporary authorization.
      "uploadUrl",
      "downloadUrl",
      "*.uploadUrl",
      "*.downloadUrl",

      "SMTP_USER",
      "SMTP_PASSWORD",
      "*.SMTP_USER",
      "*.SMTP_PASSWORD",
      "previewUrl",
      "*.previewUrl",
    ],

    censor: "[REDACTED]",
  },

  ...(isDevelopment && {
    transport: {
      target: "pino-pretty",
      options: {
        colorize: true,
        translateTime: "SYS:yyyy-mm-dd HH:MM:ss.l",
        ignore: "pid,hostname",
      },
    },
  }),
};

export const logger = pino(loggerOptions);
