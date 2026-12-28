import { Suspense } from "react";
import Link from "next/link";

import { TaskDetailContent } from "@/components/task-details/task-detail-content";
import { TaskDetailSkeleton } from "@/components/task-details/task-detail-skeleton";

type TaskDetailPageProps = {
  params: Promise<{
    taskId: string;
  }>;
};

async function TaskDetails({ params }: TaskDetailPageProps) {
  const { taskId } = await params;

  return <TaskDetailContent taskId={taskId} />;
}

export default function TaskDetailPage({ params }: TaskDetailPageProps) {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-3xl">
        <Link href="/dashboard/prisma" className="font-medium text-indigo-700 hover:underline">
          Back to dashboard
        </Link>

        <h1 className="my-6 text-3xl font-bold text-slate-900">Task details</h1>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <Suspense fallback={<TaskDetailSkeleton />}>
            <TaskDetails params={params} />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
