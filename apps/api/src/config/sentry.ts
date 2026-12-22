import * as Sentry from "@sentry/node";

import { env } from "./env.js";

Sentry.init({
  dsn: env.SENTRY_DSN ?? "",

  enabled: env.NODE_ENV !== "test" && Boolean(env.SENTRY_DSN),

  environment: env.NODE_ENV,
  integrations: [
    Sentry.expressIntegration({
      shouldHandleError: false,
    }),
  ],

  dataCollection: {
    userInfo: false,
    httpBodies: [],
    httpHeaders: false,
    cookies: false,
    urlQueryParams: false,
    stackFrameVariables: false,
    genAI: {
      inputs: false,
      outputs: false,
    },
  },

  sampleRate: 1.0,

  tracesSampleRate: 0,

  maxBreadcrumbs: 0,

  beforeSend(event) {
    // Remove potentially sensitive request information.
    delete event.request;
    delete event.user;
    delete event.extra;
    delete event.breadcrumbs;

    // Use a consistent service name instead of the machine hostname.
    event.server_name = "task-manager-api";

    // Remove unnecessary device and regional information.
    if (event.contexts) {
      delete event.contexts.device;
      delete event.contexts.culture;
    }

    // Remove potentially sensitive exception messages.
    for (const exception of event.exception?.values ?? []) {
      exception.value = "Application exception";
    }

    return event;
  },
});
export function captureApplicationError(
  error: Error,
  context: {
    requestId?: string;
    method: string;
    statusCode: number;
  },
): void {
  if (env.NODE_ENV === "test" || !env.SENTRY_DSN) {
    return;
  }

  Sentry.withScope((scope) => {
    if (context.requestId) {
      scope.setTag("request_id", context.requestId);
    }

    scope.setTag("http.method", context.method);

    scope.setTag("http.status_code", String(context.statusCode));

    Sentry.captureException(error);
  });
}
export { Sentry };
