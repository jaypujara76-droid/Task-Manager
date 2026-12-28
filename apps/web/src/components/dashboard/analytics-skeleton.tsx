export function AnalyticsSkeleton() {
  return (
    <section
      aria-label="Loading task analytics"
      className="rounded-xl border border-slate-200 bg-white p-6"
    >
      <p role="status" className="sr-only">
        Loading task analytics.
      </p>

      <div aria-hidden="true" className="space-y-5 motion-safe:animate-pulse">
        <div className="h-6 w-40 rounded bg-slate-200" />

        <div className="h-4 w-56 rounded bg-slate-200" />

        <div className="h-3 w-full rounded-full bg-slate-200" />

        <div className="grid grid-cols-3 gap-4">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="space-y-2">
              <div className="h-4 w-16 rounded bg-slate-200" />
              <div className="h-7 w-12 rounded bg-slate-200" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
