import { Suspense } from "react";
import { redirect } from "next/navigation";

import { getSession } from "@/lib/auth";
import DashboardClient from "./dashboard-client";

export default function PrismaDashboardPage() {
  return (
    <Suspense fallback={<p>Loading dashboard...</p>}>
      <PrismaDashboardContent />
    </Suspense>
  );
}

async function PrismaDashboardContent() {
  const user = await getSession();

  if (!user) {
    redirect("/login");
  }

  // Redirect administrators to their separate dashboard.
  if (user.role === "admin") {
    redirect("/admin");
  }

  return <DashboardClient user={user} />;
}
