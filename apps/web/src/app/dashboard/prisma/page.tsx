import { Suspense } from "react";
import { redirect } from "next/navigation";

import { getSession } from "@/lib/auth";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { AnalyticsSkeleton } from "@/components/dashboard/analytics-skeleton";
import { TaskAnalytics } from "@/components/dashboard/task-analytics";

import DashboardClient from "./dashboard-client";

export default function PrismaDashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <PrismaDashboardContent />
    </Suspense>
  );
}

async function PrismaDashboardContent() {
  const user = await getSession();

  if (!user) {
    redirect("/login");
  }

  if (user.role === "admin") {
    redirect("/admin");
  }

  return (
    <DashboardClient
      user={user}
      analytics={
        <Suspense fallback={<AnalyticsSkeleton />}>
          <TaskAnalytics />
        </Suspense>
      }
    />
  );
}
