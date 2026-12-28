import { fireEvent, render, screen, within } from "@testing-library/react";

import { describe, expect, it, vi } from "vitest";

import { generatePerformanceTasks } from "./performance-data";
import { StandardTaskList } from "./standard-task-list";

describe("StandardTaskList", () => {
  it.each([false, true])("renders all tasks with memoized=%s", (memoized) => {
    render(
      <StandardTaskList
        tasks={generatePerformanceTasks(20)}
        onToggle={vi.fn()}
        memoized={memoized}
      />,
    );

    const list = screen.getByRole("list", {
      name: "Performance tasks",
    });

    expect(within(list).getAllByRole("listitem")).toHaveLength(20);
  });

  it("displays the mounted row count", () => {
    render(
      <StandardTaskList tasks={generatePerformanceTasks(10)} onToggle={vi.fn()} memoized={true} />,
    );

    expect(screen.getByText("Rendering 10 of 10 rows")).toBeInTheDocument();
  });

  it("displays an empty state", () => {
    render(<StandardTaskList tasks={[]} onToggle={vi.fn()} memoized={false} />);

    expect(screen.getByText("No matching tasks found.")).toBeInTheDocument();
  });

  it("forwards task toggle events", () => {
    const onToggle = vi.fn();

    render(
      <StandardTaskList tasks={generatePerformanceTasks(3)} onToggle={onToggle} memoized={true} />,
    );

    fireEvent.click(
      screen.getByRole("checkbox", {
        name: "Mark Task 2 as completed",
      }),
    );

    expect(onToggle).toHaveBeenCalledExactlyOnceWith(2);
  });

  it("uses valid list markup", () => {
    const { container } = render(
      <StandardTaskList tasks={generatePerformanceTasks(5)} onToggle={vi.fn()} memoized={true} />,
    );

    expect(container.querySelector("li li")).toBeNull();
  });
});
