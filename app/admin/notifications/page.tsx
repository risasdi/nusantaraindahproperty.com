import { redirect } from "next/navigation";
import AdminNotificationsPanel from "@/components/admin/AdminNotificationsPanel";
import type { DbLead } from "@/lib/admin-constants";
import { getCurrentAdminProfile } from "@/lib/admin-auth";
import { getRolePermissions } from "@/lib/rbac";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const NOTIFICATION_LEAD_COLUMNS =
  "id, name, whatsapp, property_id, property_title, message, source, status, assigned_to, created_at";

export default async function AdminNotificationsPage() {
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

  let query = supabase
    .from("leads")
    .select(NOTIFICATION_LEAD_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(500);

  if (permissions.ownLeadsOnly) {
    query = query.eq("assigned_to", profile.id);
  }

  const { data, error } = await query;
  const leads = (data as DbLead[] | null) ?? [];

  return (
    <AdminNotificationsPanel
      initialLeads={leads}
      initialError={error?.message ?? null}
    />
  );
}
