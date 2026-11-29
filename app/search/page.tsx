import type { Metadata } from "next";
import Link from "next/link";
import PropertyCard from "@/components/PropertyCard";
import PropertySearchBar from "@/components/PropertySearchBar";
import { MAX_SEARCH_PRICE } from "@/data/properties";
import { formatRupiah } from "@/lib/format";
import { getPropertyTypeOptions, searchProperties } from "@/lib/properties";

export const metadata: Metadata = {
  title: "Hasil Pencarian | Nusantara Indah Property",
  description: "Hasil pencarian properti Nusantara Indah Property.",
};

interface SearchPageProps {
  searchParams: Promise<{
    location?: string | string[];
    propertyType?: string | string[];
    maxPrice?: string | string[];
  }>;
}

function getSingleParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const locationQuery = getSingleParam(params.location).trim().slice(0, 100);
  const rawPropertyType = getSingleParam(params.propertyType)
    .trim()
    .slice(0, 100);
  const propertyType = rawPropertyType || "Semua Properti";
  const maxPriceRaw = getSingleParam(params.maxPrice).trim();
  const parsedMaxPrice = maxPriceRaw ? Number(maxPriceRaw) : NaN;
  const maxPrice =
    Number.isFinite(parsedMaxPrice) && parsedMaxPrice > 0
      ? Math.min(Math.round(parsedMaxPrice), MAX_SEARCH_PRICE)
      : MAX_SEARCH_PRICE;

  const [filteredProperties, typeOptions] = await Promise.all([
    searchProperties({
      location: locationQuery,
      propertyType,
      maxPrice,
    }),
    getPropertyTypeOptions(),
  ]);

  const hasActiveFilters =
    Boolean(locationQuery) ||
    propertyType !== "Semua Properti" ||
    maxPrice < MAX_SEARCH_PRICE;

  return (
    <div className="relative min-h-screen overflow-hidden bg-[var(--bg-page)] text-[var(--text-primary)]">
      {/* Ambient Emerald + Gold Glow (zero-blur radial gradient) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 h-[540px] w-[min(96vw,1080px)] rounded-full"
        style={{
          background:
            "radial-gradient(closest-side, var(--glow-gold), var(--glow-emerald) 48%, transparent 74%)",
        }}
      />

      <main
        id="main-content"
        className="relative z-10 mx-auto max-w-[1280px] px-5 sm:px-8 pt-8 sm:pt-12 pb-20 sm:pb-24"
      >
        {/* Clean non-overlapping header + summary (safe at <= 620px mobile) */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4 mb-6 sm:mb-8">
          <div>
            <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--accent-gold)] mb-2">
              Hasil Pencarian
            </span>
            <h1 className="font-sans text-2xl sm:text-4xl font-bold tracking-tight text-[var(--text-heading)] leading-tight text-balance">
              Eksplorasi{" "}
              <span className="font-normal italic text-[var(--accent-gold)]">
                Portofolio
              </span>
            </h1>
          </div>

          <p
            className="text-xs sm:text-sm text-[var(--text-muted)] font-medium tabular-nums"
            id="results-summary"
          >
            {filteredProperties.length} properti ditemukan sesuai pilihan Anda.
          </p>
        </header>

        {/* Adaptive Pill Search Bar */}
        <div className="mb-6 sm:mb-8">
          <PropertySearchBar
            key={`${locationQuery}|${propertyType}|${maxPrice}`}
            initialLocation={locationQuery}
            initialPropertyType={propertyType}
            initialMaxPrice={maxPrice}
            typeOptions={typeOptions}
          />
        </div>

        {/* Active Filter Pills + Reset */}
        {hasActiveFilters && (
          <div className="mb-8 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[var(--text-muted)] mr-1 font-medium">
              Filter aktif:
            </span>
            {locationQuery && (
              <span className="rounded-full bg-[var(--bg-surface)] border border-[var(--border-gold)] px-3 py-1 text-[var(--text-primary)] font-medium">
                Lokasi: {locationQuery}
              </span>
            )}
            {propertyType !== "Semua Properti" && (
              <span className="rounded-full bg-[var(--bg-surface)] border border-[var(--border-gold)] px-3 py-1 text-[var(--text-primary)] font-medium">
                Tipe: {propertyType}
              </span>
            )}
            {maxPrice < MAX_SEARCH_PRICE && (
              <span className="rounded-full bg-[var(--bg-surface)] border border-[var(--border-gold)] px-3 py-1 text-[var(--text-primary)] font-medium tabular-nums">
                Maks: {formatRupiah(maxPrice)}
              </span>
            )}
            <Link
              href="/search"
              className="ml-1 text-[var(--accent-gold)] hover:underline font-semibold underline underline-offset-4 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A15A]"
            >
              Reset Filter
            </Link>
          </div>
        )}

        {/* 3-Column Bento Property Grid */}
        <div
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          id="results-grid"
        >
          {filteredProperties.length === 0 ? (
            <div
              className="col-span-full rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-gold)] py-14 px-6 text-center space-y-4"
              style={{ boxShadow: "var(--card-shadow)" }}
            >
              <p className="text-[var(--text-secondary)] text-sm sm:text-base max-w-md mx-auto leading-relaxed">
                Belum ada properti yang sesuai dengan lokasi, tipe, dan batas
                harga tersebut. Silakan ubah pilihan pencarian Anda.
              </p>
              <Link
                href="/search"
                className="inline-flex items-center justify-center rounded-full bg-[#C8A15A] hover:bg-[#D9B56F] text-[#070D0C] text-xs font-bold px-6 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A15A]"
              >
                Tampilkan Semua Properti
              </Link>
            </div>
          ) : (
            filteredProperties.map((property, index) => (
              <PropertyCard
                key={property.id}
                property={property}
                delay={Number((index * 0.08).toFixed(2))}
              />
            ))
          )}
        </div>
      </main>
    </div>
  );
}
