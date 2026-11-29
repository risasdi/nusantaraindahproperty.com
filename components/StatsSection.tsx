import FadeUp from "./FadeUp";

const STATS = [
  { value: "100+", label: "Unit Terjual & Akad", delay: 0.08 },
  { value: "98%", label: "Kepuasan Pembeli", delay: 0.16 },
  { value: "100%", label: "Legalitas SHM & AJB", delay: 0.24 },
  { value: "DP 0%", label: "All-In Bebas Biaya", delay: 0.32 },
] as const;

export default function StatsSection() {
  return (
    <section
      aria-label="Ringkasan pencapaian Nusantara Indah Property"
      className="relative bg-[var(--bg-page)] border-y border-[var(--border-gold)] py-14 sm:py-16"
    >
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {STATS.map((stat) => (
            <FadeUp
              key={stat.label}
              delay={stat.delay}
              className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-4 sm:px-5 py-6 text-center"
            >
              <p className="font-sans text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight tabular-nums text-[var(--accent-gold)]">
                {stat.value}
              </p>
              <p className="mt-2 text-[11px] sm:text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                {stat.label}
              </p>
            </FadeUp>
          ))}
        </div>
      </div>
    </section>
  );
}
