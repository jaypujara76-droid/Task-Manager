import { TaskDetailSkeleton } from "@/components/task-details/task-detail-skeleton";

export default function Loading() {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-6">
        <TaskDetailSkeleton />
      </div>
    </main>
  );
}
