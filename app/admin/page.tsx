import { redirect } from "next/navigation";
import AdminAnalyticsOverview from "@/components/admin/AdminAnalyticsOverview";
import { getCurrentAdminProfile } from "@/lib/admin-auth";
import { getAdminAnalyticsOverviewData } from "@/lib/analytics-server";
import type { DbProperty } from "@/lib/properties";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const ADMIN_PROPERTY_COLUMNS =
  "id, slug, title, location, price, type, status, bedrooms, bathrooms, land_area, building_area, description, features, images, is_featured, created_at";

export default async function AdminPage() {
  const [profile, supabase] = await Promise.all([
    getCurrentAdminProfile(),
    createClient(),
  ]);

  if (!profile) {
    redirect("/admin/login");
  }

  if (profile.is_active === false) {
    redirect("/admin/login?error=inactive");
  }

  const [propertiesRes, analyticsData] = await Promise.all([
    supabase
      .from("properties")
      .select(ADMIN_PROPERTY_COLUMNS)
      .order("created_at", { ascending: false })
      .limit(200),
    getAdminAnalyticsOverviewData(7),
  ]);

  return (
    <AdminAnalyticsOverview
      initialDailySummary={analyticsData.dailySummary}
      initialTopProperties={analyticsData.topProperties}
      initialError={analyticsData.error}
      properties={(propertiesRes.data as DbProperty[] | null) ?? []}
      propertiesError={propertiesRes.error?.message ?? null}
    />
  );
}
