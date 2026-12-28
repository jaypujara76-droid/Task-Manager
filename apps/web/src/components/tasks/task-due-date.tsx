"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import { formatTaskDueDate, getTaskDueStatus } from "@/lib/task-date";

type TaskDueDateProps = {
  dueAt?: string | null;
  completed: boolean;
};

const subscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

const statusStyles = {
  completed: "bg-green-50 text-green-700",
  overdue: "bg-red-50 text-red-700",
  "due-soon": "bg-amber-50 text-amber-700",
  upcoming: "bg-blue-50 text-blue-700",
};

const statusLabels = {
  completed: "Completed",
  overdue: "Overdue",
  "due-soon": "Due soon",
  upcoming: "Upcoming",
};

export default function TaskDueDate(props: TaskDueDateProps) {
  const isHydrated = useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);

  if (!isHydrated || !props.dueAt) {
    return null;
  }

  return <TaskDueDateDisplay dueAt={props.dueAt} completed={props.completed} />;
}

function TaskDueDateDisplay({ dueAt, completed }: { dueAt: string; completed: boolean }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 30000);

    return () => window.clearInterval(timer);
  }, []);

  const status = getTaskDueStatus(dueAt, completed, now);

  if (status === "no-deadline") {
    return null;
  }

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <time dateTime={dueAt} className="text-sm text-slate-600">
        Due: {formatTaskDueDate(dueAt)}
      </time>

      <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusStyles[status]}`}>
        {statusLabels[status]}
      </span>
    </div>
  );
}
