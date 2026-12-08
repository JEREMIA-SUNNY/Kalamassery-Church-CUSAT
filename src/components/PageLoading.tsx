// Shown instantly while the next page is fetched from the server, so a tap always gives feedback.
export function PageLoading() {
  return (
    <div role="status" aria-live="polite" className="px-4 py-6 sm:px-8 lg:py-8">
      <span className="sr-only">Loading…</span>
      <div className="flex items-center gap-3 text-sm font-medium text-violet-700">
        <span className="h-5 w-5 animate-spin rounded-full border-[2.5px] border-violet-200 border-t-violet-600" aria-hidden />
        Loading…
      </div>
      <div className="mt-5 animate-pulse space-y-4" aria-hidden>
        <div className="h-9 w-64 max-w-full rounded-xl bg-violet-100/80" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="h-20 rounded-2xl border border-line bg-white" />
          ))}
        </div>
        <div className="space-y-3 rounded-3xl border border-line bg-white p-5">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="h-9 w-9 shrink-0 rounded-full bg-violet-100" />
              <div className="flex-1 space-y-2">
                <div className="h-3 rounded-full bg-violet-100" style={{ width: `${85 - i * 9}%` }} />
                <div className="h-3 w-1/3 rounded-full bg-violet-50" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
