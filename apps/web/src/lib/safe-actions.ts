import "server-only";

import { z } from "zod";
import { getSession } from "@/lib/auth";

import type { ActionState } from "@/app/dashboard/task-action-state";

type Session = NonNullable<Awaited<ReturnType<typeof getSession>>>;

type SafeActionHandler<T> = (data: T, session: Session) => Promise<void>;

export class ActionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ActionError";
  }
}

export function safeAction<S extends z.ZodType>(
  schema: S,
  getInput: (formData: FormData) => unknown,
  handler: SafeActionHandler<z.infer<S>>,
) {
  return async (_prevState: ActionState, formData: FormData): Promise<ActionState> => {
    try {
      // 1. Authenticate the user
      const session = await getSession();

      if (!session) {
        return {
          ok: false,
          errors: {
            form: ["Your session has expired. Please log in again."],
          },
        };
      }

      // 2. Extract form data
      const rawData = getInput(formData);

      // 3. Validate input
      const result = schema.safeParse(rawData);

      if (!result.success) {
        const errors: Record<string, string[]> = {};

        for (const issue of result.error.issues) {
          const field = issue.path[0];

          const key =
            typeof field === "string" || typeof field === "number" ? String(field) : "form";

          errors[key] ??= [];
          errors[key].push(issue.message);
        }

        return {
          ok: false,
          errors,
        };
      }

      // 4. Execute business logic
      await handler(result.data, session);

      return {
        ok: true,
        errors: {},
      };
    } catch (error) {
      // 5. Handle expected application errors
      if (error instanceof ActionError) {
        return {
          ok: false,
          errors: {
            form: [error.message],
          },
        };
      }

      // 6. Handle unexpected errors
      console.error("Server Action failed:", error);

      return {
        ok: false,
        errors: {
          form: ["Something went wrong. Please try again."],
        },
      };
    }
  };
}
