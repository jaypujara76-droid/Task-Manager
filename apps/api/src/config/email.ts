import nodemailer from "nodemailer";

import { env } from "./env.js";

export function isEmailConfigured(): boolean {
  return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASSWORD && env.EMAIL_FROM);
}

export const emailTransporter =
  env.NODE_ENV !== "test" && isEmailConfigured()
    ? nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_SECURE,

        requireTLS: !env.SMTP_SECURE,

        auth: {
          user: env.SMTP_USER,
          pass: env.SMTP_PASSWORD,
        },

        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 30000,
      })
    : null;
