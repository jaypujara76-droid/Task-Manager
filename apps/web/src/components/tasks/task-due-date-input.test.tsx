import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import TaskDueDateInput from "./task-due-date-input";
import { toLocalDateTimeInput, toUtcDateTime } from "@/lib/task-date";

function renderDateInput(initialValue: string | null = null) {
  const result = render(
    <form data-testid="task-form">
      <TaskDueDateInput id="test-due-date" initialValue={initialValue} />
    </form>,
  );

  return {
    ...result,
    input: screen.getByLabelText(/due date and time/i),
    form: screen.getByTestId("task-form") as HTMLFormElement,
  };
}

describe("TaskDueDateInput", () => {
  const initialValue = "2026-12-29T12:00:45.123Z";

  it("renders an optional datetime input", () => {
    const { input } = renderDateInput();

    expect(input).toHaveAttribute("type", "datetime-local");
    expect(input).not.toBeRequired();
    expect(input).toHaveValue("");
  });

  it("populates an existing deadline", () => {
    const { input } = renderDateInput(initialValue);

    expect(input).toHaveValue(toLocalDateTimeInput(initialValue));
  });

  it("omits an unchanged deadline from FormData", () => {
    const { form } = renderDateInput(initialValue);

    expect(new FormData(form).has("dueAt")).toBe(false);
  });

  it("omits the deadline when no date is selected", () => {
    const { form } = renderDateInput();

    expect(new FormData(form).has("dueAt")).toBe(false);
  });

  it("submits a selected deadline in UTC", () => {
    const { input, form } = renderDateInput();
    const value = "2026-12-29T17:30";

    fireEvent.change(input, { target: { value } });

    expect(new FormData(form).get("dueAt")).toBe(toUtcDateTime(value));
  });

  it("submits an updated deadline", () => {
    const { input, form } = renderDateInput(initialValue);
    const value = "2026-12-30T10:00";

    fireEvent.change(input, { target: { value } });

    expect(new FormData(form).get("dueAt")).toBe(toUtcDateTime(value));
  });

  it("removes an existing deadline", async () => {
    const user = userEvent.setup();
    const { input, form } = renderDateInput(initialValue);

    await user.click(screen.getByRole("button", { name: /remove due date/i }));

    expect(input).toHaveValue("");
    expect(new FormData(form).has("dueAt")).toBe(true);
    expect(new FormData(form).get("dueAt")).toBe("");
  });

  it("displays a validation error", () => {
    render(<TaskDueDateInput id="test-due-date" error="Invalid due date" />);

    expect(screen.getByText("Invalid due date")).toBeInTheDocument();
  });
});
