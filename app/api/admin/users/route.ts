import { NextResponse } from "next/server";
import { formatAdminError } from "@/lib/admin-constants";
import {
  checkRateLimit,
  getClientIp,
  isAllowedPublicOrigin,
  readBoundedJson,
} from "@/lib/rate-limit";
import { ADMIN_ROLES, type AdminRole } from "@/lib/rbac";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const VALID_ROLES = new Set<string>(ADMIN_ROLES);
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const MAX_BODY_BYTES = 16 * 1024; // 16 KB
const MUTATION_RATE_LIMIT_MAX = 30;
const MUTATION_RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
const BAN_DURATION_INACTIVE = "876000h"; // ~100 years

async function requireSuperAdmin(): Promise<
  | { ok: true; userId: string }
  | { ok: false; response: NextResponse }
> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Unauthorized. Silakan login terlebih dahulu." },
        { status: 401 }
      ),
    };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (
    profileError ||
    !profile ||
    profile.is_active !== true ||
    profile.role !== "super_admin"
  ) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Forbidden. Hanya Super Admin aktif yang memiliki akses." },
        { status: 403 }
      ),
    };
  }

  return { ok: true, userId: user.id };
}

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit("admin-users-read", ip, 60, 60_000);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan. Coba lagi sebentar lagi." },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      }
    );
  }

  const authCheck = await requireSuperAdmin();
  if (!authCheck.ok) return authCheck.response;

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("profiles")
      .select("id, email, full_name, role, is_active, created_at")
      .order("created_at", { ascending: true })
      .limit(200);

    if (error) {
      console.error("GET /api/admin/users query error:", error.message);
      return NextResponse.json(
        { error: formatAdminError(error, "Gagal memuat daftar user.") },
        { status: 400 }
      );
    }

    return NextResponse.json({ users: data ?? [] });
  } catch (err) {
    console.error("GET /api/admin/users unexpected error:", err);
    return NextResponse.json(
      { error: "Gagal memuat daftar user." },
      { status: 500 }
    );
  }
}

interface CreateUserBody {
  full_name?: unknown;
  email?: unknown;
  password?: unknown;
  role?: unknown;
}

export async function POST(request: Request) {
  if (!isAllowedPublicOrigin(request)) {
    console.error("POST /api/admin/users blocked by Origin check:", {
      origin: request.headers.get("origin"),
      host: request.headers.get("host"),
      forwardedHost: request.headers.get("x-forwarded-host"),
    });
    return NextResponse.json(
      { error: "Permintaan tidak diizinkan." },
      { status: 403 }
    );
  }

  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(
    "admin-users-mutate",
    ip,
    MUTATION_RATE_LIMIT_MAX,
    MUTATION_RATE_LIMIT_WINDOW_MS
  );
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak perubahan dalam waktu singkat. Coba lagi nanti." },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      }
    );
  }

  const authCheck = await requireSuperAdmin();
  if (!authCheck.ok) return authCheck.response;

  const parsed = await readBoundedJson<CreateUserBody>(request, MAX_BODY_BYTES);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: parsed.error },
      { status: parsed.status }
    );
  }

  try {
    const body = parsed.data;
    const fullName =
      typeof body.full_name === "string" ? body.full_name.trim() : "";
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const role = (
      typeof body.role === "string" ? body.role.trim() : "sales"
    ) as AdminRole;

    if (!fullName || fullName.length > 120) {
      return NextResponse.json(
        { error: "Nama lengkap wajib diisi (maksimal 120 karakter)." },
        { status: 400 }
      );
    }

    if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) {
      return NextResponse.json(
        { error: "Format alamat email tidak valid." },
        { status: 400 }
      );
    }

    if (password.length < 8 || password.length > 128) {
      return NextResponse.json(
        { error: "Password harus terdiri dari 8 hingga 128 karakter." },
        { status: 400 }
      );
    }

    if (!VALID_ROLES.has(role)) {
      return NextResponse.json(
        { error: "Role tidak valid." },
        { status: 400 }
      );
    }

    const adminClient = createAdminClient();
    const { data: created, error: createError } =
      await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          role,
        },
      });

    if (createError || !created.user) {
      console.error(
        "POST /api/admin/users auth.createUser error:",
        createError?.message
      );
      return NextResponse.json(
        {
          error: formatAdminError(createError, "Gagal membuat akun baru."),
        },
        { status: 400 }
      );
    }

    const newUserId = created.user.id;
    const sessionClient = await createClient();
    let profileRow = null;

    const { data: upsertedBySession, error: sessionUpsertError } =
      await sessionClient
        .from("profiles")
        .upsert(
          {
            id: newUserId,
            email,
            full_name: fullName,
            role,
            is_active: true,
          },
          { onConflict: "id" }
        )
        .select("id, email, full_name, role, is_active, created_at")
        .single();

    if (!sessionUpsertError && upsertedBySession) {
      profileRow = upsertedBySession;
    } else {
      const { data: upsertedByAdmin, error: adminUpsertError } =
        await adminClient
          .from("profiles")
          .upsert(
            {
              id: newUserId,
              email,
              full_name: fullName,
              role,
              is_active: true,
            },
            { onConflict: "id" }
          )
          .select("id, email, full_name, role, is_active, created_at")
          .single();

      if (adminUpsertError) {
        console.error(
          "POST /api/admin/users profile upsert failed, rolling back auth user:",
          adminUpsertError.message
        );
        // Rollback orphan auth.users record so email is not permanently stuck
        try {
          await adminClient.auth.admin.deleteUser(newUserId);
        } catch (rollbackErr) {
          console.error(
            "POST /api/admin/users rollback deleteUser failed:",
            rollbackErr
          );
        }

        return NextResponse.json(
          {
            error:
              "Gagal menyimpan profil akun baru. Perubahan telah dibatalkan, silakan coba lagi.",
          },
          { status: 500 }
        );
      }
      profileRow = upsertedByAdmin;
    }

    return NextResponse.json({ user: profileRow }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/users unexpected error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat membuat akun." },
      { status: 500 }
    );
  }
}

