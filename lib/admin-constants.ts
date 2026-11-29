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
