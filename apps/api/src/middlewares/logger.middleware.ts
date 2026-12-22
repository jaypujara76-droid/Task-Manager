import { randomUUID } from "node:crypto";
import { pinoHttp } from "pino-http";

import { logger as appLogger } from "../config/logger.js";

export const logger = pinoHttp({
  logger: appLogger,

  genReqId: (_req, res) => {
    const requestId = randomUUID();

    res.setHeader("X-Request-ID", requestId);

    return requestId;
  },

  customLogLevel: (_req, res, err) => {
    if (err || res.statusCode >= 500) {
      return "error";
    }

    if (res.statusCode >= 400) {
      return "warn";
    }

    return "info";
  },

  customSuccessMessage: () => "Request completed",

  customErrorMessage: () => "Request failed",

  serializers: {
    req: (req) => ({
      id: req.id,
      method: req.method,
      url: req.url?.split("?")[0],
    }),

    res: (res) => ({
      statusCode: res.statusCode,
    }),

    err: (err) => ({
      type: err.type ?? "Error",
    }),
  },
});
