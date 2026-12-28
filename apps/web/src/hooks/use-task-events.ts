"use client";

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

type ConnectionStatus = "connecting" | "connected" | "reconnecting" | "disconnected";

const TASK_EVENTS = ["task.created", "task.updated", "task.deleted"] as const;

export function useTaskEvents() {
  const queryClient = useQueryClient();

  const [status, setStatus] = useState<ConnectionStatus>("connecting");

  useEffect(() => {
    const eventSource = new EventSource("/api/v1/events/tasks");

    function refreshTasks() {
      void queryClient.invalidateQueries({
        queryKey: ["tasks"],
      });
    }

    function handleConnected() {
      setStatus("connected");

      // Refresh on initial connection and reconnection
      // to recover changes missed while disconnected.
      refreshTasks();
    }

    function handleTaskEvent() {
      refreshTasks();
    }

    function handleError() {
      setStatus(eventSource.readyState === EventSource.CLOSED ? "disconnected" : "reconnecting");
    }

    eventSource.addEventListener("connected", handleConnected);

    for (const eventName of TASK_EVENTS) {
      eventSource.addEventListener(eventName, handleTaskEvent);
    }

    eventSource.addEventListener("error", handleError);

    return () => {
      eventSource.removeEventListener("connected", handleConnected);

      for (const eventName of TASK_EVENTS) {
        eventSource.removeEventListener(eventName, handleTaskEvent);
      }

      eventSource.removeEventListener("error", handleError);

      eventSource.close();
    };
  }, [queryClient]);

  return status;
}