interface UpdateUserBody {
  id?: unknown;
  full_name?: unknown;
  email?: unknown;
  password?: unknown;
  role?: unknown;
  is_active?: unknown;
}

export async function PATCH(request: Request) {
  if (!isAllowedPublicOrigin(request)) {
    console.error("PATCH /api/admin/users blocked by Origin check:", {
      origin: request.headers.get("origin"),
      host: request.headers.get("host"),
      forwardedHost: request.headers.get("x-forwarded-host"),
    });
    return NextResponse.json(
      { error: "Permintaan tidak diizinkan." },
      { status: 403 }
    );
  }

  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(
    "admin-users-mutate",
    ip,
    MUTATION_RATE_LIMIT_MAX,
    MUTATION_RATE_LIMIT_WINDOW_MS
  );
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak perubahan dalam waktu singkat. Coba lagi nanti." },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      }
    );
  }

  const authCheck = await requireSuperAdmin();
  if (!authCheck.ok) return authCheck.response;

  const parsed = await readBoundedJson<UpdateUserBody>(request, MAX_BODY_BYTES);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: parsed.error },
      { status: parsed.status }
    );
  }

  try {
    const body = parsed.data;
    const targetId = typeof body.id === "string" ? body.id.trim() : "";

    if (!targetId || !UUID_REGEX.test(targetId)) {
      return NextResponse.json(
        { error: "ID user tidak valid." },
        { status: 400 }
      );
    }

    const isSelf = targetId === authCheck.userId;
    const requestedIsActive =
      typeof body.is_active === "boolean" ? body.is_active : undefined;
    const requestedRole =
      typeof body.role === "string" ? body.role.trim() : undefined;

    if (body.is_active !== undefined && requestedIsActive === undefined) {
      return NextResponse.json(
        { error: "Format status aktif tidak valid." },
        { status: 400 }
      );
    }

    if (isSelf && requestedIsActive === false) {
      return NextResponse.json(
        {
          error:
            "Anda tidak dapat menonaktifkan akun Super Admin yang sedang digunakan.",
        },
        { status: 400 }
      );
    }

    if (isSelf && requestedRole && requestedRole !== "super_admin") {
      return NextResponse.json(
        {
          error:
            "Anda tidak dapat menurunkan role akun Super Admin yang sedang digunakan.",
        },
        { status: 400 }
      );
    }

    if (requestedRole !== undefined && !VALID_ROLES.has(requestedRole)) {
      return NextResponse.json(
        { error: "Role tidak valid." },
        { status: 400 }
      );
    }

    const newPassword = typeof body.password === "string" ? body.password : "";
    if (
      newPassword.length > 0 &&
      (newPassword.length < 8 || newPassword.length > 128)
    ) {
      return NextResponse.json(
        { error: "Password baru harus terdiri dari 8 hingga 128 karakter." },
        { status: 400 }
      );
    }

    const newEmail =
      typeof body.email === "string" && body.email.trim().length > 0
        ? body.email.trim().toLowerCase()
        : undefined;
    if (newEmail && (newEmail.length > 254 || !EMAIL_REGEX.test(newEmail))) {
      return NextResponse.json(
        { error: "Format alamat email tidak valid." },
        { status: 400 }
      );
    }

    const newFullName =
      typeof body.full_name === "string" ? body.full_name.trim() : undefined;
    if (
      newFullName !== undefined &&
      (newFullName.length === 0 || newFullName.length > 120)
    ) {
      return NextResponse.json(
        { error: "Nama lengkap wajib diisi (maksimal 120 karakter)." },
        { status: 400 }
      );
    }

    const adminClient = createAdminClient();

    // Prevent removing/deactivating the last remaining active Super Admin
    const wouldLoseSuperAdmin =
      requestedIsActive === false ||
      (requestedRole !== undefined && requestedRole !== "super_admin");

    if (wouldLoseSuperAdmin) {
      const { data: targetProfile } = await adminClient
        .from("profiles")
        .select("role, is_active")
        .eq("id", targetId)
        .maybeSingle();

      if (
        targetProfile?.role === "super_admin" &&
        targetProfile?.is_active === true
      ) {
        const { count: otherSuperAdmins } = await adminClient
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("role", "super_admin")
          .eq("is_active", true)
          .neq("id", targetId);

        if ((otherSuperAdmins ?? 0) < 1) {
          return NextResponse.json(
            {
              error:
                "Minimal harus tersisa satu akun Super Admin aktif di sistem.",
            },
            { status: 400 }
          );
        }
      }
    }

    // 1. Update Supabase Auth (including ban_duration sync for is_active)
    const authUpdates: {
      email?: string;
      password?: string;
      email_confirm?: boolean;
      ban_duration?: string;
      user_metadata?: Record<string, unknown>;
    } = {};

    if (newEmail) {
      authUpdates.email = newEmail;
      authUpdates.email_confirm = true;
    }
    if (newPassword) {
      authUpdates.password = newPassword;
    }
    if (requestedIsActive !== undefined) {
      authUpdates.ban_duration = requestedIsActive
        ? "none"
        : BAN_DURATION_INACTIVE;
    }
    if (newFullName !== undefined || requestedRole !== undefined) {
      authUpdates.user_metadata = {
        ...(newFullName !== undefined ? { full_name: newFullName } : {}),
        ...(requestedRole !== undefined ? { role: requestedRole } : {}),
      };
    }

    if (Object.keys(authUpdates).length > 0) {
      const { error: authUpdateError } =
        await adminClient.auth.admin.updateUserById(targetId, authUpdates);

      if (authUpdateError) {
        console.error(
          "PATCH /api/admin/users auth.updateUserById error:",
          authUpdateError.message
        );
        return NextResponse.json(
          {
            error: formatAdminError(
              authUpdateError,
              "Gagal memperbarui kredensial akun."
            ),
          },
          { status: 400 }
        );
      }
    }

    // 2. Sync updates to public.profiles
    const profileUpdates: Record<string, unknown> = {};
    if (newFullName !== undefined) profileUpdates.full_name = newFullName;
    if (newEmail) profileUpdates.email = newEmail;
    if (requestedRole !== undefined) profileUpdates.role = requestedRole;
    if (requestedIsActive !== undefined) {
      profileUpdates.is_active = requestedIsActive;
    }

    if (Object.keys(profileUpdates).length === 0) {
      return NextResponse.json({ updated: true });
    }

    const sessionClient = await createClient();
    const { data: updatedBySession, error: sessionUpdateError } =
      await sessionClient
        .from("profiles")
        .update(profileUpdates)
        .eq("id", targetId)
        .select("id, email, full_name, role, is_active, created_at")
        .single();

    if (!sessionUpdateError && updatedBySession) {
      return NextResponse.json({ user: updatedBySession });
    }

    const { data: updatedByAdmin, error: adminUpdateError } = await adminClient
      .from("profiles")
      .update(profileUpdates)
      .eq("id", targetId)
      .select("id, email, full_name, role, is_active, created_at")
      .single();

    if (adminUpdateError) {
      console.error(
        "PATCH /api/admin/users profile update error:",
        adminUpdateError.message
      );
      return NextResponse.json(
        {
          error: formatAdminError(
            adminUpdateError,
            "Gagal memperbarui profil user."
          ),
        },
        { status: 400 }
      );
    }

    return NextResponse.json({ user: updatedByAdmin });
  } catch (err) {
    console.error("PATCH /api/admin/users unexpected error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memperbarui user." },
      { status: 500 }
    );
  }
}
