import Image from "next/image";
import Link from "next/link";

export default function HeroSection() {
  return (
    <header
      id="home"
      className="relative overflow-hidden bg-[var(--bg-page)] text-[var(--text-primary)] pt-28 pb-16 sm:pt-32 sm:pb-24 lg:pt-36 lg:pb-24 scroll-mt-24"
    >
      {/* Subtle Ambient Radial Glows (Pure radial-gradient — zero GPU Gaussian blur cost on Safari) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-[8%] h-[680px] w-[680px] rounded-full"
        style={{
          background:
            "radial-gradient(closest-side, var(--glow-emerald), transparent 72%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[-16%] left-[20%] h-[580px] w-[720px] rounded-full"
        style={{
          background:
            "radial-gradient(closest-side, var(--glow-gold), transparent 72%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[4%] right-[-10%] h-[560px] w-[560px] rounded-full"
        style={{
          background:
            "radial-gradient(closest-side, var(--glow-emerald), transparent 72%)",
        }}
      />

      <div className="relative z-10 mx-auto max-w-[1280px] px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-7 items-stretch">
          {/* LEFT COLUMN: Editorial Headline, CTAs & Market Impact Card */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-10">
            <div>
              {/* Top Pill Badge */}
              <div className="inline-flex items-center gap-2.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-gold)] px-4 py-1.5 mb-7">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rotate-45 bg-[#C8A15A] shadow-[0_0_10px_rgba(200,161,90,0.75)]"
                />
                <span className="text-xs font-medium tracking-wide text-[var(--text-secondary)]">
                  Hunian Terkurasi &amp; KPR DP 0% Bandung
                </span>
              </div>

              {/* Bold Modern Sans Headline with Italic Nusantara Gold Keyword */}
              <h1 className="font-sans text-[2.35rem] sm:text-5xl xl:text-[3.75rem] font-bold tracking-[-0.03em] leading-[1.08] text-[var(--text-heading)] text-balance">
                Hunian Premium{" "}
                <span className="font-normal italic text-[var(--accent-gold)]">
                  Eksklusif
                </span>{" "}
                Tanpa DP &amp; Legalitas Gratis.
              </h1>

              <p className="mt-6 max-w-xl text-sm sm:text-base font-normal leading-relaxed text-[var(--text-secondary)]">
                Melangkah ke rumah impian hanya dengan booking fee. Nusantara
                Indah Property menanggung penuh Uang Muka (DP 0%), AJB,
                Sertifikat, hingga seluruh biaya perizinan legalitas.
              </p>

              {/* Rounded-Full CTAs with CSS smooth scrolling */}
              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <a
                  href="#catalog"
                  className="inline-flex items-center justify-center rounded-full bg-[#C8A15A] hover:bg-[#D9B56F] text-[#070D0C] text-xs sm:text-sm font-semibold tracking-wide px-7 py-3.5 transition-[background-color,transform,box-shadow] duration-300 shadow-[0_10px_28px_rgba(200,161,90,0.24)] hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A15A] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-page)]"
                >
                  Lihat Properti
                </a>
                <a
                  href="#contact"
                  className="inline-flex items-center justify-center rounded-full bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-subtle)] hover:border-[#C8A15A]/70 text-[var(--text-heading)] text-xs sm:text-sm font-medium tracking-wide px-7 py-3.5 transition-[background-color,border-color,color,transform] duration-300 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A15A] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-page)]"
                >
                  Booking Kunjungan
                </a>
              </div>
            </div>

            {/* Bottom Stats Card (Market Impact) */}
            <div className="pt-2">
              <p className="text-sm font-semibold tracking-wide text-[var(--text-heading)] mb-3.5">
                Kepercayaan &amp; Dampak Kami
              </p>
              <div
                className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-gold)] p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-6"
                style={{ boxShadow: "var(--card-shadow), var(--card-inset)" }}
              >
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold text-[var(--text-secondary)]">
                    Unit Terjual &amp; Akad
                  </span>
                  <div className="flex items-start gap-3.5">
                    <span className="text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-[var(--text-heading)] shrink-0">
                      100+
                    </span>
                    <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                      Hunian legalitas SHM &amp; AJB terverifikasi di lokasi
                      strategis Bandung.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-2 sm:border-l sm:border-[var(--border-subtle)] sm:pl-6">
                  <span className="text-xs font-semibold text-[var(--text-secondary)]">
                    Kepuasan Pembeli
                  </span>
                  <div className="flex items-start gap-3.5">
                    <span className="text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-[var(--accent-gold)] shrink-0">
                      98%
                    </span>
                    <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                      Pendampingan KPR DP 0% transparan hingga serah terima
                      kunci.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Stacked Bento Visual Cards */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            {/* Bento Card 1: Featured Property Showcase Image */}
            <Link
              href="/cluster-sukamukti-islamic"
              aria-label="Lihat detail Cluster Sukamukti Islamic"
              className="group relative min-h-[250px] sm:min-h-[280px] flex-1 rounded-2xl overflow-hidden border border-[var(--border-gold)] bg-[#0A1412] block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A15A] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-page)]"
              style={{ boxShadow: "var(--card-shadow)" }}
            >
              <Image
                src="/images/Cluster-Sukamukti-Islamic-type45/Tampak-Depan-Rumah.png"
                alt="Cluster Sukamukti Islamic - Koleksi Unggulan Nusantara Indah Property"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 42vw"
                className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#070D0C]/85 via-[#070D0C]/20 to-transparent" />

              {/* Top-left subtle pill */}
              <div className="absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-[#070D0C]/88 border border-[#C8A15A]/45 px-3 py-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[#C8A15A]" />
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#E6C98F]">
                  Koleksi Unggulan
                </span>
              </div>

              {/* Floating card inside bottom-left */}
              <div className="absolute bottom-4 left-4 right-4 sm:right-auto sm:min-w-[270px] rounded-xl bg-[#0A1412]/92 border border-[#C8A15A]/35 px-4 py-3.5 transition-colors duration-300 group-hover:border-[#C8A15A]/75">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-white leading-snug">
                      Cluster Sukamukti Islamic
                    </p>
                    <p className="text-xs text-[#E6C98F] font-medium mt-0.5 tabular-nums">
                      Mulai Rp 400 Juta &bull; Tipe 36 &amp; 45
                    </p>
                  </div>
                  <span className="w-8 h-8 rounded-full bg-[#C8A15A] text-[#070D0C] flex items-center justify-center shrink-0 text-sm font-bold transition-transform duration-300 group-hover:translate-x-0.5">
                    &rarr;
                  </span>
                </div>
              </div>
            </Link>

            {/* Bento Card 2: KPR DP 0% Adaptive Preview */}
            <div
              className="relative rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-gold)] p-6 overflow-hidden flex flex-col justify-between gap-5"
              style={{ boxShadow: "var(--card-shadow)" }}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-24 -right-20 h-64 w-64 rounded-full"
                style={{
                  background:
                    "radial-gradient(closest-side, var(--glow-gold), transparent 72%)",
                }}
              />

              <div className="relative z-10">
                <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-gold)]">
                  Simulasi KPR Instan
                </span>
                <h2 className="mt-1.5 font-sans text-lg sm:text-xl font-bold text-[var(--text-heading)] leading-snug text-balance">
                  Dukungan KPR DP 0% Lebih Mudah
                </h2>
                <p className="mt-1.5 text-xs sm:text-[13px] text-[var(--text-muted)] leading-relaxed">
                  Hitung estimasi cicilan bulanan dengan bunga promo bank
                  rekanan resmi kami.
                </p>
              </div>

              {/* Sleek mini preview bar */}
              <div className="relative z-10 rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[var(--text-muted)]">Program Promo</span>
                  <span className="font-semibold text-[var(--accent-gold)]">
                    All-In DP 0% &bull; Bebas Biaya
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {["BSI", "BCA", "Mandiri", "BTN"].map((bank) => (
                    <span
                      key={bank}
                      className="rounded-full bg-[var(--bg-surface-solid)] border border-[var(--border-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]"
                    >
                      {bank}
                    </span>
                  ))}
                </div>
                <Link
                  href="/kpr"
                  className="mt-1 inline-flex items-center justify-between rounded-full bg-[var(--bg-surface-solid)] hover:bg-[#C8A15A] border border-[var(--border-gold-strong)] px-4 py-2 text-xs font-semibold text-[var(--text-heading)] hover:text-[#070D0C] transition-[background-color,color,border-color] duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A15A]"
                >
                  <span>Buka Kalkulator KPR</span>
                  <span aria-hidden="true">&rarr;</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
