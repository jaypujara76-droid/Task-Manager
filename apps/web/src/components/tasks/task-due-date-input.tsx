"use client";

import { useState, useSyncExternalStore } from "react";

import { toLocalDateTimeInput, toUtcDateTime } from "@/lib/task-date";

type TaskDueDateInputProps = {
  id: string;
  initialValue?: string | null;
  error?: string | undefined;
};

const subscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export default function TaskDueDateInput(props: TaskDueDateInputProps) {
  return <DueDateField key={props.initialValue ?? "no-deadline"} {...props} />;
}

function DueDateField({ id, initialValue, error }: TaskDueDateInputProps) {
  const isHydrated = useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);

  const [editedValue, setEditedValue] = useState<string | undefined>(undefined);

  const changed = editedValue !== undefined;

  const value = editedValue ?? (isHydrated ? toLocalDateTimeInput(initialValue) : "");

  let submittedValue: string | undefined;

  if (changed) {
    try {
      submittedValue = toUtcDateTime(value) ?? "";
    } catch {
      submittedValue = "invalid";
    }
  }

  return (
    <div>
      <label htmlFor={id}>Due date and time (optional)</label>

      <input
        id={id}
        type="datetime-local"
        value={value}
        onChange={(event) => {
          setEditedValue(event.target.value);
        }}
        className="w-full rounded-lg border px-4 py-3"
      />

      {changed && <input type="hidden" name="dueAt" value={submittedValue} />}

      <p className="mt-1 text-sm text-gray-500">Enter the deadline in your local timezone.</p>

      {value && (
        <button
          type="button"
          onClick={() => {
            setEditedValue("");
          }}
          className="mt-2 text-sm text-red-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
        >
          Remove due date
        </button>
      )}

      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  );
}
