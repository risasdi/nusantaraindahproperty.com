import { redirect } from "next/navigation";
import AdminLeadsDashboard from "@/components/admin/AdminLeadsDashboard";
import { isValidLeadStatus, type DbLead } from "@/lib/admin-constants";
import { getCurrentAdminProfile } from "@/lib/admin-auth";
import { getRolePermissions } from "@/lib/rbac";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const ADMIN_LEAD_COLUMNS =
  "id, name, whatsapp, property_id, property_title, message, source, status, assigned_to, created_at";

interface AdminLeadsPageProps {
  searchParams: Promise<{
    status?: string | string[];
    view?: string | string[];
  }>;
}

function getSingle(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function AdminLeadsPage({
  searchParams,
}: AdminLeadsPageProps) {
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

  const rawView = getSingle(params.view).trim().toLowerCase();
  const viewMode = rawView === "inbox" ? "inbox" : "all";
  const rawStatus = getSingle(params.status);
  const initialStatusFilter = isValidLeadStatus(rawStatus)
    ? rawStatus
    : viewMode === "inbox"
      ? "Baru"
      : "all";

  const permissions = getRolePermissions(profile.role);

  let query = supabase
    .from("leads")
    .select(ADMIN_LEAD_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(500);

  if (permissions.ownLeadsOnly) {
    query = query.eq("assigned_to", profile.id);
  }

  const { data, error } = await query;
  const leads = (data as DbLead[] | null) ?? [];

  return (
    <AdminLeadsDashboard
      key={`${viewMode}:${initialStatusFilter}`}
      initialLeads={leads}
      initialError={error?.message ?? null}
      initialStatusFilter={initialStatusFilter}
      viewMode={viewMode}
    />
  );
}
