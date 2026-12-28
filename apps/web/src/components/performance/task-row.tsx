import { memo } from "react";
import type { PerformanceTask } from "./performance-data";

type TaskRowProps = {
  task: PerformanceTask;
  onToggle: (id: number) => void;
};

export function UnmemoizedTaskRow({ task, onToggle }: TaskRowProps) {
  return (
    <div className="flex h-[72px] items-center gap-4 border-b border-slate-200 bg-white px-4 py-3">
      <input
        type="checkbox"
        checked={task.completed}
        onChange={() => onToggle(task.id)}
        aria-label={`Mark ${task.title} as ${task.completed ? "pending" : "completed"}`}
        className="h-4 w-4 accent-indigo-600"
      />

      <div className="min-w-0 flex-1">
        <p
          className={`truncate font-medium ${
            task.completed ? "text-slate-500 line-through" : "text-slate-900"
          }`}
        >
          {task.title}
        </p>

        <p className="truncate text-sm text-slate-600">{task.description}</p>
      </div>

      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium capitalize text-slate-700">
        {task.priority}
      </span>
    </div>
  );
}

export const TaskRow = memo(UnmemoizedTaskRow);
