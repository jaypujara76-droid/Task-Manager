import { connection } from "next/server";
import { getTaskAnalytics } from "@/lib/task-analytics";
import { RefreshAnalyticsButton } from "./refresh-analytics-button";
export async function TaskAnalytics() {
  // Artificial delay for local streaming demonstrations only.
  if (process.env.NODE_ENV === "development" && process.env.DASHBOARD_STREAMING_DEMO === "true") {
    await connection();

    const delayMs = Number(process.env.DASHBOARD_STREAMING_DELAY_MS ?? "3000");

    await new Promise<void>((resolve) => {
      setTimeout(resolve, delayMs);
    });
  }

  let analytics;

  try {
    analytics = await getTaskAnalytics();
  } catch {
    return (
      <section
        aria-label="Task analytics"
        className="rounded-xl border border-slate-200 bg-white p-6"
      >
        <h2 className="text-lg font-semibold text-slate-900">Task analytics</h2>

        <p role="status" className="mt-3 text-sm text-slate-600">
          Analytics are temporarily unavailable.
        </p>
        <div className="mt-4">
          <RefreshAnalyticsButton />
        </div>
      </section>
    );
  }

  const { totalTasks, completedTasks, remainingTasks } = analytics;

  const completionPercentage =
    totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

  return (
    <section
      aria-labelledby="task-analytics-heading"
      className="space-y-5 rounded-xl border border-slate-200 bg-white p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="task-analytics-heading" className="text-lg font-semibold text-slate-900">
          Task analytics
        </h2>

        <RefreshAnalyticsButton />
      </div>

      <div className="flex items-center justify-between">
        <span className="text-sm text-slate-600">Task completion rate</span>

        <span className="font-semibold text-indigo-700">{completionPercentage}%</span>
      </div>

      <div
        role="progressbar"
        aria-label="Task completion rate"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={completionPercentage}
        className="h-3 overflow-hidden rounded-full bg-slate-100"
      >
        <div
          className="h-full rounded-full bg-indigo-600"
          style={{ width: `${completionPercentage}%` }}
        />
      </div>

      <dl className="grid grid-cols-3 gap-4">
        <div>
          <dt className="text-sm text-slate-600">Total</dt>
          <dd className="text-2xl font-semibold text-slate-900">{totalTasks}</dd>
        </div>

        <div>
          <dt className="text-sm text-slate-600">Completed</dt>
          <dd className="text-2xl font-semibold text-emerald-700">{completedTasks}</dd>
        </div>

        <div>
          <dt className="text-sm text-slate-600">Pending</dt>
          <dd className="text-2xl font-semibold text-amber-700">{remainingTasks}</dd>
        </div>
      </dl>

      <p className="text-xs text-slate-500">Analytics snapshot from the latest server render.</p>
    </section>
  );
}
