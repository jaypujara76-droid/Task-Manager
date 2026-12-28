import Link from "next/link";
import { PerformanceLab } from "@/components/performance/performance-lab";

export default function PerformancePage() {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <header>
          <Link
            href="/dashboard/prisma"
            className="text-sm font-medium text-indigo-600 hover:underline"
          >
            ← Back to dashboard
          </Link>

          <h1 className="mt-4 text-3xl font-bold">React Performance Lab</h1>

          <p className="mt-2 text-slate-600">
            Measure and optimize the rendering performance of a 5,000-row task list.
          </p>
        </header>

        <PerformanceLab />
      </div>
    </main>
  );
}
