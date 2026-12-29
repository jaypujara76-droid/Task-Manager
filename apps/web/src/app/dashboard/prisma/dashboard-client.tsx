"use client";
import type { ReactNode } from "react";
import { useCallback, useState, useOptimistic, useTransition, useDeferredValue } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { logout as logoutUser } from "@/lib/auth-api";
import { getTasks, replaceTask, deleteTask } from "@/lib/task-api";
import EditTaskForm from "@/components/tasks/edit-task-form";
import TaskForm from "@/components/tasks/task-form";
import { TaskAttachments } from "@/components/tasks/task-attachments";
import { attachmentKeys } from "@/hooks/use-attachments";
import { createTabs } from "@/components/ui/tabs";
import { Text } from "@/components/ui/text";
import { useTaskEvents } from "@/hooks/use-task-events";
import TaskDueDate from "@/components/tasks/task-due-date";
import { DeleteConfirmationDialog } from "@/components/ui/delete-confirmation-dialog";
import Link from "next/link";

type Task = {
  id: number;
  title: string;
  description: string;
  completed: boolean;
  ownerId: number;
  dueAt?: string | null | undefined;
};

type User = {
  id: number;
  username: string;
  email: string;
  role: string;
};
type OptimisticTaskAction = {
  type: "toggle";
  id: number;
};
type DashboardTab = "tasks" | "create";

