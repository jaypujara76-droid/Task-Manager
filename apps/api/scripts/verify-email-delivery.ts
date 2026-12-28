import dotenv from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const currentDir = dirname(fileURLToPath(import.meta.url));

dotenv.config({
  path: resolve(currentDir, "../../../.env"),
});

if (process.env.NODE_ENV === "production" || process.env.SMTP_HOST !== "smtp.ethereal.email") {
  throw new Error("This script is restricted to Ethereal email testing");
}

const { emailTransporter } = await import("../src/config/email.js");

const { sendEmail } = await import("../src/services/email.service.js");

try {
  if (!emailTransporter) {
    throw new Error("Email transporter is not configured");
  }

  await emailTransporter.verify();

  console.log("PASS: SMTP connection verified");

  const result = await sendEmail({
    to: "test@example.com",

    subject: "Task Manager - Email Verification",

    text: "Your Task Manager email service is working!",

    html: `
      <h1>Task Manager</h1>
      <p>Your transactional email service is working!</p>
      <p>This email was sent using Nodemailer.</p>
    `,
  });

  console.log("PASS: Email accepted by SMTP server");

  console.log("Message ID:", result.messageId);
  console.log("Email preview:", result.previewUrl);
} catch (error) {
  const smtpError = error as Error & {
    code?: string;
    responseCode?: number;
    command?: string;
    response?: string;
  };

  console.error("Email verification failed:", {
    name: smtpError.name,
    message: smtpError.message,
    code: smtpError.code,
    responseCode: smtpError.responseCode,
    command: smtpError.command,
    response: smtpError.response,
  });

  process.exitCode = 1;
} finally {
  emailTransporter?.close();
}
