"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { formatRupiah, formatThousands } from "@/lib/format";

interface CalculationResult {
  pokokKredit: number;
  cicilanBulanan: number;
  tenorTahun: number;
  bungaTahunan: number;
}

interface KprCalculatorProps {
  defaultInterestRate?: number;
}

type ErrorField = "harga" | "bunga" | "tenor" | null;

const PRICE_PRESETS = [
  { label: "400 Jt", value: "400000000" },
  { label: "500 Jt", value: "500000000" },
  { label: "600 Jt", value: "600000000" },
  { label: "700 Jt", value: "700000000" },
] as const;

const TENOR_PRESETS = [10, 15, 20] as const;

export default function KprCalculator({
  defaultInterestRate = 5.5,
}: KprCalculatorProps) {
  const [hargaInput, setHargaInput] = useState("");
  const [bungaInput, setBungaInput] = useState(String(defaultInterestRate));
  const [tenorInput, setTenorInput] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorField, setErrorField] = useState<ErrorField>(null);
  const [result, setResult] = useState<CalculationResult | null>(null);

  const hargaRef = useRef<HTMLInputElement>(null);
  const bungaRef = useRef<HTMLInputElement>(null);
  const tenorRef = useRef<HTMLInputElement>(null);

  const clearError = () => {
    if (errorMessage) setErrorMessage(null);
    if (errorField) setErrorField(null);
  };

  const handleHargaChange = (e: ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/[^0-9]/g, "").slice(0, 12);
    clearError();
    if (!digits) {
      setHargaInput("");
      return;
    }
    setHargaInput(formatThousands(digits));
  };

  const handleSelectPricePreset = (digits: string) => {
    clearError();
    setHargaInput(formatThousands(digits));
  };

  const handleSelectTenorPreset = (years: number) => {
    clearError();
    setTenorInput(String(years));
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setErrorField(null);

    const harga = Number(hargaInput.replace(/\./g, ""));
    const bungaTahunan = Number(bungaInput);
    const tenorRaw = Number(tenorInput);

    if (!Number.isFinite(harga) || harga <= 0 || harga > 100_000_000_000) {
      setResult(null);
      setErrorField("harga");
      setErrorMessage(
        "Mohon masukkan harga properti antara Rp 1 hingga Rp 100.000.000.000."
      );
      hargaRef.current?.focus();
      return;
    }

    if (!Number.isFinite(bungaTahunan) || bungaTahunan < 0 || bungaTahunan > 30) {
      setResult(null);
      setErrorField("bunga");
      setErrorMessage(
        "Suku bunga per tahun harus berupa angka valid antara 0% hingga 30%."
      );
      bungaRef.current?.focus();
      return;
    }

    if (
      !Number.isFinite(tenorRaw) ||
      !Number.isInteger(tenorRaw) ||
      tenorRaw < 1 ||
      tenorRaw > 30
    ) {
      setResult(null);
      setErrorField("tenor");
      setErrorMessage(
        "Tenor cicilan harus berupa bilangan bulat antara 1 hingga 30 tahun."
      );
      tenorRef.current?.focus();
      return;
    }

    const tenorTahun = tenorRaw;

    // Promo DP 0% (formula kept identical, guarded against floating-point overflow)
    const pokokKredit = harga;
    const r = bungaTahunan / 100 / 12;
    const n = tenorTahun * 12;

    const factor = r > 0 ? Math.pow(1 + r, n) : 1;
    const cicilanBulanan =
      r > 0
        ? (pokokKredit * (r * factor)) / (factor - 1)
        : pokokKredit / n;

    if (!Number.isFinite(cicilanBulanan) || cicilanBulanan <= 0) {
      setResult(null);
      setErrorField("bunga");
      setErrorMessage(
        "Nilai simulasi melebihi batas perhitungan. Mohon periksa kembali harga, bunga, dan tenor."
      );
      return;
    }

    setResult({ pokokKredit, cicilanBulanan, tenorTahun, bungaTahunan });
  };

  const normalizedHargaDigits = hargaInput.replace(/\./g, "");

  return (
    <section
      className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-gold)] p-5 sm:p-8"
      style={{ boxShadow: "var(--card-shadow)" }}
    >
      <div className="mb-6 pb-4 border-b border-[var(--border-subtle)]">
        <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-gold)]">
          Simulasi DP 0%
        </span>
        <h2 className="mt-1 font-sans text-xl sm:text-2xl font-bold text-[var(--text-heading)] text-balance">
          Kalkulator Simulasi{" "}
          <span className="font-normal italic text-[var(--accent-gold)]">
            KPR
          </span>
        </h2>
      </div>

      <form
        id="kpr-form"
        noValidate
        onSubmit={handleSubmit}
        className="space-y-5"
      >
        {errorMessage && (
          <div
            id="kpr-error"
            role="alert"
            className="rounded-xl border px-4 py-3 text-xs sm:text-sm font-medium leading-relaxed"
            style={{
              backgroundColor: "var(--alert-error-bg)",
              borderColor: "var(--alert-error-border)",
              color: "var(--alert-error-text)",
            }}
          >
            {errorMessage}
          </div>
        )}

        <div>
          <label
            htmlFor="harga"
            className="block text-xs font-semibold text-[var(--text-secondary)] mb-2"
          >
            Harga Properti <span className="text-[var(--accent-gold)]">*</span>
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-[var(--accent-gold)]">
              Rp
            </span>
            <input
              ref={hargaRef}
              type="text"
              id="harga"
              placeholder="Misal: 500.000.000"
              required
              autoComplete="off"
              inputMode="numeric"
              aria-invalid={errorField === "harga"}
              aria-describedby={errorField === "harga" ? "kpr-error" : undefined}
              value={hargaInput}
              onChange={handleHargaChange}
              className="w-full h-12 pl-12 pr-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-primary)] text-sm sm:text-base font-medium tabular-nums placeholder:text-[var(--text-placeholder)] focus:outline-none focus:border-[#C8A15A] focus:bg-[var(--bg-input-focus)] focus:ring-2 focus:ring-[#C8A15A]/20 transition-[border-color,background-color,box-shadow]"
            />
          </div>

          {/* Quick Price Presets for effortless mobile tap */}
          <div
            className="mt-2.5 flex flex-wrap items-center gap-1.5"
            aria-label="Pilihan cepat harga properti"
          >
            <span className="text-[11px] font-medium text-[var(--text-muted)] mr-1">
              Pilih cepat:
            </span>
            {PRICE_PRESETS.map((preset) => {
              const isSelected = normalizedHargaDigits === preset.value;
              return (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => handleSelectPricePreset(preset.value)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A15A] ${
                    isSelected
                      ? "bg-[#C8A15A] text-[#070D0C] border border-[#C8A15A]"
                      : "bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:border-[#C8A15A]/60"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="bunga"
              className="block text-xs font-semibold text-[var(--text-secondary)] mb-2"
            >
              Suku Bunga per Tahun{" "}
              <span className="text-[var(--accent-gold)]">*</span>
            </label>
            <div className="relative">
              <input
                ref={bungaRef}
                type="number"
                id="bunga"
                placeholder="Misal: 5.5"
                step="0.01"
                min="0"
                max="30"
                required
                autoComplete="off"
                inputMode="decimal"
                aria-invalid={errorField === "bunga"}
                aria-describedby={
                  errorField === "bunga" ? "kpr-error" : undefined
                }
                value={bungaInput}
                onChange={(e) => {
                  clearError();
                  setBungaInput(e.target.value);
                }}
                className="w-full h-12 pl-4 pr-12 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-primary)] text-sm sm:text-base font-medium tabular-nums placeholder:text-[var(--text-placeholder)] focus:outline-none focus:border-[#C8A15A] focus:bg-[var(--bg-input-focus)] focus:ring-2 focus:ring-[#C8A15A]/20 transition-[border-color,background-color,box-shadow]"
              />
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-[var(--accent-gold)]">
                %
              </span>
            </div>
          </div>

          <div>
            <label
              htmlFor="tenor"
              className="block text-xs font-semibold text-[var(--text-secondary)] mb-2"
            >
              Tenor (Jangka Waktu){" "}
              <span className="text-[var(--accent-gold)]">*</span>
            </label>
            <div className="relative">
              <input
                ref={tenorRef}
                type="number"
                id="tenor"
                placeholder="Misal: 15"
                required
                min={1}
                max={30}
                autoComplete="off"
                inputMode="numeric"
                aria-invalid={errorField === "tenor"}
                aria-describedby={
                  errorField === "tenor" ? "kpr-error" : undefined
                }
                value={tenorInput}
                onChange={(e) => {
                  clearError();
                  setTenorInput(e.target.value);
                }}
                className="w-full h-12 pl-4 pr-20 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-primary)] text-sm sm:text-base font-medium tabular-nums placeholder:text-[var(--text-placeholder)] focus:outline-none focus:border-[#C8A15A] focus:bg-[var(--bg-input-focus)] focus:ring-2 focus:ring-[#C8A15A]/20 transition-[border-color,background-color,box-shadow]"
              />
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-[var(--text-muted)]">
                Tahun
              </span>
            </div>

            {/* Quick Tenor Presets */}
            <div
              className="mt-2.5 flex flex-wrap items-center gap-1.5"
              aria-label="Pilihan cepat tenor cicilan"
            >
              {TENOR_PRESETS.map((years) => {
                const isSelected = tenorInput === String(years);
                return (
                  <button
                    key={years}
                    type="button"
                    onClick={() => handleSelectTenorPreset(years)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A15A] ${
                      isSelected
                        ? "bg-[#C8A15A] text-[#070D0C] border border-[#C8A15A]"
                        : "bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:border-[#C8A15A]/60"
                    }`}
                  >
                    {years} Thn
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <button
          type="submit"
          className="w-full h-12 rounded-full bg-[#C8A15A] hover:bg-[#D9B56F] text-[#070D0C] text-xs sm:text-sm font-bold tracking-wide transition-[background-color,transform,box-shadow] duration-250 shadow-[0_10px_28px_rgba(200,161,90,0.28)] hover:-translate-y-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A15A] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-surface-solid)]"
        >
          Hitung Cicilan
        </button>
      </form>

      {/* Accessible Live Result Region */}
      <div aria-live="polite" aria-atomic="true">
        {result && (
          <div
            id="result-box"
            className="relative mt-7 overflow-hidden rounded-2xl border border-[var(--border-gold-strong)] bg-[var(--bg-surface-subtle)] p-5 sm:p-6 text-center"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 h-48 w-80 rounded-full"
              style={{
                background:
                  "radial-gradient(closest-side, var(--glow-gold), transparent 72%)",
              }}
            />

            <div className="relative z-10">
              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
                Estimasi Cicilan per Bulan
              </div>

              <div
                id="cicilan-bulanan"
                className="mt-2 font-sans text-[1.65rem] sm:text-4xl font-bold tracking-tight tabular-nums text-[var(--accent-gold)] break-words leading-tight"
              >
                {formatRupiah(result.cicilanBulanan)}
              </div>

              <div className="mt-5 pt-4 border-t border-[var(--border-subtle)] space-y-2 text-xs sm:text-sm">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 text-[var(--text-secondary)]">
                  <span>Pokok Pinjaman (DP 0%):</span>
                  <strong
                    id="pokok-kredit"
                    className="font-semibold tabular-nums text-[var(--text-heading)] break-words"
                  >
                    {formatRupiah(result.pokokKredit)}
                  </strong>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 text-[var(--text-secondary)]">
                  <span>Skema Simulasi:</span>
                  <strong className="font-semibold tabular-nums text-[var(--text-heading)]">
                    {result.bungaTahunan}% / thn &bull; {result.tenorTahun} Tahun
                  </strong>
                </div>
              </div>

              <p className="mt-4 text-xs text-[var(--text-muted)] italic leading-relaxed">
                *Angka di atas adalah estimasi cicilan tetap selama masa Promo
                (Fix). Untuk perhitungan skema Bunga Floating dan detail Sisa
                Pokok Hutang, silakan konsultasi gratis bersama agen kami.
              </p>

              <Link
                href="/#contact"
                className="mt-4 inline-flex items-center justify-center gap-2 rounded-full border border-[var(--border-gold-strong)] bg-[var(--bg-surface-solid)] hover:bg-[#C8A15A] text-[var(--text-heading)] hover:text-[#070D0C] text-xs font-semibold px-5 py-2.5 transition-[background-color,color,border-color] duration-250 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A15A]"
              >
                <span>Konsultasi KPR Gratis</span>
                <span aria-hidden="true">&rarr;</span>
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
