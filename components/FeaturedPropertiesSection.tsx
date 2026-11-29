import FadeUp from "./FadeUp";
import PropertyCard, { type PropertySummary } from "./PropertyCard";
import PropertySearchBar from "./PropertySearchBar";
import { FEATURED_PROPERTIES, PROPERTY_TYPE_OPTIONS } from "@/data/properties";

interface FeaturedPropertiesSectionProps {
  properties?: PropertySummary[];
  typeOptions?: readonly string[];
}

export default function FeaturedPropertiesSection({
  properties = FEATURED_PROPERTIES,
  typeOptions = PROPERTY_TYPE_OPTIONS,
}: FeaturedPropertiesSectionProps) {
  return (
    <section
      id="catalog"
      className="relative overflow-hidden bg-[var(--bg-page)] py-20 sm:py-24 scroll-mt-24"
    >
      {/* Subtle Horizontal Section Divider */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-[#C8A15A]/30 to-transparent"
      />

      {/* Ambient Emerald + Gold Glow behind the Portfolio Grid (zero-blur radial gradient) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[44%] left-1/2 -translate-x-1/2 -translate-y-1/2 h-[600px] w-[min(96vw,1120px)] rounded-full"
        style={{
          background:
            "radial-gradient(closest-side, var(--glow-gold), var(--glow-emerald) 48%, transparent 74%)",
        }}
      />

      <div className="relative z-10 mx-auto max-w-[1280px] px-5 sm:px-8">
        {/* Portfolio Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--accent-gold)] mb-2">
              Koleksi Unggulan
            </span>
            <FadeUp
              as="h2"
              className="font-sans text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-[var(--text-heading)] leading-tight text-balance"
            >
              Eksplorasi{" "}
              <span className="font-normal italic text-[var(--accent-gold)]">
                Portofolio
              </span>
            </FadeUp>
          </div>

          <p className="text-xs sm:text-sm text-[var(--text-muted)] font-medium tabular-nums">
            {properties.length} properti pilihan tersedia
          </p>
        </div>

        {/* Adaptive Pill Search Bar */}
        <div className="mb-10">
          <PropertySearchBar typeOptions={typeOptions} />
        </div>

        {/* 3-Column Bento Property Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {properties.map((property, index) => (
            <PropertyCard
              key={property.id}
              property={property}
              delay={Number(((index + 1) * 0.08).toFixed(2))}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
