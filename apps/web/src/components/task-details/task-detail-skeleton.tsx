export function TaskDetailSkeleton() {
  return (
    <section aria-label="Loading task details">
      <p role="status" className="sr-only">
        Loading task details. Please wait.
      </p>

      <div aria-hidden="true" className="space-y-6 motion-safe:animate-pulse">
        <div className="h-4 w-20 rounded bg-slate-200" />

        <div className="h-8 w-3/4 rounded bg-slate-200" />

        <div className="h-7 w-24 rounded-full bg-slate-200" />

        <div className="space-y-2">
          <div className="h-4 w-24 rounded bg-slate-200" />
          <div className="h-4 w-full rounded bg-slate-200" />
          <div className="h-4 w-2/3 rounded bg-slate-200" />
        </div>

        <div className="space-y-2">
          <div className="h-4 w-20 rounded bg-slate-200" />
          <div className="h-5 w-40 rounded bg-slate-200" />
        </div>
      </div>
    </section>
  );
}
