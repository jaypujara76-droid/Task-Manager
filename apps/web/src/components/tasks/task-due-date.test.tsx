import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { act, cleanup, render, screen } from "@testing-library/react";

import TaskDueDate from "./task-due-date";

describe("TaskDueDate", () => {
  const now = Date.parse("2026-12-29T12:00:00.000Z");

  function deadlineAfter(minutes: number) {
    return new Date(now + minutes * 60 * 1000).toISOString();
  }

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("renders nothing when no deadline exists", () => {
    const { container } = render(<TaskDueDate dueAt={null} completed={false} />);

    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing for an invalid deadline", () => {
    const { container } = render(<TaskDueDate dueAt="invalid" completed={false} />);

    expect(container).toBeEmptyDOMElement();
  });

  it("displays the deadline using a time element", () => {
    const dueAt = deadlineAfter(60);

    render(<TaskDueDate dueAt={dueAt} completed={false} />);

    expect(screen.getByText(/^Due:/)).toHaveAttribute("datetime", dueAt);
  });

  it("displays Upcoming", () => {
    render(<TaskDueDate dueAt={deadlineAfter(60)} completed={false} />);

    expect(screen.getByText("Upcoming")).toBeInTheDocument();
  });

  it("displays Due soon", () => {
    render(<TaskDueDate dueAt={deadlineAfter(15)} completed={false} />);

    expect(screen.getByText("Due soon")).toBeInTheDocument();
  });

  it("displays Overdue", () => {
    render(<TaskDueDate dueAt={deadlineAfter(-15)} completed={false} />);

    expect(screen.getByText("Overdue")).toBeInTheDocument();
  });

  it("displays Completed for a completed task", () => {
    render(<TaskDueDate dueAt={deadlineAfter(-15)} completed={true} />);

    expect(screen.getByText("Completed")).toBeInTheDocument();
  });

  it("automatically changes from Upcoming to Due soon", () => {
    render(<TaskDueDate dueAt={deadlineAfter(30.5)} completed={false} />);

    expect(screen.getByText("Upcoming")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(30000);
    });

    expect(screen.getByText("Due soon")).toBeInTheDocument();
  });

  it("automatically changes from Due soon to Overdue", () => {
    render(<TaskDueDate dueAt={deadlineAfter(0.5)} completed={false} />);

    expect(screen.getByText("Due soon")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(30000);
    });

    expect(screen.getByText("Overdue")).toBeInTheDocument();
  });

  it("clears its timer when unmounted", () => {
    const { unmount } = render(<TaskDueDate dueAt={deadlineAfter(60)} completed={false} />);

    expect(vi.getTimerCount()).toBe(1);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });
});
