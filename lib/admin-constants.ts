export const LEAD_STATUSES = [
  "Baru",
  "Dihubungi",
  "Survei",
  "Closing",
  "Batal",
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

export function isValidLeadStatus(value: string): value is LeadStatus {
  return (LEAD_STATUSES as readonly string[]).includes(value);
}

export interface DbLead {
  id: string;
  name: string;
  whatsapp: string;
  property_id: string | null;
  property_title: string | null;
  message: string | null;
  source: string | null;
  status: string;
  created_at: string;
  assigned_to?: string | null;
  sales_id?: string | null;
  user_id?: string | null;
}

export const PROPERTY_STATUS_FILTERS = [
  "all",
  "available",
  "sold",
  "featured",
] as const;

export type PropertyStatusFilter = (typeof PROPERTY_STATUS_FILTERS)[number];

export function normalizePropertyStatusFilter(
  raw: string
): PropertyStatusFilter {
  const lower = raw.trim().toLowerCase();
  if (lower === "dijual" || lower === "available") return "available";
  if (lower === "terjual" || lower === "sold") return "sold";
  if (lower === "unggulan" || lower === "featured") return "featured";
  return "all";
}

export const SETTINGS_TABS = ["team", "website"] as const;

export type SettingsTab = (typeof SETTINGS_TABS)[number];

export function normalizeSettingsTab(raw: string): SettingsTab {
  return raw.trim().toLowerCase() === "website" ? "website" : "team";
}

export interface TeamMemberRow {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  is_active: boolean;
  created_at?: string;
}

export interface SiteSettingsData {
  id: number;
  company_name: string;
  whatsapp_number: string;
  office_address: string;
  operating_hours: string;
  kpr_interest_rate: number;
  instagram_url: string;
  tiktok_url: string;
  facebook_url: string;
  ai_knowledge?: string | null;
}

export interface AdminNotificationCounts {
  newLeads: number;
}

export function getTotalNotifications(
  counts: AdminNotificationCounts
): number {
  const newLeads = Number.isFinite(counts.newLeads)
    ? Math.max(0, Math.floor(counts.newLeads))
    : 0;
  return newLeads;
}

export function formatNotificationBadge(count: number): string | null {
  if (!Number.isFinite(count) || count <= 0) return null;
  const normalized = Math.floor(count);
  return normalized > 99 ? "99+" : String(normalized);
}

const PROPERTY_IMAGES_PUBLIC_PREFIX = "/storage/v1/object/public/property-images/";

const ALLOWED_SUPABASE_IMAGE_HOSTS = new Set<string>(
  [
    "maaavsldazcdmhxdhszr.supabase.co",
    (() => {
      const raw = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
      if (!raw) return "";
      try {
        return new URL(raw).hostname.toLowerCase();
      } catch {
        return "";
      }
    })(),
  ].filter(Boolean)
);

export function isValidAdminImageUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1000) return false;

  // Local static public asset under /images/ (no path traversal)
  if (trimmed.startsWith("/images/")) {
    return !trimmed.includes("..") && !trimmed.includes("\\");
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return (
      ALLOWED_SUPABASE_IMAGE_HOSTS.has(host) &&
      parsed.pathname.startsWith("/storage/v1/object/public/")
    );
  } catch {
    return false;
  }
}

export function extractPropertyStoragePath(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.startsWith("/images/")) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_SUPABASE_IMAGE_HOSTS.has(host)) return null;
    if (!parsed.pathname.startsWith(PROPERTY_IMAGES_PUBLIC_PREFIX)) {
      return null;
    }

    const relativePath = decodeURIComponent(
      parsed.pathname.slice(PROPERTY_IMAGES_PUBLIC_PREFIX.length)
    ).replace(/^\/+/, "");

    if (!relativePath || relativePath.includes("..")) {
      return null;
    }
    return relativePath;
  } catch {
    return null;
  }
}

export function sanitizeAdminRedirectPath(
  raw: string | null | undefined
): string {
  const value = (raw ?? "").trim();
  if (!value) return "/admin";
  if (
    value.startsWith("/admin") &&
    !value.startsWith("//") &&
    !value.includes("\\") &&
    !value.includes("://") &&
    value !== "/admin/login" &&
    !value.startsWith("/admin/login?")
  ) {
    return value;
  }
  return "/admin";
}

export function formatAdminError(err: unknown, fallback: string): string {
  const code =
    err && typeof err === "object" && "code" in err
      ? String((err as { code: unknown }).code)
      : "";
  const rawMessage =
    err instanceof Error
      ? err.message
      : err && typeof err === "object" && "message" in err
        ? String((err as { message: unknown }).message)
        : "";
  const lower = rawMessage.toLowerCase();

  if (code === "23505" || lower.includes("duplicate key")) {
    return "Data duplikat terdeteksi. Pastikan nilai unik tidak bertabrakan.";
  }
  if (
    code === "42501" ||
    lower.includes("row-level security") ||
    lower.includes("permission denied")
  ) {
    return "Akses ditolak. Akun Anda tidak memiliki izin untuk melakukan tindakan ini.";
  }
  if (code === "23514" || lower.includes("check constraint")) {
    return "Format atau rentang data tidak valid. Mohon periksa kembali isian formulir.";
  }
  if (code === "22P02") {
    return "Format data tidak sesuai. Mohon periksa kembali isian Anda.";
  }
  if (
    lower.includes("already been registered") ||
    lower.includes("user already registered")
  ) {
    return "Email tersebut sudah terdaftar pada sistem.";
  }
  if (lower.includes("invalid email")) {
    return "Format alamat email tidak valid.";
  }
  if (lower.includes("password should be at least")) {
    return "Password minimal harus 8 karakter.";
  }
  if (lower.includes("mime type") || lower.includes("file size")) {
    return "File gambar tidak didukung atau melebihi batas ukuran 5 MB.";
  }

  return fallback;
}
