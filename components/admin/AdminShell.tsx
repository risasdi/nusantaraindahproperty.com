"use client";

import {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  formatNotificationBadge,
  getTotalNotifications,
  type AdminNotificationCounts,
} from "@/lib/admin-constants";
import {
  getRoleBadgeMeta,
  getRolePermissions,
  type RolePermissions,
  type UserProfile,
} from "@/lib/rbac";
import { createClient } from "@/lib/supabase/client";
import {
  BarChartIcon,
  BellIcon,
  BuildingIcon,
  ChevronDownIcon,
  CloseIcon,
  ExternalLinkIcon,
  InboxIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  MegaphoneIcon,
  MenuIcon,
  MessageSquareIcon,
  MoonIcon,
  PlusIcon,
  SearchIcon,
  SettingsIcon,
  SunIcon,
  UsersIcon,
} from "./AdminIcons";

export type AdminTheme = "light" | "dark";

const ADMIN_THEME_KEY = "nip_admin_theme";
const ADMIN_THEME_EVENT = "nip-admin-theme-change";

function subscribeAdminTheme(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  const handleStorage = (e: StorageEvent) => {
    if (e.key === ADMIN_THEME_KEY) {
      callback();
    }
  };

  window.addEventListener(ADMIN_THEME_EVENT, callback);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(ADMIN_THEME_EVENT, callback);
    window.removeEventListener("storage", handleStorage);
  };
}

function getAdminThemeSnapshot(): AdminTheme {
  if (typeof window === "undefined") return "light";
  try {
    return window.localStorage.getItem(ADMIN_THEME_KEY) === "dark"
      ? "dark"
      : "light";
  } catch {
    return "light";
  }
}

function getServerAdminThemeSnapshot(): AdminTheme {
  return "light";
}

const DEFAULT_PERMISSIONS: RolePermissions = {
  canManageProperties: false,
  canUpdateLeads: false,
  canDeleteLeads: false,
  canAccessSettings: false,
  ownLeadsOnly: false,
};

interface AdminActionContextValue {
  profile: UserProfile | null;
  permissions: RolePermissions;
  adminTheme: AdminTheme;
  toggleAdminTheme: () => void;
  globalSearch: string;
  setGlobalSearch: (value: string) => void;
  newLeadsCount: number;
  registerCreateHandler: (handler: (() => void) | null) => void;
  openCreateProperty: () => void;
}

const AdminActionContext = createContext<AdminActionContextValue>({
  profile: null,
  permissions: DEFAULT_PERMISSIONS,
  adminTheme: "light",
  toggleAdminTheme: () => {},
  globalSearch: "",
  setGlobalSearch: () => {},
  newLeadsCount: 0,
  registerCreateHandler: () => {},
  openCreateProperty: () => {},
});

export function useAdminActions() {
  return useContext(AdminActionContext);
}

interface AdminShellProps {
  profile: UserProfile | null;
  notificationCounts?: AdminNotificationCounts;
  children: ReactNode;
}

const DEFAULT_NOTIFICATIONS: AdminNotificationCounts = {
  newLeads: 0,
};

interface AdminSidebarNavProps {
  pathname: string;
  permissions: RolePermissions;
  totalNotifications: number;
  notificationBadgeText: string | null;
  displayName: string;
  userInitial: string;
  roleLabel: string;
  loggingOut: boolean;
  onCloseMobile: () => void;
  onLogout: () => void;
}

