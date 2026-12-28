import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { PerformanceTask } from "./performance-data";
import { TaskRow, UnmemoizedTaskRow } from "./task-row";

const task: PerformanceTask = {
  id: 1,
  title: "Learn React",
  description: "Understand rendering performance",
  completed: false,
  priority: "high",
};

describe("TaskRow", () => {
  it("renders task details", () => {
    render(<TaskRow task={task} onToggle={vi.fn()} />);

    expect(screen.getByText("Learn React")).toBeInTheDocument();

    expect(screen.getByText("Understand rendering performance")).toBeInTheDocument();

    expect(screen.getByText("high")).toBeInTheDocument();
  });

  it("renders a pending task as unchecked", () => {
    render(<TaskRow task={task} onToggle={vi.fn()} />);

    expect(
      screen.getByRole("checkbox", {
        name: "Mark Learn React as completed",
      }),
    ).not.toBeChecked();
  });

  it("renders a completed task as checked", () => {
    render(<TaskRow task={{ ...task, completed: true }} onToggle={vi.fn()} />);

    expect(
      screen.getByRole("checkbox", {
        name: "Mark Learn React as pending",
      }),
    ).toBeChecked();
  });

  it("calls onToggle with the correct task ID", () => {
    const onToggle = vi.fn();

    render(<TaskRow task={task} onToggle={onToggle} />);

    fireEvent.click(screen.getByRole("checkbox"));

    expect(onToggle).toHaveBeenCalledExactlyOnceWith(1);
  });

  it("updates when task props change", () => {
    const onToggle = vi.fn();

    const { rerender } = render(<TaskRow task={task} onToggle={onToggle} />);

    rerender(<TaskRow task={{ ...task, completed: true }} onToggle={onToggle} />);

    expect(screen.getByRole("checkbox")).toBeChecked();
  });

  it("supports the unmemoized baseline component", () => {
    render(<UnmemoizedTaskRow task={task} onToggle={vi.fn()} />);

    expect(screen.getByText("Learn React")).toBeInTheDocument();
    expect(screen.getByRole("checkbox")).not.toBeChecked();
  });
});
