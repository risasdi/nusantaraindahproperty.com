import Link from "next/link";

export default function NotFound() {
  return (
    <main
      id="main-content"
      className="relative min-h-[78vh] flex items-center justify-center overflow-hidden bg-[var(--bg-page)] text-[var(--text-primary)] px-5 py-20"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[540px] w-[620px] rounded-full"
        style={{
          background:
            "radial-gradient(closest-side, var(--glow-gold), var(--glow-emerald) 48%, transparent 74%)",
        }}
      />

      <div
        className="relative z-10 max-w-lg w-full rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-gold)] p-8 sm:p-10 text-center"
        style={{ boxShadow: "var(--card-shadow)" }}
      >
        <span className="inline-flex items-center gap-2 rounded-full bg-[var(--bg-surface-subtle)] border border-[var(--border-gold-strong)] px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-gold)]">
          Error 404
        </span>

        <h1 className="mt-5 font-sans text-3xl sm:text-4xl font-bold tracking-tight text-[var(--text-heading)] text-balance">
          Halaman Tidak{" "}
          <span className="font-normal italic text-[var(--accent-gold)]">
            Ditemukan
          </span>
        </h1>

        <p className="mt-3 text-sm text-[var(--text-secondary)] leading-relaxed">
          Maaf, halaman atau properti yang Anda cari sudah berpindah atau tidak
          tersedia. Jelajahi koleksi hunian terbaru kami melalui beranda.
        </p>

        <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="/"
            className="w-full sm:w-auto inline-flex items-center justify-center rounded-full bg-[#C8A15A] hover:bg-[#D9B56F] text-[#070D0C] text-xs sm:text-sm font-bold px-6 py-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A15A]"
          >
            Kembali ke Beranda
          </Link>
          <Link
            href="/search"
            className="w-full sm:w-auto inline-flex items-center justify-center rounded-full bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-subtle)] hover:border-[#C8A15A]/60 text-[var(--text-heading)] text-xs sm:text-sm font-semibold px-6 py-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A15A]"
          >
            Cari Properti
          </Link>
        </div>
      </div>
    </main>
  );
}
