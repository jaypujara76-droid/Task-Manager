import { Suspense } from "react";

import { TaskDetailContent } from "@/components/task-details/task-detail-content";
import { TaskDetailSkeleton } from "@/components/task-details/task-detail-skeleton";
import { TaskDetailModal } from "@/components/task-details/task-detail-modal";

type InterceptedTaskPageProps = {
  params: Promise<{
    taskId: string;
  }>;
};

async function InterceptedTaskDetails({ params }: InterceptedTaskPageProps) {
  const { taskId } = await params;

  return <TaskDetailContent taskId={taskId} />;
}

export default function InterceptedTaskPage({ params }: InterceptedTaskPageProps) {
  return (
    <TaskDetailModal>
      <Suspense fallback={<TaskDetailSkeleton />}>
        <InterceptedTaskDetails params={params} />
      </Suspense>
    </TaskDetailModal>
  );
}
