import { redirect } from "next/navigation";
import AdminSettingsDashboard from "@/components/admin/AdminSettingsDashboard";
import type { TeamMemberRow } from "@/lib/admin-constants";
import { getCurrentAdminProfile } from "@/lib/admin-auth";
import { getRolePermissions } from "@/lib/rbac";
import { DEFAULT_SITE_SETTINGS } from "@/lib/site-settings";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminTeamPage() {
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

  const permissions = getRolePermissions(profile.role);
  if (!permissions.canAccessSettings) {
    redirect("/admin");
  }

  const usersRes = await supabase
    .from("profiles")
    .select("id, email, full_name, role, is_active, created_at")
    .order("created_at", { ascending: true });

  return (
    <AdminSettingsDashboard
      mode="team"
      currentUserId={profile.id}
      initialUsers={(usersRes.data as TeamMemberRow[] | null) ?? []}
      initialUsersError={usersRes.error?.message ?? null}
      initialSettings={DEFAULT_SITE_SETTINGS}
      initialSettingsError={null}
    />
  );
}