function AdminSidebarNav({
  pathname,
  permissions,
  totalNotifications,
  notificationBadgeText,
  displayName,
  userInitial,
  roleLabel,
  loggingOut,
  onCloseMobile,
  onLogout,
}: AdminSidebarNavProps) {
  const searchParams = useSearchParams();
  const currentView = (searchParams.get("view") ?? "").trim().toLowerCase();
  const currentStatus = (searchParams.get("status") ?? "").trim().toLowerCase();
  const searchKey = searchParams.toString();
  const currentRouteKey = searchKey ? `${pathname}?${searchKey}` : pathname;

  const [propertiesExpanded, setPropertiesExpanded] = useState(() =>
    pathname.startsWith("/admin/properties")
  );
  const [navState, setNavState] = useState<{ from: string; to: string } | null>(
    null
  );
  const [analyticsSelected, setAnalyticsSelected] = useState(false);

  // Automatically clears the moment pathname OR searchParams change
  const pendingHref =
    navState && navState.from === currentRouteKey ? navState.to : null;

  useEffect(() => {
    if (!pendingHref) return;
    const timer = window.setTimeout(() => {
      setNavState(null);
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [pendingHref]);

  const handleNavClick = (href: string) => {
    onCloseMobile();
    setAnalyticsSelected(false);
    if (currentRouteKey !== href) {
      setNavState({ from: currentRouteKey, to: href });
    } else {
      setNavState(null);
    }
  };

  const handleAnalyticsClick = (e: MouseEvent<HTMLAnchorElement>) => {
    onCloseMobile();
    setAnalyticsSelected(true);
    if (pathname === "/admin") {
      const target = document.getElementById("analytics");
      if (target) {
        e.preventDefault();
        setNavState(null);
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        window.history.replaceState(null, "", "/admin#analytics");
        window.dispatchEvent(new Event("nip-focus-analytics"));
      }
    } else {
      setNavState({ from: currentRouteKey, to: "/admin#analytics" });
    }
  };

  const getNavItemClass = (isActive: boolean) =>
    `group w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium transition-[background-color,border-color,color,box-shadow] duration-150 cursor-pointer ${
      isActive
        ? "bg-[var(--adm-active-bg)] text-[var(--adm-text)] font-semibold border border-[var(--adm-border)]"
        : "text-[var(--adm-text-secondary)] hover:text-[var(--adm-text)] hover:bg-[var(--adm-surface-hover)] border border-transparent"
    }`;

  const renderPendingSpinner = (href: string) =>
    pendingHref === href ? (
      <span
        aria-label="Memuat halaman"
        className="w-3.5 h-3.5 rounded-full border-2 border-[var(--adm-primary)]/30 border-t-[var(--adm-primary)] animate-spin shrink-0"
      />
    ) : null;

  // Deterministic URL-based active checks (strictly mutually exclusive)
  const isAnalyticsActive = pathname === "/admin" && analyticsSelected;
  const isDashboardActive = pathname === "/admin" && !isAnalyticsActive;
  const isPropertiesRoute = pathname.startsWith("/admin/properties");
  const isLeadsPath = pathname === "/admin/leads";
  const isInboxActive = isLeadsPath && currentView === "inbox";
  const isLeadsActive = isLeadsPath && currentView !== "inbox";
  const isNotificationsActive = pathname.startsWith("/admin/notifications");
  const isTeamActive = pathname.startsWith("/admin/team");
  const isSettingsActive = pathname.startsWith("/admin/settings");

  return (
    <div className="flex flex-col h-full bg-[var(--adm-sidebar)] text-[var(--adm-text)] border-r border-[var(--adm-border)] select-none">
      {/* Brand Header (Left-aligned with navigation icons below in Desktop Sidebar & Mobile Drawer) */}
      <div className="h-16 px-5 flex items-center justify-between lg:justify-start gap-2 w-full border-b border-[var(--adm-border)] shrink-0">
        <Link
          href="/admin"
          prefetch={true}
          aria-label="Dashboard Nusantara Indah Property"
          className="inline-flex items-center justify-start min-w-0 cursor-pointer hover:opacity-85 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--adm-primary)]/30 rounded-lg"
          onClick={() => handleNavClick("/admin")}
        >
          <Image
            src="/images/logo/logo-06.png"
            alt="Nusantara Indah Property"
            width={4426}
            height={1327}
            sizes="170px"
            priority
            className="admin-brand-logo h-8 sm:h-9 w-auto object-contain"
          />
        </Link>

        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 -mr-1.5 rounded-xl text-[var(--adm-text-muted)] hover:text-[var(--adm-text)] hover:bg-[var(--adm-surface-hover)] transition-colors cursor-pointer shrink-0"
          aria-label="Tutup menu sidebar"
        >
          <CloseIcon className="w-5 h-5" />
        </button>
      </div>

      {/* Organized 3-Group Navigation */}
      <nav
        className="flex-1 px-3 py-4 overflow-y-auto overscroll-contain space-y-1"
        aria-label="Menu Admin"
      >
        {/* GRUP 1: Utama */}
        <div className="space-y-0.5">
          <Link
            href="/admin"
            prefetch={true}
            aria-current={isDashboardActive ? "page" : undefined}
            onClick={() => handleNavClick("/admin")}
            className={getNavItemClass(
              pendingHref === "/admin" || (!pendingHref && isDashboardActive)
            )}
            style={
              pendingHref === "/admin" || (!pendingHref && isDashboardActive)
                ? { boxShadow: "var(--adm-active-shadow)" }
                : undefined
            }
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <LayoutDashboardIcon
                className={`w-[17px] h-[17px] shrink-0 ${
                  isDashboardActive
                    ? "text-[var(--adm-primary)]"
                    : "text-[var(--adm-text-muted)] group-hover:text-[var(--adm-text)]"
                }`}
              />
              <span className="truncate">Dashboard</span>
            </span>
            {renderPendingSpinner("/admin")}
          </Link>

          {/* Properti Accordion Dropdown */}
          <div>
            <button
              type="button"
              aria-expanded={propertiesExpanded}
              onClick={() => setPropertiesExpanded((prev) => !prev)}
              className={getNavItemClass(isPropertiesRoute)}
              style={
                isPropertiesRoute
                  ? { boxShadow: "var(--adm-active-shadow)" }
                  : undefined
              }
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <BuildingIcon
                  className={`w-[17px] h-[17px] shrink-0 ${
                    isPropertiesRoute
                      ? "text-[var(--adm-primary)]"
                      : "text-[var(--adm-text-muted)] group-hover:text-[var(--adm-text)]"
                  }`}
                />
                <span className="truncate">Properti</span>
              </span>
              <ChevronDownIcon
                className={`w-3.5 h-3.5 text-[var(--adm-text-muted)] transition-transform duration-200 ${
                  propertiesExpanded ? "rotate-180" : "rotate-0"
                }`}
              />
            </button>

            <div
              aria-hidden={!propertiesExpanded}
              className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                propertiesExpanded
                  ? "grid-rows-[1fr] opacity-100 visible mt-0.5"
                  : "grid-rows-[0fr] opacity-0 invisible pointer-events-none"
              }`}
            >
              <div className="overflow-hidden">
                <div className="ml-6 pl-3 border-l border-[var(--adm-border)] space-y-0.5 py-1">
                  {[
                    {
                      label: "Semua",
                      href: "/admin/properties",
                      isSelected:
                        isPropertiesRoute &&
                        currentStatus !== "dijual" &&
                        currentStatus !== "available" &&
                        currentStatus !== "terjual" &&
                        currentStatus !== "sold",
                    },
                    {
                      label: "Dijual",
                      href: "/admin/properties?status=dijual",
                      isSelected:
                        isPropertiesRoute &&
                        (currentStatus === "dijual" ||
                          currentStatus === "available"),
                    },
                    {
                      label: "Terjual",
                      href: "/admin/properties?status=terjual",
                      isSelected:
                        isPropertiesRoute &&
                        (currentStatus === "terjual" ||
                          currentStatus === "sold"),
                    },
                  ].map((sub) => (
                    <Link
                      key={sub.href}
                      href={sub.href}
                      prefetch={true}
                      tabIndex={propertiesExpanded ? 0 : -1}
                      onClick={() => handleNavClick(sub.href)}
                      className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        sub.isSelected
                          ? "text-[var(--adm-primary)] font-semibold bg-[var(--adm-surface-subtle)]"
                          : "text-[var(--adm-text-muted)] hover:text-[var(--adm-text)] hover:bg-[var(--adm-surface-hover)]"
                      }`}
                    >
                      <span>{sub.label}</span>
                      {renderPendingSpinner(sub.href)}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <Link
            href="/admin/leads"
            prefetch={true}
            aria-current={isLeadsActive ? "page" : undefined}
            onClick={() => handleNavClick("/admin/leads")}
            className={getNavItemClass(
              pendingHref === "/admin/leads" || (!pendingHref && isLeadsActive)
            )}
            style={
              pendingHref === "/admin/leads" || (!pendingHref && isLeadsActive)
                ? { boxShadow: "var(--adm-active-shadow)" }
                : undefined
            }
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <UsersIcon
                className={`w-[17px] h-[17px] shrink-0 ${
                  isLeadsActive
                    ? "text-[var(--adm-primary)]"
                    : "text-[var(--adm-text-muted)] group-hover:text-[var(--adm-text)]"
                }`}
              />
              <span className="truncate">Leads &amp; Klien</span>
            </span>
            {renderPendingSpinner("/admin/leads")}
          </Link>

          <Link
            href="/admin#analytics"
            prefetch={true}
            onClick={handleAnalyticsClick}
            className={getNavItemClass(
              pendingHref === "/admin#analytics" || isAnalyticsActive
            )}
            style={
              isAnalyticsActive
                ? { boxShadow: "var(--adm-active-shadow)" }
                : undefined
            }
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <BarChartIcon
                className={`w-[17px] h-[17px] shrink-0 ${
                  isAnalyticsActive
                    ? "text-[var(--adm-primary)]"
                    : "text-[var(--adm-text-muted)] group-hover:text-[var(--adm-text)]"
                }`}
              />
              <span className="truncate">Analitik</span>
            </span>
            {renderPendingSpinner("/admin#analytics")}
          </Link>

          {/* Iklan (Coming Soon — non-interactive muted item) */}
          <div
            role="button"
            aria-disabled="true"
            title="Segera hadir"
            className="w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium text-[var(--adm-text-muted)] border border-transparent opacity-65 cursor-not-allowed select-none"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <MegaphoneIcon className="w-[17px] h-[17px] shrink-0 text-[var(--adm-text-muted)]" />
              <span className="truncate">Iklan</span>
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold tracking-wide bg-[var(--adm-surface-subtle)] border border-[var(--adm-border)] text-[var(--adm-text-muted)] shrink-0">
              Soon
            </span>
          </div>
        </div>

        {/* Hairline Divider */}
        <div className="my-3 border-t border-[var(--adm-border)]" />

        {/* GRUP 2: Tim & Aktivitas */}
        <div className="space-y-0.5">
          {permissions.canAccessSettings && (
            <Link
              href="/admin/team"
              prefetch={true}
              aria-current={isTeamActive ? "page" : undefined}
              onClick={() => handleNavClick("/admin/team")}
              className={getNavItemClass(
                pendingHref === "/admin/team" || (!pendingHref && isTeamActive)
              )}
              style={
                pendingHref === "/admin/team" || (!pendingHref && isTeamActive)
                  ? { boxShadow: "var(--adm-active-shadow)" }
                  : undefined
              }
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <UsersIcon
                  className={`w-[17px] h-[17px] shrink-0 ${
                    isTeamActive
                      ? "text-[var(--adm-primary)]"
                      : "text-[var(--adm-text-muted)] group-hover:text-[var(--adm-text)]"
                  }`}
                />
                <span className="truncate">Tim &amp; Agen</span>
              </span>
              {renderPendingSpinner("/admin/team")}
            </Link>
          )}

          {/* Pesan Masuk -> /admin/leads?view=inbox */}
          <Link
            href="/admin/leads?view=inbox"
            prefetch={true}
            aria-current={isInboxActive ? "page" : undefined}
            onClick={() => handleNavClick("/admin/leads?view=inbox")}
            className={getNavItemClass(
              pendingHref === "/admin/leads?view=inbox" ||
                (!pendingHref && isInboxActive)
            )}
            style={
              pendingHref === "/admin/leads?view=inbox" ||
              (!pendingHref && isInboxActive)
                ? { boxShadow: "var(--adm-active-shadow)" }
                : undefined
            }
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <MessageSquareIcon
                className={`w-[17px] h-[17px] shrink-0 ${
                  isInboxActive
                    ? "text-[var(--adm-primary)]"
                    : "text-[var(--adm-text-muted)] group-hover:text-[var(--adm-text)]"
                }`}
              />
              <span className="truncate">Pesan Masuk</span>
            </span>
            {renderPendingSpinner("/admin/leads?view=inbox")}
          </Link>

          {/* Notifikasi -> /admin/notifications */}
          <Link
            href="/admin/notifications"
            prefetch={true}
            aria-current={isNotificationsActive ? "page" : undefined}
            onClick={() => handleNavClick("/admin/notifications")}
            className={getNavItemClass(
              pendingHref === "/admin/notifications" ||
                (!pendingHref && isNotificationsActive)
            )}
            style={
              pendingHref === "/admin/notifications" ||
              (!pendingHref && isNotificationsActive)
                ? { boxShadow: "var(--adm-active-shadow)" }
                : undefined
            }
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <BellIcon
                className={`w-[17px] h-[17px] shrink-0 ${
                  isNotificationsActive
                    ? "text-[var(--adm-primary)]"
                    : "text-[var(--adm-text-muted)] group-hover:text-[var(--adm-text)]"
                }`}
              />
              <span className="truncate">Notifikasi</span>
            </span>
            <span className="flex items-center gap-1.5 shrink-0">
              {renderPendingSpinner("/admin/notifications")}
              {notificationBadgeText && (
                <span
                  aria-label={`${totalNotifications} notifikasi baru`}
                  className="min-w-[20px] h-5 px-1.5 rounded-full bg-[var(--adm-badge-bg)] text-[var(--adm-badge-fg)] text-[11px] font-bold tabular-nums inline-flex items-center justify-center shrink-0"
                >
                  {notificationBadgeText}
                </span>
              )}
            </span>
          </Link>
        </div>

        {/* Hairline Divider */}
        <div className="my-3 border-t border-[var(--adm-border)]" />

        {/* GRUP 3: Sistem */}
        <div className="space-y-0.5">
          {permissions.canAccessSettings && (
            <Link
              href="/admin/settings"
              prefetch={true}
              aria-current={isSettingsActive ? "page" : undefined}
              onClick={() => handleNavClick("/admin/settings")}
              className={getNavItemClass(
                pendingHref === "/admin/settings" ||
                  (!pendingHref && isSettingsActive)
              )}
              style={
                pendingHref === "/admin/settings" ||
                (!pendingHref && isSettingsActive)
                  ? { boxShadow: "var(--adm-active-shadow)" }
                  : undefined
              }
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <SettingsIcon
                  className={`w-[17px] h-[17px] shrink-0 ${
                    isSettingsActive
                      ? "text-[var(--adm-primary)]"
                      : "text-[var(--adm-text-muted)] group-hover:text-[var(--adm-text)]"
                  }`}
                />
                <span className="truncate">Pengaturan</span>
              </span>
              {renderPendingSpinner("/admin/settings")}
            </Link>
          )}

          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className={getNavItemClass(false)}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <ExternalLinkIcon className="w-[17px] h-[17px] shrink-0 text-[var(--adm-text-muted)] group-hover:text-[var(--adm-primary)]" />
              <span className="truncate">Lihat Website</span>
            </span>
            <span
              aria-hidden="true"
              className="text-[11px] text-[var(--adm-text-muted)]"
            >
              &#8599;
            </span>
          </a>
        </div>
      </nav>

      {/* Footer Sidebar: Nusantara Indah Workspace Card + Logout */}
      <div className="p-3 border-t border-[var(--adm-border)] space-y-2 shrink-0">
        <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[var(--adm-surface-subtle)] border border-[var(--adm-border)]">
          <span className="w-8 h-8 rounded-lg bg-[var(--adm-primary)] text-[var(--adm-primary-fg)] text-xs font-bold flex items-center justify-center shrink-0">
            {userInitial}
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="text-xs font-semibold text-[var(--adm-text)] truncate">
              Nusantara Indah
            </p>
            <p className="text-[11px] text-[var(--adm-text-muted)] truncate mt-0.5">
              {displayName} &bull; {roleLabel}
            </p>
          </div>
          <InboxIcon className="w-4 h-4 text-[var(--adm-text-muted)] shrink-0 hidden sm:block" />
        </div>

        <button
          type="button"
          onClick={onLogout}
          disabled={loggingOut}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border border-[var(--adm-border)] text-[var(--adm-danger-fg)] hover:bg-[var(--adm-danger-bg)] hover:border-[var(--adm-danger-border)] disabled:opacity-50 transition-colors cursor-pointer"
        >
          <LogOutIcon className="w-3.5 h-3.5 shrink-0" />
          <span>{loggingOut ? "Keluar..." : "Logout"}</span>
        </button>
      </div>
    </div>
  );
}

export default function AdminShell({
  profile,
  notificationCounts = DEFAULT_NOTIFICATIONS,
  children,
}: AdminShellProps) {
  const newLeadsCount = notificationCounts.newLeads;
  const totalNotifications = getTotalNotifications(notificationCounts);
  const notificationBadgeText = formatNotificationBadge(totalNotifications);
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  const createHandlerRef = useRef<(() => void) | null>(null);

  const adminTheme = useSyncExternalStore(
    subscribeAdminTheme,
    getAdminThemeSnapshot,
    getServerAdminThemeSnapshot
  );

  const toggleAdminTheme = useCallback(() => {
    const next: AdminTheme =
      getAdminThemeSnapshot() === "light" ? "dark" : "light";
    try {
      window.localStorage.setItem(ADMIN_THEME_KEY, next);
    } catch {
      // Ignore storage errors in private browsing
    }
    window.dispatchEvent(new Event(ADMIN_THEME_EVENT));
  }, []);

  const permissions = useMemo(
    () => (profile ? getRolePermissions(profile.role) : DEFAULT_PERMISSIONS),
    [profile]
  );

  const registerCreateHandler = useCallback((handler: (() => void) | null) => {
    createHandlerRef.current = handler;
  }, []);

  const openCreateProperty = useCallback(() => {
    if (!permissions.canManageProperties) return;
    if (createHandlerRef.current) {
      createHandlerRef.current();
    } else {
      router.push("/admin/properties?new=1");
    }
  }, [permissions.canManageProperties, router]);

  // Client-side safeguard: force logout if profile is inactive
  useEffect(() => {
    if (!profile || profile.is_active !== false || pathname === "/admin/login") {
      return;
    }

    const forceSignOut = async () => {
      try {
        const supabase = createClient();
        await supabase.auth.signOut();
      } finally {
        router.replace("/admin/login?error=inactive");
        router.refresh();
      }
    };

    void forceSignOut();
  }, [profile, pathname, router]);

  useEffect(() => {
    if (!sidebarOpen) return;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [sidebarOpen]);

  // Login / unauthenticated route still gets the scoped .admin-theme wrapper
  if (pathname === "/admin/login" || !profile || profile.is_active === false) {
    return (
      <div
        className="admin-theme min-h-screen"
        data-admin-theme={adminTheme}
        suppressHydrationWarning
      >
        {children}
      </div>
    );
  }

  const displayName =
    profile.full_name?.trim() || profile.email.split("@")[0] || "Admin";
  const userInitial = displayName.charAt(0).toUpperCase();
  const roleBadge = getRoleBadgeMeta(profile.role);

  const handleGlobalSearchSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = globalSearch.trim();
    if (!q) return;
    if (
      pathname !== "/admin/properties" &&
      pathname !== "/admin/leads" &&
      pathname !== "/admin/notifications" &&
      pathname !== "/admin"
    ) {
      router.push(`/admin/properties?q=${encodeURIComponent(q)}`);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/admin/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  const sidebarElement = (
    <Suspense
      fallback={
        <div className="h-full bg-[var(--adm-sidebar)] border-r border-[var(--adm-border)]" />
      }
    >
      <AdminSidebarNav
        pathname={pathname}
        permissions={permissions}
        totalNotifications={totalNotifications}
        notificationBadgeText={notificationBadgeText}
        displayName={displayName}
        userInitial={userInitial}
        roleLabel={roleBadge.label}
        loggingOut={loggingOut}
        onCloseMobile={() => setSidebarOpen(false)}
        onLogout={handleLogout}
      />
    </Suspense>
  );

  return (
    <AdminActionContext.Provider
      value={{
        profile,
        permissions,
        adminTheme,
        toggleAdminTheme,
        globalSearch,
        setGlobalSearch,
        newLeadsCount,
        registerCreateHandler,
        openCreateProperty,
      }}
    >
      <div
        className="admin-theme min-h-screen bg-[var(--adm-bg)] text-[var(--adm-text)]"
        data-admin-theme={adminTheme}
        suppressHydrationWarning
      >
        {/* Desktop Fixed Sidebar (z-40 strictly above main/topbar) */}
        <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:block lg:w-60 pointer-events-auto">
          {sidebarElement}
        </aside>

        {/* Mobile Drawer Sidebar (only mounted when open, backdrop z-40 < drawer z-50) */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div
              className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs"
              onClick={() => setSidebarOpen(false)}
              aria-hidden="true"
            />
            <aside className="fixed inset-y-0 left-0 z-50 w-64 max-w-[82vw] shadow-2xl">
              {sidebarElement}
            </aside>
          </div>
        )}

        {/* Main Content Column */}
        <div className="relative z-0 lg:pl-60 flex flex-col min-h-screen">
          {/* Aligned Top Bar (h-16, px-4 sm:px-6, uniform h-10 rounded-xl controls) */}
          <header className="sticky top-0 z-30 h-16 bg-[var(--adm-surface)]/95 backdrop-blur-sm border-b border-[var(--adm-border)] px-4 sm:px-6 flex items-center justify-between gap-3 sm:gap-4">
            {/* Left: Hamburger + Mobile Brand Logo + Quick Search Input */}
            <div className="flex items-center gap-2.5 flex-1 max-w-lg min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden w-10 h-10 -ml-1 rounded-xl border border-[var(--adm-border)] bg-[var(--adm-surface)] hover:bg-[var(--adm-surface-hover)] text-[var(--adm-text-secondary)] hover:text-[var(--adm-text)] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                aria-label="Buka menu navigasi"
              >
                <MenuIcon className="w-5 h-5" />
              </button>

              <Link
                href="/admin"
                prefetch={true}
                aria-label="Dashboard Nusantara Indah Property"
                className="lg:hidden inline-flex items-center shrink-0 hover:opacity-85 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--adm-primary)]/30 rounded-lg"
              >
                <Image
                  src="/images/logo/logo-06.png"
                  alt="Nusantara Indah Property"
                  width={4426}
                  height={1327}
                  sizes="140px"
                  priority
                  className="admin-brand-logo h-7 sm:h-8 w-auto object-contain"
                />
              </Link>

              <form
                onSubmit={handleGlobalSearchSubmit}
                className="relative hidden sm:block flex-1 min-w-0 max-w-md"
                role="search"
                aria-label="Pencarian cepat admin"
              >
                <SearchIcon className="w-4 h-4 text-[var(--adm-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Cari properti, lokasi, atau lead..."
                  className="w-full h-10 pl-10 pr-3.5 rounded-xl bg-[var(--adm-surface-subtle)] border border-[var(--adm-border)] focus:border-[var(--adm-primary)] focus:bg-[var(--adm-input-bg)] focus:ring-2 focus:ring-[var(--adm-primary)]/15 text-xs sm:text-sm text-[var(--adm-text)] placeholder:text-[var(--adm-text-muted)] focus:outline-none transition-colors"
                />
              </form>
            </div>

            {/* Right: Uniform h-10 rounded-xl Controls (Theme Toggle + CTA + Profile Chip) */}
            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              <button
                type="button"
                onClick={toggleAdminTheme}
                aria-label="Ubah tema Admin Light atau Dark"
                title="Ubah tema (Light / Dark)"
                className="w-10 h-10 rounded-xl border border-[var(--adm-border)] bg-[var(--adm-surface)] hover:bg-[var(--adm-surface-hover)] text-[var(--adm-text-secondary)] hover:text-[var(--adm-text)] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--adm-primary)]/30"
              >
                <MoonIcon className="admin-icon-moon w-4 h-4" />
                <SunIcon className="admin-icon-sun w-4 h-4 text-[#C8A15A]" />
              </button>

              {permissions.canManageProperties && (
                <button
                  type="button"
                  onClick={openCreateProperty}
                  className="inline-flex items-center gap-1.5 h-10 px-3.5 sm:px-4 rounded-xl bg-[var(--adm-primary)] hover:bg-[var(--adm-primary-hover)] text-[var(--adm-primary-fg)] text-xs font-semibold transition-colors shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--adm-primary)]/30"
                >
                  <PlusIcon className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">Tambah Properti</span>
                  <span className="sm:hidden">Baru</span>
                </button>
              )}

              <div
                className="h-10 flex items-center gap-2 pl-1.5 pr-1.5 md:pr-3 rounded-xl border border-[var(--adm-border)] bg-[var(--adm-surface-subtle)]"
                title={`${displayName} (${roleBadge.label})`}
              >
                <span className="w-7 h-7 rounded-lg bg-[var(--adm-primary)] text-[var(--adm-primary-fg)] text-xs font-bold flex items-center justify-center shrink-0">
                  {userInitial}
                </span>
                <span className="hidden md:inline text-xs font-semibold text-[var(--adm-text)] max-w-[110px] truncate">
                  {displayName}
                </span>
              </div>
            </div>
          </header>

          {/* Page Canvas */}
          <main className="relative z-10 flex-1 p-4 sm:p-6">{children}</main>
        </div>
      </div>
    </AdminActionContext.Provider>
  );
}
