"use client";

import { useState, type MouseEvent } from "react";
import Link from "next/link";
import FadeUp from "./FadeUp";
import { FAQ_ITEMS, type FaqItem } from "@/data/faq";

interface FaqSectionProps {
  items?: readonly FaqItem[];
}

export default function FaqSection({ items = FAQ_ITEMS }: FaqSectionProps) {
  // Single-Open accordion: item #1 open by default for immediate clarity
  const [openId, setOpenId] = useState<string | null>(items[0]?.id ?? null);

  const toggleItem = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  const handleContactScroll = (e: MouseEvent<HTMLAnchorElement>) => {
    const target = document.getElementById("contact");
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    window.history.replaceState(null, "", "/#contact");
  };

  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="relative overflow-hidden bg-[var(--bg-page-alt)] py-20 sm:py-24 scroll-mt-24"
    >
      {/* Subtle Top Hairline Divider */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-[#C8A15A]/28 to-transparent"
      />

      {/* Ambient Emerald + Gold Radial Glow (zero-blur radial gradient) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-36 top-1/2 -translate-y-1/2 h-[560px] w-[580px] rounded-full"
        style={{
          background:
            "radial-gradient(closest-side, var(--glow-emerald), transparent 72%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[-16%] left-[4%] h-[480px] w-[560px] rounded-full"
        style={{
          background:
            "radial-gradient(closest-side, var(--glow-gold), transparent 72%)",
        }}
      />

      <div className="relative z-10 mx-auto max-w-[1280px] px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-8 items-start">
          {/* LEFT COLUMN (Sticky Header + Quick Action Bento Card) */}
          <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-6">
            <div>
              <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--accent-gold)] mb-2.5">
                Pertanyaan Umum
              </span>
              <FadeUp
                as="h2"
                className="font-sans text-3xl sm:text-4xl lg:text-[2.6rem] font-bold tracking-tight text-[var(--text-heading)] leading-tight text-balance"
              >
                <span id="faq-heading">
                  Semua yang Perlu Anda{" "}
                  <span className="font-normal italic text-[var(--accent-gold)]">
                    Ketahui
                  </span>{" "}
                  Sebelum Survei.
                </span>
              </FadeUp>
              <p className="mt-3.5 text-sm sm:text-base font-normal text-[var(--text-secondary)] leading-relaxed">
                Jawaban transparan seputar promo ALL IN DP 0%, Booking Fee
                Rp1.000.000, legalitas SHM, hingga proses akad KPR bersama bank
                rekanan resmi.
              </p>
            </div>

            {/* Companion Quick CTA Card */}
            <div
              className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-gold)] p-5 sm:p-6 space-y-4"
              style={{ boxShadow: "var(--card-shadow), var(--card-inset)" }}
            >
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-[var(--accent-gold-bg)] border border-[var(--border-gold-strong)] text-[var(--accent-gold)] flex items-center justify-center shrink-0">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="w-5 h-5"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                    <line x1="12" y1="17" x2="12.01" y2="17" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-semibold text-[var(--text-heading)]">
                    Masih ada pertanyaan khusus?
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                    Konsultasikan kebutuhan KPR atau jadwalkan kunjungan cluster
                    langsung bersama tim konsultan kami.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <a
                  href="#contact"
                  onClick={handleContactScroll}
                  className="inline-flex items-center justify-center rounded-full bg-[#C8A15A] hover:bg-[#D9B56F] text-[#070D0C] text-xs font-bold tracking-wide px-5 py-2.5 transition-[background-color,transform,box-shadow] duration-250 shadow-[0_8px_22px_rgba(200,161,90,0.24)] hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A15A] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-surface-solid)]"
                >
                  Konsultasi Gratis
                </a>
                <Link
                  href="/kpr"
                  className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-subtle)] hover:border-[#C8A15A]/65 text-[var(--text-heading)] text-xs font-semibold px-4 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A15A]"
                >
                  <span>Simulasi KPR</span>
                  <span aria-hidden="true">&rarr;</span>
                </Link>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN (Interactive Single-Open Accordion List) */}
          <div className="lg:col-span-7 space-y-3.5">
            {items.map((item) => {
              const isOpen = openId === item.id;
              const buttonId = `faq-trigger-${item.id}`;
              const panelId = `faq-panel-${item.id}`;

              return (
                <div
                  key={item.id}
                  className={`rounded-2xl bg-[var(--bg-surface)] border transition-[border-color,box-shadow] duration-250 overflow-hidden ${
                    isOpen
                      ? "border-[var(--border-gold-strong)]"
                      : "border-[var(--border-gold)] hover:border-[var(--border-gold-strong)]"
                  }`}
                  style={{ boxShadow: "var(--card-shadow)" }}
                >
                  <h3 className="m-0 font-sans">
                    <button
                      type="button"
                      id={buttonId}
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => toggleItem(item.id)}
                      className="w-full px-5 sm:px-6 py-4 sm:py-5 flex items-center justify-between gap-4 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#C8A15A]"
                    >
                      <span className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                        <span
                          className={`inline-flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold tabular-nums border transition-colors duration-250 ${
                            isOpen
                              ? "bg-[#C8A15A] border-[#C8A15A] text-[#070D0C]"
                              : "bg-[var(--accent-gold-bg)] border-[var(--border-gold-strong)] text-[var(--accent-gold)]"
                          }`}
                        >
                          {item.number}
                        </span>
                        <span className="font-sans text-sm sm:text-[15px] font-semibold text-[var(--text-heading)] leading-snug">
                          {item.question}
                        </span>
                      </span>

                      <span
                        aria-hidden="true"
                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-[background-color,border-color,color,transform] duration-250 ${
                          isOpen
                            ? "bg-[var(--accent-gold-bg)] border-[var(--border-gold-strong)] text-[var(--accent-gold)] rotate-180"
                            : "bg-[var(--bg-surface-subtle)] border-[var(--border-subtle)] text-[var(--text-muted)] rotate-0"
                        }`}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="w-4 h-4"
                        >
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </span>
                    </button>
                  </h3>

                  {/* Smooth CSS Grid Accordion Panel (prefers-reduced-motion safe) */}
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={buttonId}
                    aria-hidden={!isOpen}
                    className={`grid transition-[grid-template-rows,opacity] duration-250 ease-out ${
                      isOpen
                        ? "grid-rows-[1fr] opacity-100 visible"
                        : "grid-rows-[0fr] opacity-0 invisible"
                    }`}
                  >
                    <div className="overflow-hidden">
                      <div className="px-5 sm:px-6 pb-5 sm:pb-6 pt-0 sm:pl-[4.75rem]">
                        <div className="pt-1 border-t border-[var(--border-subtle)] sm:border-t-0 sm:pt-0">
                          <p className="mt-3 sm:mt-0 text-xs sm:text-sm leading-relaxed text-[var(--text-secondary)]">
                            {item.answer}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
