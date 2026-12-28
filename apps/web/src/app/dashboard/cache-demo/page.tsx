import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { getSession } from "@/lib/auth";
import { getCachedDashboardInfo } from "@/lib/cache-demo";

import { revalidateDashboardCache, expireDashboardCache } from "./actions";

async function CacheDemoContent() {
  const user = await getSession();

  if (!user) {
    redirect("/login");
  }

  const info = await getCachedDashboardInfo();

  return (
    <section className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <dl className="space-y-4">
        <div>
          <dt className="text-sm font-medium text-slate-600">Application</dt>
          <dd className="font-semibold">{info.application}</dd>
        </div>

        <div>
          <dt className="text-sm font-medium text-slate-600">Framework</dt>
          <dd className="font-semibold">{info.framework}</dd>
        </div>

        <div>
          <dt className="text-sm font-medium text-slate-600">Cache generated at (UTC)</dt>
          <dd>
            <time dateTime={info.generatedAt}>{info.generatedAt}</time>
          </dd>
        </div>
      </dl>

      <p className="text-sm text-slate-600">
        Refresh the page to observe whether the cached timestamp changes.
      </p>

      {user.role === "admin" ? (
        <div className="flex flex-wrap gap-3">
          <form action={revalidateDashboardCache}>
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700"
            >
              Revalidate cache
            </button>
          </form>

          <form action={expireDashboardCache}>
            <button
              type="submit"
              className="rounded-lg border border-slate-300 px-4 py-2 font-medium hover:bg-slate-100"
            >
              Expire cache immediately
            </button>
          </form>
        </div>
      ) : (
        <p className="text-sm text-slate-600">
          Only administrators can invalidate this shared cache.
        </p>
      )}
    </section>
  );
}

export default function CacheDemoPage() {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <Link href="/" className="font-medium text-indigo-700 hover:underline">
          Back to dashboard
        </Link>

        <h1 className="text-3xl font-bold text-slate-900">Next.js Cache Demo</h1>

        <Suspense fallback={<p role="status">Loading cache demo...</p>}>
          <CacheDemoContent />
        </Suspense>
      </div>
    </main>
  );
}
