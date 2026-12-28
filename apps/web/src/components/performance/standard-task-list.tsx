import type { PerformanceTask } from "./performance-data";
import { TaskRow, UnmemoizedTaskRow } from "./task-row";

type StandardTaskListProps = {
  tasks: PerformanceTask[];
  onToggle: (id: number) => void;
  memoized: boolean;
};

export function StandardTaskList({ tasks, onToggle, memoized }: StandardTaskListProps) {
  const Row = memoized ? TaskRow : UnmemoizedTaskRow;

  return (
    <div className="space-y-3">
      <p className="text-sm font-medium text-indigo-600">
        Rendering {tasks.length} of {tasks.length} rows
      </p>

      <div
        role="region"
        aria-label="Scrollable performance tasks"
        tabIndex={0}
        className="h-[600px] overflow-y-auto rounded-lg border border-slate-200 focus-visible:outline-2 focus-visible:outline-indigo-600"
      >
        {tasks.length === 0 ? (
          <p className="p-6 text-center text-slate-500">No matching tasks found.</p>
        ) : (
          <ul aria-label="Performance tasks">
            {tasks.map((task) => (
              <li key={task.id}>
                <Row task={task} onToggle={onToggle} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
