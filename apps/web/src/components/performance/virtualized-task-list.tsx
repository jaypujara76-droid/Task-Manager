"use client";

import { useCallback, useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";

import type { PerformanceTask } from "./performance-data";
import { TaskRow } from "./task-row";

type VirtualizedTaskListProps = {
  tasks: PerformanceTask[];
  onToggle: (id: number) => void;
};

const ROW_HEIGHT = 72;
const OVERSCAN = 5;

export function VirtualizedTaskList({ tasks, onToggle }: VirtualizedTaskListProps) {
  const parentRef = useRef<HTMLDivElement>(null);

  const getItemKey = useCallback((index: number) => tasks[index]!.id, [tasks]);

  const virtualizer = useVirtualizer({
    count: tasks.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ROW_HEIGHT,
    getItemKey,
    overscan: OVERSCAN,
  });

  const virtualItems = virtualizer.getVirtualItems();

  return (
    <div className="space-y-3">
      <p data-testid="virtualized-row-count" className="text-sm font-medium text-indigo-600">
        Rendering {virtualItems.length} of {tasks.length} rows
      </p>

      <div
        ref={parentRef}
        role="region"
        aria-label="Scrollable performance tasks"
        tabIndex={0}
        className="h-[600px] overflow-y-auto rounded-lg border border-slate-200 focus-visible:outline-2 focus-visible:outline-indigo-600"
      >
        {tasks.length === 0 ? (
          <p className="p-6 text-center text-slate-500">No matching tasks found.</p>
        ) : (
          <ul
            aria-label="Performance tasks"
            className="relative w-full"
            style={{
              height: virtualizer.getTotalSize(),
            }}
          >
            {virtualItems.map((virtualRow) => {
              const task = tasks[virtualRow.index];

              if (!task) return null;

              return (
                <li
                  key={virtualRow.key}
                  aria-posinset={virtualRow.index + 1}
                  aria-setsize={tasks.length}
                  className="absolute left-0 top-0 w-full"
                  style={{
                    height: virtualRow.size,
                    transform: `translateY(${virtualRow.start}px)`,
                  }}
                >
                  <TaskRow task={task} onToggle={onToggle} />
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
