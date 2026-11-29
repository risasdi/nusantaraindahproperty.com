import { redirect } from "next/navigation";
import AdminSettingsDashboard from "@/components/admin/AdminSettingsDashboard";
import type { SiteSettingsData } from "@/lib/admin-constants";
import { getCurrentAdminProfile } from "@/lib/admin-auth";
import { getRolePermissions } from "@/lib/rbac";
import { DEFAULT_SITE_SETTINGS } from "@/lib/site-settings";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const ADMIN_SETTINGS_COLUMNS =
  "id, company_name, whatsapp_number, office_address, operating_hours, kpr_interest_rate, instagram_url, tiktok_url, facebook_url, ai_knowledge";

interface AdminSettingsPageProps {
  searchParams: Promise<{ tab?: string | string[] }>;
}

function getSingle(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function AdminSettingsPage({
  searchParams,
}: AdminSettingsPageProps) {
  const [profile, params, supabase] = await Promise.all([
    getCurrentAdminProfile(),
    searchParams,
    createClient(),
  ]);

  if (!profile) {
    redirect("/admin/login");
  }

  if (profile.is_active === false) {
    redirect("/admin/login?error=inactive");
  }

  const permissions = getRolePermissions(profile.role);
  if (!permissions.canAccessSettings) {
    redirect("/admin");
  }

  // Redirect legacy ?tab=team deep links to the dedicated /admin/team page
  if (getSingle(params.tab).trim().toLowerCase() === "team") {
    redirect("/admin/team");
  }

  const settingsRes = await supabase
    .from("site_settings")
    .select(ADMIN_SETTINGS_COLUMNS)
    .eq("id", 1)
    .maybeSingle();

  const rawSettings = settingsRes.data as Partial<SiteSettingsData> | null;
  const initialSettings: SiteSettingsData = {
    id: 1,
    company_name:
      rawSettings?.company_name ?? DEFAULT_SITE_SETTINGS.company_name,
    whatsapp_number:
      rawSettings?.whatsapp_number ?? DEFAULT_SITE_SETTINGS.whatsapp_number,
    office_address:
      rawSettings?.office_address ?? DEFAULT_SITE_SETTINGS.office_address,
    operating_hours:
      rawSettings?.operating_hours ?? DEFAULT_SITE_SETTINGS.operating_hours,
    kpr_interest_rate:
      rawSettings?.kpr_interest_rate !== undefined &&
      rawSettings?.kpr_interest_rate !== null
        ? Number(rawSettings.kpr_interest_rate)
        : DEFAULT_SITE_SETTINGS.kpr_interest_rate,
    instagram_url:
      rawSettings?.instagram_url !== undefined &&
      rawSettings?.instagram_url !== null
        ? rawSettings.instagram_url
        : DEFAULT_SITE_SETTINGS.instagram_url,
    tiktok_url:
      rawSettings?.tiktok_url !== undefined && rawSettings?.tiktok_url !== null
        ? rawSettings.tiktok_url
        : DEFAULT_SITE_SETTINGS.tiktok_url,
    facebook_url:
      rawSettings?.facebook_url !== undefined &&
      rawSettings?.facebook_url !== null
        ? rawSettings.facebook_url
        : DEFAULT_SITE_SETTINGS.facebook_url,
    ai_knowledge:
      rawSettings?.ai_knowledge !== undefined &&
      rawSettings?.ai_knowledge !== null
        ? rawSettings.ai_knowledge
        : (DEFAULT_SITE_SETTINGS.ai_knowledge ?? ""),
  };

  return (
    <AdminSettingsDashboard
      mode="website"
      currentUserId={profile.id}
      initialUsers={[]}
      initialUsersError={null}
      initialSettings={initialSettings}
      initialSettingsError={settingsRes.error?.message ?? null}
    />
  );
}
