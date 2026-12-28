import nodemailer from "nodemailer";

import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { emailTransporter } from "../config/email.js";

export interface SendEmailInput {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export async function sendEmail(input: SendEmailInput) {
  if (!emailTransporter || !env.EMAIL_FROM) {
    throw new Error("Email service is not configured");
  }

  const result = await emailTransporter.sendMail({
    from: env.EMAIL_FROM,
    to: input.to,
    subject: input.subject,
    text: input.text,
    html: input.html,
  });

  if (result.accepted.length === 0) {
    throw new Error("SMTP server did not accept the email");
  }

  logger.info(
    {
      messageId: result.messageId,
      acceptedCount: result.accepted.length,
      rejectedCount: result.rejected.length,
    },
    "Email accepted by SMTP server",
  );

  return {
    messageId: result.messageId,

    previewUrl:
      env.NODE_ENV === "development" && env.SMTP_HOST === "smtp.ethereal.email"
        ? nodemailer.getTestMessageUrl(result) || null
        : null,
  };
}
