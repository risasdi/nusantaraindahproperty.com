import type { Metadata } from "next";
import type { ReactNode } from "react";
import AdminShell from "@/components/admin/AdminShell";
import type { AdminNotificationCounts } from "@/lib/admin-constants";
import { getCurrentAdminProfile } from "@/lib/admin-auth";
import { getRolePermissions } from "@/lib/rbac";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Admin Dashboard | Nusantara Indah Property",
  description: "Panel manajemen properti PT Nusantara Indah Property.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const [profile, supabase] = await Promise.all([
    getCurrentAdminProfile(),
    createClient(),
  ]);

  let newLeads = 0;

  if (profile && profile.is_active !== false) {
    try {
      const permissions = getRolePermissions(profile.role);
      let countQuery = supabase
        .from("leads")
        .select("id", { count: "exact", head: true })
        .eq("status", "Baru");

      if (permissions.ownLeadsOnly) {
        countQuery = countQuery.eq("assigned_to", profile.id);
      }

      const { count } = await countQuery;
      newLeads = count ?? 0;
    } catch {
      newLeads = 0;
    }
  }

  const notificationCounts: AdminNotificationCounts = {
    newLeads,
  };

  return (
    <AdminShell profile={profile} notificationCounts={notificationCounts}>
      {children}
    </AdminShell>
  );
}
