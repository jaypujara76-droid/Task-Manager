"use client";

import { Profiler, useState, useCallback, useMemo, type ProfilerOnRenderCallback } from "react";

import { generatePerformanceTasks, type PerformanceTask } from "./performance-data";

import { StandardTaskList } from "./standard-task-list";
import { VirtualizedTaskList } from "./virtualized-task-list";

type BenchmarkMode = "baseline" | "memoized" | "virtualized";

const modeDescriptions: Record<BenchmarkMode, string> = {
  baseline: "No memoization or list virtualization.",
  memoized: "React.memo, useMemo and useCallback enabled.",
  virtualized: "Memoization and list virtualization enabled.",
};

const handleRender: ProfilerOnRenderCallback = (
  id,
  phase,
  actualDuration,
  baseDuration,
  startTime,
  commitTime,
) => {
  console.table({
    component: id,
    phase,
    actualDuration: `${actualDuration.toFixed(2)} ms`,
    baseDuration: `${baseDuration.toFixed(2)} ms`,
    startTime: startTime.toFixed(2),
    commitTime: commitTime.toFixed(2),
  });
};

function filterTasks(tasks: PerformanceTask[], search: string) {
  const normalizedSearch = search.toLowerCase();

  return tasks.filter((task) => task.title.toLowerCase().includes(normalizedSearch));
}

function toggleTaskState(tasks: PerformanceTask[], id: number) {
  return tasks.map((task) => (task.id === id ? { ...task, completed: !task.completed } : task));
}

type BenchmarkViewProps = {
  mode: BenchmarkMode;
  tasks: PerformanceTask[];
  filteredTasks: PerformanceTask[];
  search: string;
  counter: number;
  onSearchChange: (value: string) => void;
  onIncrement: () => void;
  onToggle: (id: number) => void;
};

function BenchmarkView({
  mode,
  tasks,
  filteredTasks,
  search,
  counter,
  onSearchChange,
  onIncrement,
  onToggle,
}: BenchmarkViewProps) {
  return (
    <div className="space-y-6">
      <section aria-label="Performance statistics" className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-600">Total tasks</p>
          <p className="mt-2 text-3xl font-bold">{tasks.length}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-600">Matching tasks</p>
          <p className="mt-2 text-3xl font-bold">{filteredTasks.length}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-600">Counter</p>
          <p className="mt-2 text-3xl font-bold">{counter}</p>
        </div>
      </section>

      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label htmlFor="performance-search" className="mb-2 block text-sm font-medium">
              Search tasks
            </label>

            <input
              id="performance-search"
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search 5,000 tasks..."
              className="w-full rounded-lg border border-slate-300 px-4 py-3 focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <button
            type="button"
            onClick={onIncrement}
            className="rounded-lg bg-indigo-600 px-5 py-3 font-medium text-white hover:bg-indigo-700"
          >
            Increment counter
          </button>
        </div>

        <p className="text-sm text-slate-600">{modeDescriptions[mode]}</p>

        {mode === "virtualized" ? (
          <VirtualizedTaskList key={search} tasks={filteredTasks} onToggle={onToggle} />
        ) : (
          <StandardTaskList
            key={search}
            tasks={filteredTasks}
            onToggle={onToggle}
            memoized={mode === "memoized"}
          />
        )}
      </section>
    </div>
  );
}

function BaselineBenchmark() {
  const [tasks, setTasks] = useState(() => generatePerformanceTasks(5000));

  const [search, setSearch] = useState("");
  const [counter, setCounter] = useState(0);

  const filteredTasks = filterTasks(tasks, search);

  function toggleTask(id: number) {
    setTasks((previousTasks) => toggleTaskState(previousTasks, id));
  }

  return (
    <BenchmarkView
      mode="baseline"
      tasks={tasks}
      filteredTasks={filteredTasks}
      search={search}
      counter={counter}
      onSearchChange={setSearch}
      onIncrement={() => setCounter((value) => value + 1)}
      onToggle={toggleTask}
    />
  );
}

function OptimizedBenchmark({ mode }: { mode: "memoized" | "virtualized" }) {
  const [tasks, setTasks] = useState(() => generatePerformanceTasks(5000));

  const [search, setSearch] = useState("");
  const [counter, setCounter] = useState(0);

  const filteredTasks = useMemo(() => filterTasks(tasks, search), [tasks, search]);

  const toggleTask = useCallback((id: number) => {
    setTasks((previousTasks) => toggleTaskState(previousTasks, id));
  }, []);

  return (
    <BenchmarkView
      mode={mode}
      tasks={tasks}
      filteredTasks={filteredTasks}
      search={search}
      counter={counter}
      onSearchChange={setSearch}
      onIncrement={() => setCounter((value) => value + 1)}
      onToggle={toggleTask}
    />
  );
}

export function PerformanceLab() {
  const [mode, setMode] = useState<BenchmarkMode>("virtualized");

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <label htmlFor="benchmark-mode" className="mb-2 block font-medium text-slate-900">
          Benchmark mode
        </label>

        <select
          id="benchmark-mode"
          value={mode}
          onChange={(event) => setMode(event.target.value as BenchmarkMode)}
          className="w-full rounded-lg border border-slate-300 px-4 py-3 sm:max-w-sm"
        >
          <option value="baseline">Baseline — No optimization</option>

          <option value="memoized">Memoized — React optimization</option>

          <option value="virtualized">Virtualized — Full optimization</option>
        </select>

        <p className="mt-2 text-sm text-slate-600">Changing the mode resets the benchmark data.</p>
      </section>

      <Profiler key={mode} id={`PerformanceLab:${mode}`} onRender={handleRender}>
        {mode === "baseline" ? <BaselineBenchmark /> : <OptimizedBenchmark mode={mode} />}
      </Profiler>
    </div>
  );
}
