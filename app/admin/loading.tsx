export default function AdminLoading() {
  return (
    <div
      role="status"
      aria-label="Memuat halaman admin"
      className="space-y-6 animate-pulse"
    >
      <span className="sr-only">Memuat data dashboard admin...</span>

      {/* Row 1: 4 KPI Cards Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] overflow-hidden"
          >
            <div className="p-4 flex items-start justify-between gap-3">
              <div className="space-y-2.5 flex-1">
                <div className="h-3 w-24 rounded-full bg-[var(--adm-skeleton)]" />
                <div className="h-7 w-24 rounded-lg bg-[var(--adm-skeleton)]" />
              </div>
              <div className="h-10 w-16 rounded-lg bg-[var(--adm-skeleton-soft)]" />
            </div>
            <div className="px-4 py-2.5 bg-[var(--adm-surface-subtle)] border-t border-[var(--adm-border)] flex items-center justify-between">
              <div className="h-3 w-20 rounded-full bg-[var(--adm-skeleton)]" />
              <div className="h-3 w-16 rounded-full bg-[var(--adm-skeleton)]" />
            </div>
          </div>
        ))}
      </div>

      {/* Row 2: 2 Charts Side-by-Side Skeleton */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7 rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-2">
              <div className="h-3.5 w-32 rounded-full bg-[var(--adm-skeleton)]" />
              <div className="h-6 w-24 rounded-lg bg-[var(--adm-skeleton)]" />
            </div>
            <div className="h-8 w-28 rounded-lg bg-[var(--adm-skeleton-soft)]" />
          </div>
          <div className="h-56 w-full rounded-lg bg-[var(--adm-skeleton-soft)]" />
        </div>

        <div className="xl:col-span-5 rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-2">
              <div className="h-3.5 w-32 rounded-full bg-[var(--adm-skeleton)]" />
              <div className="h-6 w-20 rounded-lg bg-[var(--adm-skeleton)]" />
            </div>
            <div className="h-8 w-24 rounded-lg bg-[var(--adm-skeleton-soft)]" />
          </div>
          <div className="h-56 w-full rounded-lg bg-[var(--adm-skeleton-soft)]" />
        </div>
      </div>

      {/* Row 3: 70/30 Active Properties + Top Ranked Skeleton */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8 rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="h-5 w-40 rounded-lg bg-[var(--adm-skeleton)]" />
            <div className="h-8 w-24 rounded-lg bg-[var(--adm-skeleton)]" />
          </div>
          {[0, 1, 2].map((row) => (
            <div
              key={row}
              className="flex items-center gap-4 py-3 border-t border-[var(--adm-border)]"
            >
              <div className="h-16 w-24 rounded-lg bg-[var(--adm-skeleton)] shrink-0" />
              <div className="space-y-2 flex-1">
                <div className="h-4 w-44 rounded-full bg-[var(--adm-skeleton)]" />
                <div className="h-3 w-56 rounded-full bg-[var(--adm-skeleton-soft)]" />
              </div>
              <div className="h-8 w-16 rounded-lg bg-[var(--adm-skeleton-soft)] shrink-0" />
            </div>
          ))}
        </div>

        <div className="xl:col-span-4 rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] p-5 space-y-4">
          <div className="h-5 w-36 rounded-lg bg-[var(--adm-skeleton)]" />
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="h-3.5 w-32 rounded-full bg-[var(--adm-skeleton)]" />
                <div className="h-3.5 w-10 rounded-full bg-[var(--adm-skeleton)]" />
              </div>
              <div className="h-2 w-full rounded-full bg-[var(--adm-skeleton-soft)]" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
