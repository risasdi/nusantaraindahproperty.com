import { cache } from "react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { isKnownAdminRole, type UserProfile } from "@/lib/rbac";

interface RawProfileRow {
  id: string;
  email: string | null;
  full_name: string | null;
  role: string | null;
  is_active: boolean | null;
}

export const getCurrentAdminProfile = cache(
  async (): Promise<UserProfile | null> => {
    if (!isSupabaseConfigured()) return null;

    try {
      const supabase = await createClient();
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) return null;

      const { data, error: profileError } = await supabase
        .from("profiles")
        .select("id, email, full_name, role, is_active")
        .eq("id", user.id)
        .maybeSingle();

      const row = data as RawProfileRow | null;

      // Fail-closed: if profiles query fails, row is missing, is_active !== true,
      // or role is unknown, mark profile inactive so routes force sign-out via /admin/login?error=inactive.
      if (
        profileError ||
        !row ||
        row.is_active !== true ||
        !isKnownAdminRole(row.role)
      ) {
        return {
          id: user.id,
          email: row?.email ?? user.email ?? "",
          full_name: row?.full_name ?? null,
          role: "marketing",
          is_active: false,
        };
      }

      return {
        id: user.id,
        email: row.email ?? user.email ?? "",
        full_name: row.full_name ?? null,
        role: row.role,
        is_active: true,
      };
    } catch {
      return null;
    }
  }
);
