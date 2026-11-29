import { createClient } from "@/lib/supabase/server";

export interface AnalyticsDailySummaryRow {
  date_key: string;
  page_view: number;
  view_content: number;
  contact: number;
  lead: number;
}

export interface AnalyticsTopPropertyRow {
  title: string;
  views: number;
}

interface RawDailySummaryRow {
  date_key: string;
  page_view: number | string | null;
  view_content: number | string | null;
  contact: number | string | null;
  lead: number | string | null;
}

interface RawTopPropertyRow {
  title: string;
  views: number | string | null;
}

export function normalizeDailySummaryRows(
  rows: RawDailySummaryRow[] | null | undefined
): AnalyticsDailySummaryRow[] {
  if (!Array.isArray(rows)) return [];
  return rows.map((row) => ({
    date_key: String(row.date_key),
    page_view: Number(row.page_view ?? 0) || 0,
    view_content: Number(row.view_content ?? 0) || 0,
    contact: Number(row.contact ?? 0) || 0,
    lead: Number(row.lead ?? 0) || 0,
  }));
}

export function normalizeTopPropertyRows(
  rows: RawTopPropertyRow[] | null | undefined
): AnalyticsTopPropertyRow[] {
  if (!Array.isArray(rows)) return [];
  return rows.map((row) => ({
    title: String(row.title),
    views: Number(row.views ?? 0) || 0,
  }));
}

export async function getAdminAnalyticsOverviewData(days: 7 | 30 = 7): Promise<{
  dailySummary: AnalyticsDailySummaryRow[];
  topProperties: AnalyticsTopPropertyRow[];
  error: string | null;
}> {
  try {
    const supabase = await createClient();

    const [dailyRes, topRes] = await Promise.all([
      supabase.rpc("get_analytics_daily_summary", { p_days: days }),
      supabase.rpc("get_top_viewed_properties", { p_days: days, p_limit: 5 }),
    ]);

    const combinedError =
      dailyRes.error?.message || topRes.error?.message || null;

    return {
      dailySummary: normalizeDailySummaryRows(
        dailyRes.data as RawDailySummaryRow[] | null
      ),
      topProperties: normalizeTopPropertyRows(
        topRes.data as RawTopPropertyRow[] | null
      ),
      error: combinedError,
    };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Gagal memuat ringkasan analitik dari Supabase.";
    return {
      dailySummary: [],
      topProperties: [],
      error: message,
    };
  }
}
