import type { ReactNode } from "react";

import { act, cleanup, renderHook } from "@testing-library/react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useTaskEvents } from "./use-task-events";

class MockEventSource extends EventTarget {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSED = 2;

  static instances: MockEventSource[] = [];

  readyState = MockEventSource.CONNECTING;

  readonly url: string;

  constructor(url: string) {
    super();

    this.url = url;

    MockEventSource.instances.push(this);
  }

  close = vi.fn(() => {
    this.readyState = MockEventSource.CLOSED;
  });

  emit(eventName: string) {
    this.dispatchEvent(new Event(eventName));
  }
}

let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

function getConnection(): MockEventSource {
  const connection = MockEventSource.instances[0];

  if (!connection) {
    throw new Error("No EventSource connection was created");
  }

  return connection;
}
beforeEach(() => {
  MockEventSource.instances = [];

  vi.stubGlobal("EventSource", MockEventSource);

  queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });
});

afterEach(() => {
  cleanup();

  queryClient.clear();

  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("useTaskEvents", () => {
  it("starts with connecting status", () => {
    const { result } = renderHook(() => useTaskEvents(), { wrapper });

    expect(result.current).toBe("connecting");
  });

  it("connects to the same-origin SSE endpoint", () => {
    renderHook(() => useTaskEvents(), { wrapper });

    expect(getConnection().url).toBe("/api/v1/events/tasks");
  });

  it("updates status when connected", () => {
    const { result } = renderHook(() => useTaskEvents(), { wrapper });

    act(() => {
      getConnection().readyState = MockEventSource.OPEN;
      getConnection().emit("connected");
    });

    expect(result.current).toBe("connected");
  });

  it("refreshes tasks on initial connection", () => {
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    renderHook(() => useTaskEvents(), { wrapper });

    act(() => {
      getConnection().emit("connected");
    });

    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["tasks"],
    });
  });

  it.each(["task.created", "task.updated", "task.deleted"])(
    "refreshes tasks after %s",
    (eventName) => {
      const invalidate = vi.spyOn(queryClient, "invalidateQueries");

      renderHook(() => useTaskEvents(), { wrapper });

      act(() => {
        getConnection().emit(eventName);
      });

      expect(invalidate).toHaveBeenCalledWith({
        queryKey: ["tasks"],
      });
    },
  );

  it("shows reconnecting after a temporary error", () => {
    const { result } = renderHook(() => useTaskEvents(), { wrapper });

    act(() => {
      getConnection().readyState = MockEventSource.CONNECTING;

      getConnection().emit("error");
    });

    expect(result.current).toBe("reconnecting");
  });

  it("shows disconnected when the connection closes", () => {
    const { result } = renderHook(() => useTaskEvents(), { wrapper });

    act(() => {
      getConnection().readyState = MockEventSource.CLOSED;

      getConnection().emit("error");
    });

    expect(result.current).toBe("disconnected");
  });

  it("refreshes tasks after reconnection", () => {
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useTaskEvents(), { wrapper });

    act(() => {
      getConnection().emit("connected");
    });

    invalidate.mockClear();

    act(() => {
      getConnection().readyState = MockEventSource.CONNECTING;

      getConnection().emit("error");
    });

    expect(result.current).toBe("reconnecting");

    act(() => {
      getConnection().readyState = MockEventSource.OPEN;
      getConnection().emit("connected");
    });

    expect(result.current).toBe("connected");

    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["tasks"],
    });
  });

  it("closes the connection when unmounted", () => {
    const { unmount } = renderHook(() => useTaskEvents(), { wrapper });

    const connection = getConnection();

    unmount();

    expect(connection.close).toHaveBeenCalledOnce();
  });

  it("removes event listeners when unmounted", () => {
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    const { unmount } = renderHook(() => useTaskEvents(), { wrapper });

    const connection = getConnection();

    unmount();

    invalidate.mockClear();

    act(() => {
      connection.emit("task.created");
      connection.emit("task.updated");
      connection.emit("task.deleted");
      connection.emit("connected");
    });

    expect(invalidate).not.toHaveBeenCalled();
  });

  it("does not create another connection on rerender", () => {
    const { rerender } = renderHook(() => useTaskEvents(), { wrapper });

    rerender();
    rerender();

    expect(MockEventSource.instances).toHaveLength(1);
  });
});
