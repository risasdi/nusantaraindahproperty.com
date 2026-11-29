export const ADMIN_ROLES = [
  "super_admin",
  "head_sales",
  "property_admin",
  "marketing",
  "sales",
] as const;

export type AdminRole = (typeof ADMIN_ROLES)[number];

export interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
  role: AdminRole;
  is_active: boolean;
}

export interface RolePermissions {
  canManageProperties: boolean;
  canUpdateLeads: boolean;
  canDeleteLeads: boolean;
  canAccessSettings: boolean;
  ownLeadsOnly: boolean;
}

export interface RoleBadgeMeta {
  label: string;
  badgeClass: string;
}

const ROLE_SET = new Set<string>(ADMIN_ROLES);

export function isKnownAdminRole(
  role: string | null | undefined
): role is AdminRole {
  return Boolean(role && ROLE_SET.has(role));
}

export function normalizeAdminRole(role: string | null | undefined): AdminRole {
  if (isKnownAdminRole(role)) {
    return role;
  }
  return "marketing";
}

export function getRolePermissions(role: AdminRole): RolePermissions {
  switch (role) {
    case "super_admin":
      return {
        canManageProperties: true,
        canUpdateLeads: true,
        canDeleteLeads: true,
        canAccessSettings: true,
        ownLeadsOnly: false,
      };
    case "head_sales":
      return {
        canManageProperties: false,
        canUpdateLeads: true,
        canDeleteLeads: false,
        canAccessSettings: false,
        ownLeadsOnly: false,
      };
    case "property_admin":
      return {
        canManageProperties: true,
        canUpdateLeads: false,
        canDeleteLeads: false,
        canAccessSettings: false,
        ownLeadsOnly: false,
      };
    case "marketing":
      return {
        canManageProperties: false,
        canUpdateLeads: false,
        canDeleteLeads: false,
        canAccessSettings: false,
        ownLeadsOnly: false,
      };
    case "sales":
      return {
        canManageProperties: false,
        canUpdateLeads: true,
        canDeleteLeads: false,
        canAccessSettings: false,
        ownLeadsOnly: true,
      };
  }
}

export function getRoleBadgeMeta(role: AdminRole): RoleBadgeMeta {
  switch (role) {
    case "super_admin":
      return {
        label: "Super Admin",
        badgeClass: "adm-badge-gold border",
      };
    case "head_sales":
      return {
        label: "Head Sales",
        badgeClass: "adm-badge-indigo border",
      };
    case "property_admin":
      return {
        label: "Property Admin",
        badgeClass: "adm-badge-emerald border",
      };
    case "marketing":
      return {
        label: "Marketing",
        badgeClass: "adm-badge-sky border",
      };
    case "sales":
      return {
        label: "Sales",
        badgeClass: "adm-badge-amber border",
      };
  }
}
