import { getTaskDetail } from "@/lib/task-detail";

type TaskDetailContentProps = {
  taskId: string;
};

export async function TaskDetailContent({ taskId }: TaskDetailContentProps) {
  const task = await getTaskDetail(taskId);

  return (
    <section aria-labelledby="task-detail-heading" className="space-y-6">
      <div>
        <p className="text-sm font-medium text-indigo-600">Task #{task.id}</p>

        <h2
          id="task-detail-heading"
          className="mt-2 wrap-break-word text-2xl font-bold text-slate-900"
        >
          {task.title}
        </h2>
      </div>

      <dl className="space-y-5">
        <div>
          <dt className="text-sm font-semibold text-slate-700">Status</dt>

          <dd
            className={`mt-2 inline-flex rounded-full px-3 py-1 text-sm font-medium ${
              task.completed ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-800"
            }`}
          >
            {task.completed ? "Completed" : "Pending"}
          </dd>
        </div>

        <div>
          <dt className="text-sm font-semibold text-slate-700">Description</dt>

          <dd className="mt-2 whitespace-pre-wrap wrap-break-word text-slate-600">
            {task.description || "No description provided."}
          </dd>
        </div>

        <div>
          <dt className="text-sm font-semibold text-slate-700">Due date</dt>

          <dd className="mt-2 text-slate-600">
            {task.dueAt ? (
              <time dateTime={task.dueAt}>
                {new Intl.DateTimeFormat("en-IN", {
                  dateStyle: "medium",
                  timeStyle: "short",
                  timeZone: "Asia/Kolkata",
                }).format(new Date(task.dueAt))}{" "}
                IST
              </time>
            ) : (
              "No deadline"
            )}
          </dd>
        </div>
      </dl>
    </section>
  );
}
