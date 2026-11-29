import { redirect } from "next/navigation";
import AdminDashboard from "@/components/admin/AdminDashboard";
import { normalizePropertyStatusFilter } from "@/lib/admin-constants";
import { getCurrentAdminProfile } from "@/lib/admin-auth";
import type { DbProperty } from "@/lib/properties";
import { getRolePermissions } from "@/lib/rbac";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const ADMIN_PROPERTY_COLUMNS =
  "id, slug, title, location, price, type, status, bedrooms, bathrooms, land_area, building_area, description, features, images, is_featured, created_at";

interface AdminPropertiesPageProps {
  searchParams: Promise<{
    new?: string | string[];
    status?: string | string[];
    edit?: string | string[];
    q?: string | string[];
  }>;
}

function getSingle(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function AdminPropertiesPage({
  searchParams,
}: AdminPropertiesPageProps) {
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
  const openNew = getSingle(params.new) === "1";
  const initialStatusFilter = normalizePropertyStatusFilter(
    getSingle(params.status)
  );
  const initialEditId = getSingle(params.edit) || undefined;
  const initialSearchQuery = getSingle(params.q);

  const { data, error } = await supabase
    .from("properties")
    .select(ADMIN_PROPERTY_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(200);

  return (
    <AdminDashboard
      key={`${initialStatusFilter}|${initialEditId ?? ""}|${initialSearchQuery}|${openNew ? "1" : "0"}`}
      initialProperties={(data as DbProperty[] | null) ?? []}
      initialError={error?.message ?? null}
      showKpiCards={true}
      autoOpenCreate={openNew && permissions.canManageProperties}
      initialStatusFilter={initialStatusFilter}
      initialEditId={initialEditId}
      initialSearchQuery={initialSearchQuery}
    />
  );
}
