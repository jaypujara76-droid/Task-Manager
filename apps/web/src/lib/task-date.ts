export function toLocalDateTimeInput(value?: string | null): string {
  if (!value) {
    return "";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const pad = (number: number) => String(number).padStart(2, "0");

  return (
    `${date.getFullYear()}-` +
    `${pad(date.getMonth() + 1)}-` +
    `${pad(date.getDate())}T` +
    `${pad(date.getHours())}:` +
    `${pad(date.getMinutes())}`
  );
}

export function toUtcDateTime(value: string): string | null {
  if (!value) {
    return null;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new Error("Invalid due date");
  }

  return date.toISOString();
}

export function formatTaskDueDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}
export type TaskDueStatus = "no-deadline" | "completed" | "overdue" | "due-soon" | "upcoming";

export function getTaskDueStatus(
  dueAt: string | null | undefined,
  completed: boolean,
  now: number = Date.now(),
): TaskDueStatus {
  if (!dueAt) {
    return "no-deadline";
  }

  const deadline = new Date(dueAt).getTime();

  if (Number.isNaN(deadline)) {
    return "no-deadline";
  }

  if (completed) {
    return "completed";
  }

  const remainingMs = deadline - now;

  if (remainingMs <= 0) {
    return "overdue";
  }

  if (remainingMs <= 30 * 60 * 1000) {
    return "due-soon";
  }

  return "upcoming";
}
