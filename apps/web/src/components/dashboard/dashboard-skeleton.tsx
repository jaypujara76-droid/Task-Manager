export function DashboardSkeleton() {
  return (
    <main
      className="min-h-screen bg-slate-50 px-4 py-8"
      aria-busy="true"
      aria-label="Loading dashboard"
    >
      <p role="status" className="sr-only">
        Loading dashboard. Please wait.
      </p>

      <div aria-hidden="true" className="mx-auto max-w-6xl space-y-6 motion-safe:animate-pulse">
        {/* Dashboard header */}
        <div className="space-y-3">
          <div className="h-8 w-56 rounded-md bg-slate-200" />
          <div className="h-4 w-40 rounded-md bg-slate-200" />
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
              <div className="h-4 w-24 rounded bg-slate-200" />
              <div className="h-8 w-16 rounded bg-slate-200" />
            </div>
          ))}
        </div>

        {/* Dashboard tabs */}
        <div className="flex gap-3 rounded-lg bg-slate-100 p-2">
          <div className="h-10 flex-1 rounded-md bg-slate-200" />
          <div className="h-10 flex-1 rounded-md bg-slate-200" />
        </div>

        {/* Task list */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
          <div className="h-6 w-32 rounded bg-slate-200" />

          {Array.from({ length: 5 }, (_, index) => (
            <div
              key={index}
              className="flex items-center gap-4 rounded-lg border border-slate-100 p-4"
            >
              <div className="h-5 w-5 rounded bg-slate-200" />

              <div className="flex-1 space-y-2">
                <div className="h-4 w-1/2 rounded bg-slate-200" />
                <div className="h-3 w-3/4 rounded bg-slate-100" />
              </div>

              <div className="h-8 w-16 rounded bg-slate-200" />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
