"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatAdminError } from "@/lib/admin-constants";
import type {
  AnalyticsDailySummaryRow,
  AnalyticsTopPropertyRow,
} from "@/lib/analytics-server";
import { formatDateWIB, formatRupiah } from "@/lib/format";
import type { DbProperty } from "@/lib/properties";
import { createClient } from "@/lib/supabase/client";
import { useAdminActions } from "./AdminShell";
import {
  EditIcon,
  EyeIcon,
  MapPinIcon,
  PlusIcon,
} from "./AdminIcons";

type DateRangeDays = 7 | 30;
type PropertyListTab = "all" | "available" | "sold";

const MONTHS_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

function formatDateKeyShort(dateKey: string): string {
  const parts = dateKey.split("-");
  if (parts.length !== 3) return dateKey;
  const monthIdx = Number(parts[1]) - 1;
  const day = parts[2];
  const monthName = MONTHS_ID[monthIdx] ?? parts[1];
  return `${day} ${monthName}`;
}

function formatCreatedShort(iso: string): string {
  return formatDateWIB(iso);
}

function formatCompactPriceRange(minPrice: number, maxPrice: number): string {
  const toJt = (n: number) => Math.round(n / 1_000_000);
  const toM = (n: number) =>
    (n / 1_000_000_000)
      .toFixed(n % 1_000_000_000 === 0 ? 0 : 1)
      .replace(".", ",");

  if (minPrice <= 0 && maxPrice <= 0) return "Belum ada harga";
  if (minPrice === maxPrice) {
    return minPrice >= 1_000_000_000
      ? `Rp ${toM(minPrice)} M`
      : `Rp ${toJt(minPrice)} Jt`;
  }
  if (minPrice < 1_000_000_000 && maxPrice < 1_000_000_000) {
    return `Rp ${toJt(minPrice)}–${toJt(maxPrice)} Jt`;
  }
  if (minPrice >= 1_000_000_000 && maxPrice >= 1_000_000_000) {
    return `Rp ${toM(minPrice)}–${toM(maxPrice)} M`;
  }
  return `Rp ${toJt(minPrice)} Jt–${toM(maxPrice)} M`;
}

