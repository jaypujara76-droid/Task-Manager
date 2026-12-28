import { Router } from "express";
import jwt from "jsonwebtoken";

import { authenticate } from "../middlewares/authenticate.middleware.js";

import {
  addSseClient,
  removeSseClient,
  getSseClientCount,
  canAcceptSseClient,
  writeSseMessage,
} from "../services/sse.service.js";

const router = Router();

const HEARTBEAT_INTERVAL_MS = 15000;
const MAX_CONNECTION_DURATION_MS = 60000;

router.get("/tasks", authenticate, (req, res) => {
  const currentUser = req.user!;

  if (!canAcceptSseClient(currentUser.userId)) {
    res.status(429).json({
      message: "Too many realtime connections",
    });
    return;
  }

  const decoded = jwt.decode(req.cookies.token);

  if (!decoded || typeof decoded === "string" || typeof decoded.exp !== "number") {
    res.status(401).json({
      message: "Invalid session expiration",
    });
    return;
  }

  const remainingSessionMs = decoded.exp * 1000 - Date.now();

  if (remainingSessionMs <= 0) {
    res.status(401).json({
      message: "Session expired",
    });
    return;
  }

  res.status(200);

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "private, no-cache, no-store, no-transform");
  res.setHeader("X-Accel-Buffering", "no");

  const clientId = addSseClient(currentUser.userId, currentUser.role, res);

  const heartbeat = setInterval(() => {
    writeSseMessage(res, ": heartbeat\n\n");
  }, HEARTBEAT_INTERVAL_MS);

  const connectionTimeout = setTimeout(
    () => {
      res.end();
    },
    Math.min(remainingSessionMs, MAX_CONNECTION_DURATION_MS),
  );

  res.once("close", () => {
    clearInterval(heartbeat);
    clearTimeout(connectionTimeout);

    removeSseClient(clientId);

    req.log.info(
      {
        clientId,
        activeConnections: getSseClientCount(),
      },
      "SSE client disconnected",
    );
  });

  res.flushHeaders();

  writeSseMessage(res, "retry: 3000\n\n");

  writeSseMessage(
    res,
    `event: connected\ndata: ${JSON.stringify({
      connected: true,
    })}\n\n`,
  );

  req.log.info(
    {
      clientId,
      activeConnections: getSseClientCount(),
    },
    "SSE client connected",
  );
});

export default router;