const DashboardTabs = createTabs<DashboardTab>();
function optimisticTaskReducer(tasks: Task[], action: OptimisticTaskAction): Task[] {
  switch (action.type) {
    case "toggle":
      return tasks.map((task) =>
        task.id === action.id ? { ...task, completed: !task.completed } : task,
      );

    default:
      return tasks;
  }
}
export default function DashboardPage({ user, analytics }: { user: User; analytics?: ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const realtimeStatus = useTaskEvents();
  const [, setError] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [cursorHistory, setCursorHistory] = useState<(string | undefined)[]>([undefined]);
  const [editingTaskId, setEditingTaskId] = useState<number | null>(null);

  const [search, setSearch] = useState("");

  const deferredSearch = useDeferredValue(search);

  const isSearchPending = search !== deferredSearch;
  const [filter, setFilter] = useState<"all" | "pending" | "completed">("all");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");

  const [taskToDelete, setTaskToDelete] = useState<number | null>(null);

  const tasksQuery = useQuery({
    queryKey: ["tasks", cursorHistory[currentPage - 1], 10],
    queryFn: () => getTasks(cursorHistory[currentPage - 1], 10),
  });

  async function handleLogout() {
    try {
      await logoutUser();

      queryClient.clear();

      router.replace("/login");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to log out");
    }
  }
  const deleteTaskMutation = useMutation({
    mutationFn: (id: number) => deleteTask(id),

    onSuccess: async (_data, deletedTaskId) => {
      // Close the delete confirmation dialog.
      setTaskToDelete(null);

      // Cancel outstanding attachment queries.
      await queryClient.cancelQueries({
        queryKey: attachmentKeys.byTask(deletedTaskId),
        exact: true,
      });

      // Refresh the task list.
      await queryClient.invalidateQueries({
        queryKey: ["tasks"],
      });

      // Remove cached attachments for the deleted task.
      queryClient.removeQueries({
        queryKey: attachmentKeys.byTask(deletedTaskId),
        exact: true,
      });
    },

    onError: (err) => {
      setError(err instanceof Error ? err.message : "Unable to delete task");
    },
  });

  const serverTasks = tasksQuery.data?.data ?? [];

  const [tasks, dispatchOptimisticTask] = useOptimistic(serverTasks, optimisticTaskReducer);

  const [isTogglePending, startToggleTransition] = useTransition();

  const nextCursor = tasksQuery.data?.nextCursor ?? null;

  const totalTasks = tasksQuery.data?.totalTasks ?? 0;

  const completedCount = tasksQuery.data?.completedTasks ?? 0;

  const remainingCount = tasksQuery.data?.remainingTasks ?? 0;

  const loading = tasksQuery.isPending;

  const loadingMore = tasksQuery.isFetching;

  const filteredTasks = tasks
    .filter((task) => {
      const searchText = deferredSearch.toLowerCase().trim();

      const matchesSearch =
        task.title.toLowerCase().includes(searchText) ||
        (task.description ?? "").toLowerCase().includes(searchText);

      const matchesFilter =
        filter === "all" ||
        (filter === "completed" && task.completed) ||
        (filter === "pending" && !task.completed);

      return matchesSearch && matchesFilter;
    })
    .sort((a, b) => (sortOrder === "newest" ? b.id - a.id : a.id - b.id));

  function handleNextPage() {
    if (!nextCursor || loadingMore) return;

    const cursorForNextPage = nextCursor;

    setCursorHistory((previous) => [...previous.slice(0, currentPage), cursorForNextPage]);

    setCurrentPage((previous) => previous + 1);
  }

  function handlePreviousPage() {
    if (currentPage <= 1 || loadingMore) return;

    setCurrentPage((previous) => previous - 1);
  }

  function handleToggleTask(task: Task) {
    setError("");

    startToggleTransition(async () => {
      // 1. Immediately update the UI
      dispatchOptimisticTask({
        type: "toggle",
        id: task.id,
      });

      try {
        // 2. Send the actual request to Express
        const updatedTask = await replaceTask(task.id, {
          title: task.title,
          description: task.description ?? "",
          completed: !task.completed,
        });

        // 3. Update the current task in the cache
        queryClient.setQueryData(
          ["tasks", cursorHistory[currentPage - 1], 10],
          (oldData: typeof tasksQuery.data | undefined) => {
            if (!oldData) return oldData;

            return {
              ...oldData,
              data: oldData.data.map((item) => (item.id === task.id ? updatedTask : item)),
            };
          },
        );

        // 4. Refresh task data and summary counters from the server
        await queryClient.invalidateQueries({
          queryKey: ["tasks"],
        });
      } catch (err) {
        // 4. Show error; optimistic state rolls back when transition ends
        setError(err instanceof Error ? err.message : "Unable to update task. Please try again.");
      }
    });
  }

  function handleDeleteTask() {
    if (taskToDelete === null) return;

    setError("");

    deleteTaskMutation.mutate(taskToDelete);
  }
  const cancelEditing = () => {
    setEditingTaskId(null);
  };
  const handleEditSuccess = useCallback(async () => {
    await queryClient.invalidateQueries({
      queryKey: ["tasks"],
    });

    setEditingTaskId(null);
  }, [queryClient]);

  return (
    <main className="min-h-screen bg-slate-50 px-3 py-6 text-slate-900 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
      <a
        href="#dashboard-task-content"
        className="sr-only z-50 rounded-lg bg-indigo-700 px-4 py-3 font-semibold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:outline-2 focus:outline-offset-2 focus:outline-indigo-700"
      >
        Skip to task content
      </a>

      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-indigo-600">TASK MANAGER</p>

            <h1 className="mt-2 text-3xl font-bold">
              {user.role === "admin" ? "Admin Dashboard" : "User Dashboard"}
            </h1>

            <p className="mt-2 text-slate-500">
              {user.role === "admin"
                ? "Manage and monitor tasks across the platform."
                : "Manage and track your tasks in one place."}
            </p>
            <Text as="p" variant="muted" className="mt-1">
              Welcome, {user.username} ({user.role})
            </Text>
            <div role="status" aria-live="polite" className="mt-2 flex items-center gap-2 text-sm">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  realtimeStatus === "connected"
                    ? "bg-green-500"
                    : realtimeStatus === "disconnected"
                      ? "bg-red-500"
                      : "animate-pulse bg-amber-500"
                }`}
              />

              <span
                className={
                  realtimeStatus === "connected"
                    ? "text-green-700"
                    : realtimeStatus === "disconnected"
                      ? "text-red-700"
                      : "text-amber-700"
                }
              >
                {realtimeStatus === "connected"
                  ? "Live updates connected"
                  : realtimeStatus === "reconnecting"
                    ? "Reconnecting live updates..."
                    : realtimeStatus === "disconnected"
                      ? "Live updates disconnected"
                      : "Connecting live updates..."}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleLogout()}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            Log out
          </button>
        </header>

        {/* Task Summary Cards */}
        <section
          aria-label="Task summary"
          aria-busy={loading}
          className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4"
        >
          {loading ? (
            Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="motion-safe:animate-pulse rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="h-4 w-24 rounded bg-slate-200" />
                <div className="mt-3 h-8 w-16 rounded bg-slate-200" />
              </div>
            ))
          ) : (
            <>
              <SummaryCard label="Total tasks" value={totalTasks} />
              <SummaryCard label="Completed" value={completedCount} />
              <SummaryCard label="Remaining" value={remainingCount} />
            </>
          )}
        </section>

        {/* Error Message */}
        {tasksQuery.isError && (
          <div role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4">
            <p className="text-red-700">
              {tasksQuery.error instanceof Error
                ? tasksQuery.error.message
                : "Unable to load tasks"}
            </p>

            <button
              type="button"
              onClick={() => void tasksQuery.refetch()}
              className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-sm text-white"
            >
              Retry
            </button>
          </div>
        )}
        {analytics && <div className="mb-8">{analytics}</div>}

        <div
          id="dashboard-task-content"
          tabIndex={-1}
          className="scroll-mt-4 rounded-lg focus:outline-2 focus:outline-offset-4 focus:outline-indigo-600"
        >
          <DashboardTabs.Root defaultValue="tasks">
            <DashboardTabs.List aria-label="Dashboard sections">
              <DashboardTabs.Trigger value="tasks">Your tasks</DashboardTabs.Trigger>

              <DashboardTabs.Trigger value="create">Create a task</DashboardTabs.Trigger>
            </DashboardTabs.List>
            {/* Create Task Form */}
            <DashboardTabs.Panel value="create">
              <section
                aria-labelledby="create-task-heading"
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
              >
                <div className="mb-6 border-b border-slate-200 pb-5">
                  <Text as="h2" id="create-task-heading" variant="heading" className="mb-1">
                    Create a new task
                  </Text>

                  <Text variant="muted">Organize your work and stay on track.</Text>
                </div>

                <TaskForm />
              </section>
            </DashboardTabs.Panel>

            {/* Task List */}
            <DashboardTabs.Panel value="tasks">
              <section
                aria-labelledby="task-list-heading"
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
              >
                <h2 id="task-list-heading" className="sr-only">
                  Your tasks
                </h2>{" "}
                {/* Search, Filter and Sort */}
                <div className="flex w-full shrink-0 gap-2 sm:w-auto sm:self-center">
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search tasks..."
                    aria-label="Search tasks"
                    className="w-full rounded-lg border border-slate-300 px-4 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                  />

                  <select
                    value={filter}
                    onChange={(event) => setFilter(event.target.value as typeof filter)}
                    aria-label="Filter tasks"
                    className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                  >
                    <option value="all">All tasks</option>
                    <option value="pending">Pending tasks</option>
                    <option value="completed">Completed tasks</option>
                  </select>

                  <select
                    value={sortOrder}
                    onChange={(event) => setSortOrder(event.target.value as typeof sortOrder)}
                    aria-label="Sort tasks"
                    className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                  >
                    <option value="newest">Newest first</option>
                    <option value="oldest">Oldest first</option>
                  </select>
                </div>
                <p role="status" className="min-h-5 text-xs text-slate-600">
                  {isSearchPending ? "Updating search results..." : ""}
                </p>
                {/* Loading, Empty State or Filtered Tasks */}
                {loading ? (
                  <div role="status" aria-label="Loading tasks">
                    <span className="sr-only">Loading tasks. Please wait.</span>
                    <TaskSkeleton />
                  </div>
                ) : filteredTasks.length === 0 ? (
                  <div className="py-10 text-center">
                    <p className="text-lg font-medium text-slate-700">
                      {tasks.length === 0 ? "No tasks yet" : "No matching tasks"}
                    </p>

                    <p className="mt-2 text-sm text-slate-500">
                      {tasks.length === 0
                        ? "Create your first task to get started."
                        : "Try changing your search or filter."}
                    </p>
                  </div>
                ) : (
                  <div
                    aria-busy={isSearchPending}
                    className={`space-y-3 transition-opacity ${
                      isSearchPending ? "opacity-60" : "opacity-100"
                    }`}
                  >
                    {filteredTasks.map((task) => (
                      <article
                        key={task.id}
                        className="rounded-lg border border-slate-200 p-4 transition hover:border-indigo-200 hover:shadow-sm"
                      >
                        {/* Edit Form */}
                        {editingTaskId === task.id ? (
                          <EditTaskForm
                            taskId={task.id}
                            initialValues={{
                              title: task.title,
                              description: task.description ?? "",
                              completed: task.completed,
                              dueAt: task.dueAt ?? null,
                            }}
                            onSuccess={handleEditSuccess}
                            onCancel={cancelEditing}
                          />
                        ) : (
                          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex min-w-0 items-start gap-3">
                              <input
                                type="checkbox"
                                checked={task.completed}
                                onChange={() => handleToggleTask(task)}
                                disabled={isTogglePending}
                                aria-label={`Mark ${task.title} as ${
                                  task.completed ? "incomplete" : "complete"
                                }`}
                                className="mt-1 h-4 w-4 accent-indigo-600"
                              />

                              <div className="min-w-0">
                                <h3
                                  className={`wrap-break-word font-semibold ${
                                    task.completed
                                      ? "text-slate-400 line-through"
                                      : "text-slate-800"
                                  }`}
                                >
                                  <Link
                                    href={`/dashboard/prisma/tasks/${task.id}`}
                                    prefetch={false}
                                    className="rounded-sm underline underline-offset-2 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-indigo-600"
                                  >
                                    {task.title}
                                  </Link>
                                </h3>

                                <p className="mt-1 whitespace-pre-wrap wrap-break-word text-sm text-slate-500">
                                  {task.description || "No description"}
                                </p>

                                <span
                                  className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-medium ${
                                    task.completed
                                      ? "bg-green-50 text-green-700"
                                      : "bg-amber-50 text-amber-700"
                                  }`}
                                >
                                  {task.completed ? "Completed" : "Pending"}
                                </span>
                                <TaskDueDate
                                  dueAt={task.dueAt ?? null}
                                  completed={task.completed}
                                />
                              </div>
                            </div>

                            {/* Edit and Delete Buttons */}
                            <div className="flex shrink-0 gap-2 self-start sm:self-center">
                              <button
                                type="button"
                                onClick={() => setEditingTaskId(task.id)}
                                className="rounded-lg border border-indigo-200 px-3 py-2 text-sm text-indigo-600 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                              >
                                Edit
                              </button>

                              <button
                                type="button"
                                onClick={() => setTaskToDelete(task.id)}
                                className="rounded-lg border border-red-200 px-3 py-2 text-sm text-red-600 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        )}
                        <TaskAttachments taskId={task.id} />
                      </article>
                    ))}
                  </div>
                )}
                {/* Pagination Controls */}
                <div className="mt-6 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={handlePreviousPage}
                    disabled={currentPage === 1 || loadingMore}
                    className="rounded-lg border border-slate-300 px-5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    &lt; Previous
                  </button>

                  <span className="text-sm font-medium text-slate-600">Page {currentPage}</span>

                  <button
                    type="button"
                    onClick={handleNextPage}
                    disabled={nextCursor === null || loadingMore}
                    className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {loadingMore ? "Loading..." : "Next >"}
                  </button>
                </div>
              </section>
            </DashboardTabs.Panel>
          </DashboardTabs.Root>
        </div>
      </div>

      {taskToDelete !== null && (
        <DeleteConfirmationDialog
          isPending={deleteTaskMutation.isPending}
          onCancel={() => setTaskToDelete(null)}
          onConfirm={() => void handleDeleteTask()}
        />
      )}
    </main>
  );
}

function TaskSkeleton() {
  return (
    <div className="space-y-3 animate-pulse">
      {Array.from({ length: 5 }).map((_, index) => (
        <div key={index} className="rounded-lg border border-slate-200 p-4">
          <div className="flex items-start gap-3">
            <div className="mt-1 h-4 w-4 rounded bg-slate-200" />

            <div className="flex-1 space-y-3">
              <div className="h-4 w-1/3 rounded bg-slate-200" />

              <div className="h-3 w-2/3 rounded bg-slate-200" />

              <div className="h-5 w-20 rounded-full bg-slate-200" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
function SummaryCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-2 text-3xl font-bold">{value}</p>
    </div>
  );
}