function MiniSparkline({
  values,
  stroke,
}: {
  values: number[];
  stroke: string;
}) {
  const pts = values.length >= 2 ? values : [0, 0, 0, 0];
  const max = Math.max(...pts, 1);
  const min = Math.min(...pts, 0);
  const span = max - min || 1;
  const width = 68;
  const height = 28;
  const pad = 3;

  const pointsAttr = pts
    .map((v, i) => {
      const x = pad + (i / (pts.length - 1)) * (width - pad * 2);
      const y = height - pad - ((v - min) / span) * (height - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <polyline
        points={pointsAttr}
        fill="none"
        stroke={stroke}
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MiniGauge({
  percent,
  stroke,
  track,
}: {
  percent: number;
  stroke: string;
  track: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = 20;
  const halfCircumference = Math.PI * r;
  const dashOffset = halfCircumference * (1 - clamped / 100);

  return (
    <svg
      width="56"
      height="32"
      viewBox="0 0 56 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M 8 28 A 20 20 0 0 1 48 28"
        stroke={track}
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <path
        d="M 8 28 A 20 20 0 0 1 48 28"
        stroke={stroke}
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeDasharray={halfCircumference}
        strokeDashoffset={dashOffset}
      />
    </svg>
  );
}

interface DailyChartPoint {
  dateKey: string;
  label: string;
  PageView: number;
  ViewContent: number;
  Contact: number;
  Lead: number;
}

interface RangeSnapshot {
  dailySummary: AnalyticsDailySummaryRow[];
  topProperties: AnalyticsTopPropertyRow[];
}

interface AdminAnalyticsOverviewProps {
  initialDailySummary: AnalyticsDailySummaryRow[];
  initialTopProperties: AnalyticsTopPropertyRow[];
  initialError: string | null;
  properties: DbProperty[];
  propertiesError: string | null;
}

export default function AdminAnalyticsOverview({
  initialDailySummary,
  initialTopProperties,
  initialError,
  properties,
  propertiesError,
}: AdminAnalyticsOverviewProps) {
  const {
    adminTheme,
    globalSearch,
    newLeadsCount,
    permissions,
    openCreateProperty,
  } = useAdminActions();

  const [rangeDays, setRangeDays] = useState<DateRangeDays>(7);
  const [propertyTab, setPropertyTab] = useState<PropertyListTab>("all");
  const [snapshots, setSnapshots] = useState<
    Partial<Record<DateRangeDays, RangeSnapshot>>
  >({
    7: {
      dailySummary: initialDailySummary,
      topProperties: initialTopProperties,
    },
  });
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError);
  const [analyticsHighlight, setAnalyticsHighlight] = useState(false);
  const requestSeqRef = useRef(0);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Smooth scroll + brief visual ring when user clicks "Analitik" in sidebar
  useEffect(() => {
    let timer: number | undefined;

    const triggerHighlight = () => {
      setAnalyticsHighlight(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setAnalyticsHighlight(false), 1600);
    };

    if (window.location.hash === "#analytics") {
      const el = document.getElementById("analytics");
      if (el) {
        window.requestAnimationFrame(() => {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
          triggerHighlight();
        });
      }
    }

    const handleFocusEvent = () => triggerHighlight();
    const handleHashChange = () => {
      if (window.location.hash === "#analytics") triggerHighlight();
    };
    window.addEventListener("nip-focus-analytics", handleFocusEvent);
    window.addEventListener("hashchange", handleHashChange);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("nip-focus-analytics", handleFocusEvent);
      window.removeEventListener("hashchange", handleHashChange);
    };
  }, []);

  const loadRangeFromRpc = useCallback(async (targetDays: DateRangeDays) => {
    const seq = ++requestSeqRef.current;
    setLoading(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const [dailyRes, topRes] = await Promise.all([
        supabase.rpc("get_analytics_daily_summary", { p_days: targetDays }),
        supabase.rpc("get_top_viewed_properties", {
          p_days: targetDays,
          p_limit: 5,
        }),
      ]);

      if (!isMountedRef.current || requestSeqRef.current !== seq) return;
      if (dailyRes.error) throw dailyRes.error;
      if (topRes.error) throw topRes.error;

      const normalizedDaily: AnalyticsDailySummaryRow[] = (
        Array.isArray(dailyRes.data) ? dailyRes.data : []
      ).map(
        (row: {
          date_key: string;
          page_view: number | string | null;
          view_content: number | string | null;
          contact: number | string | null;
          lead: number | string | null;
        }) => ({
          date_key: String(row.date_key),
          page_view: Number(row.page_view ?? 0) || 0,
          view_content: Number(row.view_content ?? 0) || 0,
          contact: Number(row.contact ?? 0) || 0,
          lead: Number(row.lead ?? 0) || 0,
        })
      );

      const normalizedTop: AnalyticsTopPropertyRow[] = (
        Array.isArray(topRes.data) ? topRes.data : []
      ).map((row: { title: string; views: number | string | null }) => ({
        title: String(row.title),
        views: Number(row.views ?? 0) || 0,
      }));

      setSnapshots((prev) => ({
        ...prev,
        [targetDays]: {
          dailySummary: normalizedDaily,
          topProperties: normalizedTop,
        },
      }));
    } catch (err) {
      if (!isMountedRef.current || requestSeqRef.current !== seq) return;
      setErrorMsg(
        formatAdminError(err, "Gagal memuat data analitik dari Supabase.")
      );
    } finally {
      if (isMountedRef.current && requestSeqRef.current === seq) {
        setLoading(false);
      }
    }
  }, []);

  const handleRangeChange = (nextDays: DateRangeDays) => {
    setRangeDays(nextDays);
    if (!snapshots[nextDays]) {
      void loadRangeFromRpc(nextDays);
    }
  };

  const currentSnapshot = snapshots[rangeDays];

  const { dailySeries, totals, topProperties, avgPageViews } = useMemo(() => {
    const rawDaily = currentSnapshot?.dailySummary ?? [];
    const top = currentSnapshot?.topProperties ?? [];

    const counts = {
      PageView: 0,
      ViewContent: 0,
      Contact: 0,
      Lead: 0,
    };

    const series: DailyChartPoint[] = rawDaily.map((row) => {
      counts.PageView += row.page_view;
      counts.ViewContent += row.view_content;
      counts.Contact += row.contact;
      counts.Lead += row.lead;

      return {
        dateKey: row.date_key,
        label: formatDateKeyShort(row.date_key),
        PageView: row.page_view,
        ViewContent: row.view_content,
        Contact: row.contact,
        Lead: row.lead,
      };
    });

    const avgPv =
      series.length > 0 ? Math.round(counts.PageView / series.length) : 0;

    return {
      dailySeries: series,
      totals: counts,
      topProperties: top,
      avgPageViews: avgPv,
    };
  }, [currentSnapshot]);

  // Property metrics & view-count map
  const {
    availableCount,
    soldCount,
    activePercent,
    priceRangeLabel,
    viewsByTitle,
    filteredProperties,
  } = useMemo(() => {
    let available = 0;
    let sold = 0;
    let minP = Infinity;
    let maxP = 0;

    for (const p of properties) {
      const statusUp = (p.status ?? "DIJUAL").toUpperCase();
      if (statusUp === "TERJUAL") sold += 1;
      else available += 1;

      const priceNum = Number(p.price) || 0;
      if (priceNum > 0) {
        if (priceNum < minP) minP = priceNum;
        if (priceNum > maxP) maxP = priceNum;
      }
    }

    const total = properties.length;
    const pct = total > 0 ? Math.round((available / total) * 100) : 0;
    const rangeLabel =
      minP === Infinity ? "—" : formatCompactPriceRange(minP, maxP);

    const viewMap = new Map<string, number>();
    for (const row of topProperties) {
      viewMap.set(row.title.toLowerCase(), row.views);
    }

    const q = globalSearch.trim().toLowerCase();
    const list = properties.filter((p) => {
      const statusUp = (p.status ?? "DIJUAL").toUpperCase();
      if (propertyTab === "available" && statusUp === "TERJUAL") return false;
      if (propertyTab === "sold" && statusUp !== "TERJUAL") return false;
      if (q) {
        return (
          p.title.toLowerCase().includes(q) ||
          p.location.toLowerCase().includes(q) ||
          (p.type ?? "").toLowerCase().includes(q)
        );
      }
      return true;
    });

    return {
      availableCount: available,
      soldCount: sold,
      activePercent: pct,
      priceRangeLabel: rangeLabel,
      viewsByTitle: viewMap,
      filteredProperties: list,
    };
  }, [properties, topProperties, propertyTab, globalSearch]);

  const maxTopViews = topProperties[0]?.views ?? 1;
  const totalConversions = totals.Contact + totals.Lead;
  const conversionRate =
    totals.PageView > 0
      ? ((totals.Contact / totals.PageView) * 100).toFixed(1)
      : "0.0";

  // Adaptive chart palette matching Light Mode default & Dark Mode toggle
  const isDark = adminTheme === "dark";
  const chartPrimary = isDark ? "#C8A15A" : "#063D36";
  const chartSecondary = isDark ? "#34D399" : "#C8A15A";
  const chartGrid = isDark ? "rgba(255,255,255,0.08)" : "#E5E7EB";
  const chartAxis = isDark ? "rgba(255,255,255,0.55)" : "#64748B";
  const gaugeTrack = isDark ? "rgba(255,255,255,0.12)" : "#E5E7EB";

  const tooltipStyle = {
    backgroundColor: isDark ? "#0B1513" : "#FFFFFF",
    borderColor: isDark ? "rgba(200,161,90,0.35)" : "#E5E7EB",
    borderRadius: "10px",
    fontSize: "12px",
    color: isDark ? "#FFFFFF" : "#0F172A",
    boxShadow: "0 10px 25px rgba(15, 23, 42, 0.12)",
  };

  return (
    <div className="space-y-5">
      {(errorMsg || propertiesError) && (
        <div
          role="alert"
          className="rounded-xl border px-4 py-3 text-xs sm:text-sm font-medium"
          style={{
            backgroundColor: "var(--adm-warn-bg)",
            borderColor: "var(--adm-warn-border)",
            color: "var(--adm-warn-fg)",
          }}
        >
          Catatan data: {errorMsg || propertiesError}
        </div>
      )}

      {/* =================================================================== */}
      {/* ROW 1: 4 Crisp KPI Cards (Reference Aesthetic with Sparkline/Gauge) */}
      {/* =================================================================== */}
      <section
        aria-label="Ringkasan KPI Utama"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        {/* KPI 1: Properti Aktif (Gauge) */}
        <div className="rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] overflow-hidden flex flex-col justify-between">
          <div className="p-4 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[var(--adm-text-muted)]">
                Properti Aktif
              </p>
              <p className="mt-1.5 text-2xl font-sans font-bold tracking-tight tabular-nums text-[var(--adm-text)]">
                {availableCount}
                <span className="text-sm font-medium text-[var(--adm-text-muted)]">
                  {" "}
                  / {properties.length}
                </span>
              </p>
            </div>
            <MiniGauge
              percent={activePercent}
              stroke={chartPrimary}
              track={gaugeTrack}
            />
          </div>
          <div className="px-4 py-2.5 bg-[var(--adm-surface-subtle)] border-t border-[var(--adm-border)] flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-[var(--adm-trend-fg)] tabular-nums truncate">
              {priceRangeLabel}
            </span>
            <Link
              href="/admin/properties"
              prefetch={true}
              className="font-medium text-[var(--adm-text-secondary)] hover:text-[var(--adm-primary)] whitespace-nowrap transition-colors"
            >
              Lihat detail &rarr;
            </Link>
          </div>
        </div>

        {/* KPI 2: Total Pengunjung (Sparkline) */}
        <div className="rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] overflow-hidden flex flex-col justify-between">
          <div className="p-4 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[var(--adm-text-muted)]">
                Pengunjung ({rangeDays}H)
              </p>
              <p className="mt-1.5 text-2xl font-sans font-bold tracking-tight tabular-nums text-[var(--adm-text)]">
                {totals.PageView.toLocaleString("id-ID")}
              </p>
            </div>
            <MiniSparkline
              values={dailySeries.map((d) => d.PageView)}
              stroke={chartPrimary}
            />
          </div>
          <div className="px-4 py-2.5 bg-[var(--adm-surface-subtle)] border-t border-[var(--adm-border)] flex items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1 font-semibold text-[var(--adm-trend-fg)] tabular-nums">
              &#8599; {avgPageViews}/hari
              <span className="font-normal text-[var(--adm-text-muted)]">
                rata-rata
              </span>
            </span>
            <a
              href="#analytics"
              className="font-medium text-[var(--adm-text-secondary)] hover:text-[var(--adm-primary)] whitespace-nowrap transition-colors"
            >
              Lihat detail &rarr;
            </a>
          </div>
        </div>

        {/* KPI 3: Leads Masuk (Sparkline) */}
        <div className="rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] overflow-hidden flex flex-col justify-between">
          <div className="p-4 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[var(--adm-text-muted)]">
                Leads Masuk ({rangeDays}H)
              </p>
              <p className="mt-1.5 text-2xl font-sans font-bold tracking-tight tabular-nums text-[var(--adm-text)]">
                {totals.Lead.toLocaleString("id-ID")}
              </p>
            </div>
            <MiniSparkline
              values={dailySeries.map((d) => d.Lead)}
              stroke={chartSecondary}
            />
          </div>
          <div className="px-4 py-2.5 bg-[var(--adm-surface-subtle)] border-t border-[var(--adm-border)] flex items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1 font-semibold text-[var(--adm-trend-fg)] tabular-nums">
              &#8599; {newLeadsCount} Baru
              <span className="font-normal text-[var(--adm-text-muted)]">
                menunggu
              </span>
            </span>
            <Link
              href="/admin/leads"
              prefetch={true}
              className="font-medium text-[var(--adm-text-secondary)] hover:text-[var(--adm-primary)] whitespace-nowrap transition-colors"
            >
              Lihat detail &rarr;
            </Link>
          </div>
        </div>

        {/* KPI 4: Klik WhatsApp / Kontak (Sparkline) */}
        <div className="rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] overflow-hidden flex flex-col justify-between">
          <div className="p-4 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[var(--adm-text-muted)]">
                Klik WhatsApp ({rangeDays}H)
              </p>
              <p className="mt-1.5 text-2xl font-sans font-bold tracking-tight tabular-nums text-[var(--adm-text)]">
                {totals.Contact.toLocaleString("id-ID")}
              </p>
            </div>
            <MiniSparkline
              values={dailySeries.map((d) => d.Contact)}
              stroke={chartPrimary}
            />
          </div>
          <div className="px-4 py-2.5 bg-[var(--adm-surface-subtle)] border-t border-[var(--adm-border)] flex items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1 font-semibold text-[var(--adm-trend-fg)] tabular-nums">
              &#8599; {conversionRate}%
              <span className="font-normal text-[var(--adm-text-muted)]">
                rasio klik
              </span>
            </span>
            <Link
              href="/admin/leads?status=Baru"
              prefetch={true}
              className="font-medium text-[var(--adm-text-secondary)] hover:text-[var(--adm-primary)] whitespace-nowrap transition-colors"
            >
              Lihat detail &rarr;
            </Link>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* ROW 2: Dual Analytics Charts Side-by-Side (AreaChart + BarChart)    */}
      {/* =================================================================== */}
      <section
        id="analytics"
        aria-label="Grafik Trafik dan Konversi"
        className={`grid grid-cols-1 xl:grid-cols-12 gap-4 scroll-mt-20 rounded-2xl transition-shadow duration-300 ${
          analyticsHighlight ? "ring-2 ring-[#C8A15A]/55 ring-offset-4 ring-offset-[var(--adm-bg)]" : ""
        }`}
      >
        {/* Left Chart: Area/Line Traffic Trend with Dashed Average Line */}
        <div className="xl:col-span-7 rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] p-5 flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <p className="text-xs font-medium text-[var(--adm-text-muted)]">
                Tren Trafik &amp; Minat Properti
              </p>
              <div className="mt-1 flex items-baseline gap-3">
                <span className="text-2xl font-sans font-bold tabular-nums text-[var(--adm-text)]">
                  {totals.PageView.toLocaleString("id-ID")}
                </span>
                <span className="text-xs text-[var(--adm-text-muted)]">
                  kunjungan &bull; {totals.ViewContent} lihat detail
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="hidden sm:flex items-center gap-3 text-[11px] text-[var(--adm-text-muted)] mr-1">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: chartPrimary }}
                  />
                  Pengunjung
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: chartSecondary }}
                  />
                  Lihat Unit
                </span>
              </div>

              <div
                role="group"
                aria-label="Filter rentang hari"
                className="inline-flex rounded-lg border border-[var(--adm-border)] bg-[var(--adm-surface-subtle)] p-0.5"
              >
                {([7, 30] as const).map((days) => (
                  <button
                    key={days}
                    type="button"
                    disabled={loading}
                    onClick={() => handleRangeChange(days)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                      rangeDays === days
                        ? "bg-[var(--adm-surface)] text-[var(--adm-text)] shadow-xs"
                        : "text-[var(--adm-text-muted)] hover:text-[var(--adm-text)]"
                    }`}
                  >
                    {days} Hari
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={dailySeries}
                margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="admPvGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="5%"
                      stopColor={chartPrimary}
                      stopOpacity={0.14}
                    />
                    <stop
                      offset="95%"
                      stopColor={chartPrimary}
                      stopOpacity={0}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke={chartGrid}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: chartAxis, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: chartAxis, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip contentStyle={tooltipStyle} />
                {avgPageViews > 0 && (
                  <ReferenceLine
                    y={avgPageViews}
                    stroke={chartAxis}
                    strokeDasharray="4 4"
                    strokeOpacity={0.55}
                    label={{
                      value: `Rata-rata (${avgPageViews})`,
                      position: "insideTopLeft",
                      fill: chartAxis,
                      fontSize: 10,
                    }}
                  />
                )}
                <Area
                  type="monotone"
                  dataKey="PageView"
                  name="Pengunjung"
                  stroke={chartPrimary}
                  strokeWidth={2}
                  fill="url(#admPvGrad)"
                  dot={false}
                  activeDot={{ r: 4, fill: chartPrimary }}
                />
                <Area
                  type="monotone"
                  dataKey="ViewContent"
                  name="Lihat Properti"
                  stroke={chartSecondary}
                  strokeWidth={1.75}
                  fill="none"
                  dot={false}
                  activeDot={{ r: 4, fill: chartSecondary }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right Chart: Dual Bar Chart (WhatsApp Clicks & Leads) */}
        <div className="xl:col-span-5 rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] p-5 flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <p className="text-xs font-medium text-[var(--adm-text-muted)]">
                Konversi Harian (WA &amp; Leads)
              </p>
              <div className="mt-1 flex items-baseline gap-2.5">
                <span className="text-2xl font-sans font-bold tabular-nums text-[var(--adm-text)]">
                  {totalConversions.toLocaleString("id-ID")}
                </span>
                <span className="text-xs text-[var(--adm-text-muted)]">
                  interaksi ({rangeDays} hari)
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 text-[11px] text-[var(--adm-text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: chartPrimary }}
                />
                Klik WA
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: chartSecondary }}
                />
                Leads
              </span>
            </div>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={dailySeries}
                margin={{ top: 8, right: 6, left: -24, bottom: 0 }}
                barGap={3}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke={chartGrid}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: chartAxis, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: chartAxis, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar
                  dataKey="Contact"
                  name="Klik WA"
                  fill={chartPrimary}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={14}
                />
                <Bar
                  dataKey="Lead"
                  name="Leads"
                  fill={chartSecondary}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={14}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* ROW 3: 70/30 Split — Properti Aktif (Left) + Terpopuler (Right)     */}
      {/* =================================================================== */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT (~70% -> 8/12): Active Properties List ("Active advertisements" style) */}
        <div className="xl:col-span-8 rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] overflow-hidden">
          <div className="p-5 pb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--adm-border)]">
            <div className="space-y-2.5">
              <h2 className="font-sans text-base sm:text-lg font-bold text-[var(--adm-text)]">
                Properti Aktif
              </h2>

              <div
                role="tablist"
                aria-label="Filter status properti"
                className="inline-flex items-center gap-1"
              >
                {(
                  [
                    { id: "all", label: "Semua", count: properties.length },
                    { id: "available", label: "Dijual", count: availableCount },
                    { id: "sold", label: "Terjual", count: soldCount },
                  ] as const
                ).map((tab) => {
                  const active = propertyTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setPropertyTab(tab.id)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? "bg-[var(--adm-surface-subtle)] text-[var(--adm-text)] font-semibold border border-[var(--adm-border)]"
                          : "text-[var(--adm-text-muted)] hover:text-[var(--adm-text)] border border-transparent"
                      }`}
                    >
                      {tab.label}{" "}
                      <span className="tabular-nums opacity-70 ml-0.5">
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {permissions.canManageProperties && (
                <button
                  type="button"
                  onClick={openCreateProperty}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[var(--adm-primary)] hover:bg-[var(--adm-primary-hover)] text-[var(--adm-primary-fg)] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <PlusIcon className="w-3.5 h-3.5" />
                  <span>Baru</span>
                </button>
              )}
            </div>
          </div>

          {filteredProperties.length === 0 ? (
            <div className="p-10 text-center text-sm text-[var(--adm-text-muted)]">
              Tidak ada properti yang sesuai dengan filter atau pencarian Anda.
            </div>
          ) : (
            <div className="divide-y divide-[var(--adm-border)]">
              {filteredProperties.slice(0, 6).map((property) => {
                const statusUp = (property.status ?? "DIJUAL").toUpperCase();
                const isSold = statusUp === "TERJUAL";
                const thumb =
                  property.images?.[0] ||
                  "/images/Cluster-Sukamukti-Islamic-type45/Tampak-Depan-Rumah.png";
                const photoCount = property.images?.length ?? 0;
                const matchedViews =
                  viewsByTitle.get(property.title.toLowerCase()) ?? 0;

                return (
                  <div
                    key={property.id}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[var(--adm-surface-subtle)]/70 transition-colors"
                  >
                    {/* Thumbnail + Price/Title/Specs */}
                    <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                      <div className="relative w-24 h-16 sm:w-28 sm:h-[72px] rounded-lg overflow-hidden bg-[var(--adm-surface-subtle)] border border-[var(--adm-border)] shrink-0">
                        <Image
                          src={thumb}
                          alt={property.title}
                          fill
                          loading="lazy"
                          decoding="async"
                          sizes="112px"
                          className="object-cover"
                        />
                        {photoCount > 0 && (
                          <span className="absolute bottom-1 left-1 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-white">
                            {photoCount}
                          </span>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="text-sm sm:text-base font-bold tabular-nums text-[var(--adm-text)] leading-tight">
                          {formatRupiah(Number(property.price) || 0)}
                        </p>
                        <p className="mt-0.5 text-xs font-semibold text-[var(--adm-heading)] truncate">
                          {property.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[var(--adm-text-muted)]">
                          <span>
                            {property.bedrooms ?? 2} KT &bull;{" "}
                            {property.bathrooms ?? 1} KM &bull;{" "}
                            {property.land_area ?? 60} m&sup2;
                          </span>
                          <span className="inline-flex items-center gap-1 truncate max-w-[180px]">
                            <MapPinIcon className="w-3 h-3 shrink-0 text-[var(--adm-gold)]" />
                            <span className="truncate">{property.location}</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Status + Views + Quick Edit */}
                    <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[var(--adm-border)]">
                      <div className="text-left sm:text-right">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                            isSold
                              ? "text-[var(--adm-text-muted)]"
                              : "text-[var(--adm-trend-fg)]"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isSold ? "bg-slate-400" : "bg-emerald-500"
                            }`}
                          />
                          {isSold ? "Terjual" : "Aktif · Dijual"}
                        </span>
                        <div className="mt-0.5 flex items-center sm:justify-end gap-2 text-[11px] text-[var(--adm-text-muted)] tabular-nums">
                          <span>{formatCreatedShort(property.created_at)}</span>
                          {matchedViews > 0 && (
                            <span className="inline-flex items-center gap-1 font-medium text-[var(--adm-text-secondary)]">
                              <EyeIcon className="w-3 h-3" />
                              {matchedViews}
                            </span>
                          )}
                        </div>
                      </div>

                      <Link
                        href={`/admin/properties?edit=${property.id}`}
                        prefetch={true}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[var(--adm-border)] bg-[var(--adm-surface)] hover:bg-[var(--adm-surface-hover)] hover:border-[var(--adm-border-strong)] text-xs font-semibold text-[var(--adm-text-secondary)] hover:text-[var(--adm-text)] transition-colors"
                      >
                        <EditIcon className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="px-5 py-3 bg-[var(--adm-surface-subtle)] border-t border-[var(--adm-border)] flex items-center justify-between text-xs">
            <span className="text-[var(--adm-text-muted)] tabular-nums">
              Menampilkan {Math.min(filteredProperties.length, 6)} dari{" "}
              {filteredProperties.length} properti
            </span>
            <Link
              href="/admin/properties"
              prefetch={true}
              className="font-semibold text-[var(--adm-primary)] hover:underline"
            >
              Kelola Semua Properti &rarr;
            </Link>
          </div>
        </div>

        {/* RIGHT (~30% -> 4/12): Top Popular Properties ("Realtor efficiency" style) */}
        <div className="xl:col-span-4 rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-sans text-base font-bold text-[var(--adm-text)]">
                Properti Terpopuler
              </h2>
              <p className="text-[11px] text-[var(--adm-text-muted)] mt-0.5">
                Berdasarkan tayangan detail ({rangeDays} hari)
              </p>
            </div>
            <span className="px-2 py-0.5 rounded-md border border-[var(--adm-border)] bg-[var(--adm-surface-subtle)] text-[11px] font-semibold text-[var(--adm-text-secondary)]">
              Top 5
            </span>
          </div>

          {topProperties.length === 0 ? (
            <div className="rounded-lg bg-[var(--adm-surface-subtle)] border border-dashed border-[var(--adm-border)] p-6 text-center text-xs text-[var(--adm-text-muted)]">
              Belum ada data tayangan properti pada periode {rangeDays} hari
              terakhir.
            </div>
          ) : (
            <div className="space-y-4 pt-1">
              {topProperties.map((item, idx) => {
                const widthPct = Math.max(
                  10,
                  Math.round((item.views / maxTopViews) * 100)
                );

                return (
                  <div key={`${item.title}-${idx}`} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-full text-[11px] font-bold tabular-nums flex items-center justify-center shrink-0 ${
                            idx === 0
                              ? "bg-[var(--adm-primary)] text-[var(--adm-primary-fg)]"
                              : "bg-[var(--adm-surface-subtle)] border border-[var(--adm-border)] text-[var(--adm-text-secondary)]"
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <span className="text-xs font-semibold text-[var(--adm-text)] truncate">
                          {item.title}
                        </span>
                      </div>
                      <span className="text-xs font-bold tabular-nums text-[var(--adm-text)] shrink-0">
                        {item.views.toLocaleString("id-ID")}
                      </span>
                    </div>

                    <div className="h-1.5 w-full rounded-full bg-[var(--adm-skeleton-soft)] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-[width] duration-300"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor:
                            idx === 0 ? chartPrimary : chartSecondary,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-3 border-t border-[var(--adm-border)] flex items-center justify-between text-[11px] text-[var(--adm-text-muted)]">
            <span>Total Lihat Unit</span>
            <span className="font-bold tabular-nums text-[var(--adm-text)]">
              {totals.ViewContent.toLocaleString("id-ID")} tayangan
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
