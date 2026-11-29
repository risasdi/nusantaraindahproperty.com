"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  formatAdminError,
  type SettingsTab,
  type SiteSettingsData,
  type TeamMemberRow,
} from "@/lib/admin-constants";
import { sanitizeHttpUrl } from "@/lib/site-settings";
import {
  ADMIN_ROLES,
  getRoleBadgeMeta,
  normalizeAdminRole,
  type AdminRole,
} from "@/lib/rbac";
import { createClient } from "@/lib/supabase/client";
import { useAdminActions } from "./AdminShell";
import AdminModalPortal from "./AdminModalPortal";
import {
  CloseIcon,
  EditIcon,
  PlusIcon,
  SearchIcon,
  SettingsIcon,
  UsersIcon,
} from "./AdminIcons";

interface AdminSettingsDashboardProps {
  mode: SettingsTab;
  currentUserId: string;
  initialUsers: TeamMemberRow[];
  initialUsersError: string | null;
  initialSettings: SiteSettingsData;
  initialSettingsError: string | null;
}

interface CreateFormState {
  full_name: string;
  email: string;
  password: string;
  role: AdminRole;
}

interface EditFormState {
  id: string;
  full_name: string;
  email: string;
  password: string;
  role: AdminRole;
  is_active: boolean;
}

const EMPTY_CREATE_FORM: CreateFormState = {
  full_name: "",
  email: "",
  password: "",
  role: "sales",
};

const INPUT_CLASS =
  "w-full h-10 px-3.5 rounded-xl border border-[var(--adm-border)] bg-[var(--adm-input-bg)] text-sm text-[var(--adm-text)] placeholder:text-[var(--adm-text-muted)] focus:outline-none focus:border-[#C8A15A] focus:ring-2 focus:ring-[#C8A15A]/20 transition-colors";

const TEXTAREA_CLASS =
  "w-full p-3.5 rounded-xl border border-[var(--adm-border)] bg-[var(--adm-input-bg)] text-sm text-[var(--adm-text)] placeholder:text-[var(--adm-text-muted)] leading-relaxed focus:outline-none focus:border-[#C8A15A] focus:ring-2 focus:ring-[#C8A15A]/20 transition-colors resize-y";

export default function AdminSettingsDashboard({
  mode,
  currentUserId,
  initialUsers,
  initialUsersError,
  initialSettings,
  initialSettingsError,
}: AdminSettingsDashboardProps) {
  const router = useRouter();
  const { globalSearch } = useAdminActions();

  // --- Team Management State ---
  const [users, setUsers] = useState<TeamMemberRow[]>(initialUsers);
  const [userSearch, setUserSearch] = useState("");
  const [busyUserIds, setBusyUserIds] = useState<Set<string>>(() => new Set());
  const [teamFeedback, setTeamFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(
    initialUsersError
      ? {
          type: "error",
          message: "Gagal memuat daftar anggota tim dari server.",
        }
      : null
  );

  // Add Member Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [createForm, setCreateForm] =
    useState<CreateFormState>(EMPTY_CREATE_FORM);
  const [creatingUser, setCreatingUser] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Edit / Reset Password Modal
  const [editForm, setEditForm] = useState<EditFormState | null>(null);
  const [updatingUser, setUpdatingUser] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // --- Website Settings State ---
  const [siteForm, setSiteForm] = useState({
    company_name: initialSettings.company_name,
    whatsapp_number: initialSettings.whatsapp_number,
    office_address: initialSettings.office_address,
    operating_hours: initialSettings.operating_hours,
    kpr_interest_rate: String(initialSettings.kpr_interest_rate),
    instagram_url: initialSettings.instagram_url,
    tiktok_url: initialSettings.tiktok_url,
    facebook_url: initialSettings.facebook_url,
    ai_knowledge: initialSettings.ai_knowledge ?? "",
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsFeedback, setSettingsFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(
    initialSettingsError
      ? {
          type: "error",
          message: `Catatan pengaturan website: ${initialSettingsError}`,
        }
      : null
  );

  // Lock body scroll & close modals via Escape key
  useEffect(() => {
    if (!isAddModalOpen && !editForm) return;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (isAddModalOpen && !creatingUser) {
        setIsAddModalOpen(false);
      } else if (editForm && !updatingUser) {
        setEditForm(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isAddModalOpen, editForm, creatingUser, updatingUser]);

  const openAddModal = () => {
    setCreateForm(EMPTY_CREATE_FORM);
    setCreateError(null);
    setIsAddModalOpen(true);
  };

  const openEditModal = (member: TeamMemberRow) => {
    setEditForm({
      id: member.id,
      full_name: member.full_name ?? "",
      email: member.email,
      password: "",
      role: normalizeAdminRole(member.role),
      is_active: member.is_active,
    });
    setEditError(null);
  };

  const handleCreateMember = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setCreateError(null);

    if (createForm.password.length < 8) {
      setCreateError("Password minimal harus 8 karakter.");
      return;
    }

    setCreatingUser(true);

    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(createForm),
      });

      const json = (await res.json().catch(() => ({}))) as {
        user?: TeamMemberRow;
        error?: string;
      };

      if (!res.ok || !json.user) {
        setCreateError(json.error ?? "Gagal menambahkan anggota tim.");
        return;
      }

      setUsers((prev) => [...prev, json.user!]);
      setIsAddModalOpen(false);
      setTeamFeedback({
        type: "success",
        message: `Akun "${json.user.full_name || json.user.email}" berhasil dibuat.`,
      });
      router.refresh();
    } catch {
      setCreateError("Terjadi kesalahan jaringan saat membuat akun.");
    } finally {
      setCreatingUser(false);
    }
  };

  const handleQuickUpdate = async (
    member: TeamMemberRow,
    patch: { role?: AdminRole; is_active?: boolean }
  ) => {
    if (busyUserIds.has(member.id)) return;
    setBusyUserIds((prev) => {
      const next = new Set(prev);
      next.add(member.id);
      return next;
    });
    setTeamFeedback(null);

    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: member.id, ...patch }),
      });

      const json = (await res.json().catch(() => ({}))) as {
        user?: TeamMemberRow;
        error?: string;
      };

      if (!res.ok || !json.user) {
        setTeamFeedback({
          type: "error",
          message: json.error ?? "Gagal memperbarui data user.",
        });
        return;
      }

      setUsers((prev) =>
        prev.map((item) => (item.id === member.id ? json.user! : item))
      );
      setTeamFeedback({
        type: "success",
        message: `Data "${json.user.full_name || json.user.email}" berhasil diperbarui.`,
      });
      router.refresh();
    } catch {
      setTeamFeedback({
        type: "error",
        message: "Terjadi kesalahan jaringan saat memperbarui user.",
      });
    } finally {
      setBusyUserIds((prev) => {
        const next = new Set(prev);
        next.delete(member.id);
        return next;
      });
    }
  };

  const handleSaveEditModal = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editForm) return;
    setEditError(null);

    if (editForm.password.length > 0 && editForm.password.length < 8) {
      setEditError("Password baru minimal harus 8 karakter.");
      return;
    }

    setUpdatingUser(true);

    const isSelf = editForm.id === currentUserId;

    try {
      const payload: Record<string, unknown> = {
        id: editForm.id,
        full_name: editForm.full_name.trim(),
        email: editForm.email.trim().toLowerCase(),
      };

      if (!isSelf) {
        payload.role = editForm.role;
        payload.is_active = editForm.is_active;
      }

      if (editForm.password.length > 0) {
        payload.password = editForm.password;
      }

      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = (await res.json().catch(() => ({}))) as {
        user?: TeamMemberRow;
        error?: string;
      };

      if (!res.ok || !json.user) {
        setEditError(json.error ?? "Gagal menyimpan perubahan user.");
        return;
      }

      setUsers((prev) =>
        prev.map((item) => (item.id === editForm.id ? json.user! : item))
      );
      setEditForm(null);
      setTeamFeedback({
        type: "success",
        message:
          editForm.password.length > 0
            ? `Profil & password "${json.user.full_name || json.user.email}" berhasil diperbarui.`
            : `Profil "${json.user.full_name || json.user.email}" berhasil diperbarui.`,
      });
      router.refresh();
    } catch {
      setEditError("Terjadi kesalahan jaringan saat memperbarui user.");
    } finally {
      setUpdatingUser(false);
    }
  };

  const handleSaveSiteSettings = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSettingsFeedback(null);

    const parsedRate = Number(siteForm.kpr_interest_rate);
    if (!Number.isFinite(parsedRate) || parsedRate < 0 || parsedRate > 30) {
      setSettingsFeedback({
        type: "error",
        message: "Suku bunga KPR default harus antara 0% hingga 30%.",
      });
      return;
    }

    const cleanedWhatsapp = siteForm.whatsapp_number.replace(/[^0-9]/g, "");
    if (cleanedWhatsapp.length < 9 || cleanedWhatsapp.length > 16) {
      setSettingsFeedback({
        type: "error",
        message:
          "Nomor WhatsApp marketing harus terdiri dari 9–16 digit angka (misal: 6285121186505).",
      });
      return;
    }

    const socialInputs = [
      { label: "Instagram", raw: siteForm.instagram_url.trim() },
      { label: "TikTok", raw: siteForm.tiktok_url.trim() },
      { label: "Facebook", raw: siteForm.facebook_url.trim() },
    ];

    for (const item of socialInputs) {
      if (item.raw && !sanitizeHttpUrl(item.raw)) {
        setSettingsFeedback({
          type: "error",
          message: `Tautan ${item.label} harus menggunakan protokol https:// atau http:// yang valid.`,
        });
        return;
      }
    }

    const trimmedKnowledge = siteForm.ai_knowledge.trim();
    if (trimmedKnowledge.length > 2000) {
      setSettingsFeedback({
        type: "error",
        message: "Knowledge Base NIRA AI maksimal 2.000 karakter.",
      });
      return;
    }

    setSavingSettings(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.from("site_settings").upsert(
        {
          id: 1,
          company_name: siteForm.company_name.trim(),
          whatsapp_number: cleanedWhatsapp,
          office_address: siteForm.office_address.trim(),
          operating_hours: siteForm.operating_hours.trim(),
          kpr_interest_rate: parsedRate,
          instagram_url: sanitizeHttpUrl(siteForm.instagram_url),
          tiktok_url: sanitizeHttpUrl(siteForm.tiktok_url),
          facebook_url: sanitizeHttpUrl(siteForm.facebook_url),
          ai_knowledge: trimmedKnowledge,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      );

      if (error) {
        throw error;
      }

      setSiteForm((prev) => ({
        ...prev,
        whatsapp_number: cleanedWhatsapp,
        instagram_url: sanitizeHttpUrl(prev.instagram_url),
        tiktok_url: sanitizeHttpUrl(prev.tiktok_url),
        facebook_url: sanitizeHttpUrl(prev.facebook_url),
        ai_knowledge: trimmedKnowledge,
      }));
      setSettingsFeedback({
        type: "success",
        message: "Pengaturan website berhasil disimpan ke Supabase.",
      });
      router.refresh();
    } catch (err) {
      setSettingsFeedback({
        type: "error",
        message: formatAdminError(err, "Gagal menyimpan pengaturan website."),
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const normalizedSearch = (userSearch || globalSearch).trim().toLowerCase();
  const filteredUsers = users.filter(
    (u) =>
      !normalizedSearch ||
      (u.full_name ?? "").toLowerCase().includes(normalizedSearch) ||
      u.email.toLowerCase().includes(normalizedSearch) ||
      u.role.toLowerCase().includes(normalizedSearch)
  );

  const activeUsersCount = users.filter((u) => u.is_active).length;
  const superAdminCount = users.filter(
    (u) => normalizeAdminRole(u.role) === "super_admin"
  ).length;

  return (
    <div className="space-y-5">
      {/* Standalone Page Header (completely separated between Tim & Agen vs Pengaturan) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl adm-badge-gold border flex items-center justify-center shrink-0">
            {mode === "team" ? (
              <UsersIcon className="w-5 h-5" />
            ) : (
              <SettingsIcon className="w-5 h-5" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-sans text-lg sm:text-xl font-bold text-[var(--adm-text)] leading-tight">
                {mode === "team" ? "Tim & Agen" : "Pengaturan Website"}
              </h1>
              {mode === "team" && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold tabular-nums adm-badge-gold border">
                  {users.length} anggota
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--adm-text-muted)] mt-0.5">
              {mode === "team"
                ? "Kelola daftar anggota tim, hak akses role, status aktif, dan akun admin."
                : "Atur profil situs, nomor WhatsApp marketing, suku bunga KPR, media sosial, dan informasi NIRA."}
            </p>
          </div>
        </div>

        {mode === "team" && (
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-xl bg-[var(--adm-primary)] hover:bg-[var(--adm-primary-hover)] text-[var(--adm-primary-fg)] text-xs font-semibold transition-colors shadow-xs cursor-pointer self-start sm:self-auto shrink-0"
          >
            <PlusIcon className="w-3.5 h-3.5" />
            <span>Tambah Anggota Tim</span>
          </button>
        )}
      </div>

      {/* SECTION 1: TIM & AGEN ONLY */}
      {mode === "team" && (
        <div className="space-y-5">
          {teamFeedback && (
            <div
              role="status"
              className={`rounded-2xl px-4 py-3 flex items-center justify-between gap-4 border text-xs sm:text-sm font-medium ${
                teamFeedback.type === "success"
                  ? "adm-badge-emerald"
                  : "adm-badge-rose"
              }`}
            >
              <span>{teamFeedback.message}</span>
              <button
                type="button"
                onClick={() => setTeamFeedback(null)}
                className="text-xs font-bold opacity-80 hover:opacity-100 cursor-pointer shrink-0"
              >
                Tutup
              </button>
            </div>
          )}

          {/* 3 Compact Dashboard-Style KPI Cards */}
          <section
            aria-label="Ringkasan tim admin"
            className="grid grid-cols-1 sm:grid-cols-3 gap-4"
          >
            <div className="rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] overflow-hidden">
              <div className="p-4 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[var(--adm-text-muted)]">
                    Total Anggota Tim
                  </p>
                  <p className="mt-1.5 text-2xl font-sans font-bold tracking-tight tabular-nums text-[var(--adm-text)]">
                    {users.length}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl adm-badge-gold border flex items-center justify-center shrink-0">
                  <UsersIcon className="w-5 h-5" />
                </div>
              </div>
              <p className="px-4 py-2.5 bg-[var(--adm-surface-subtle)] border-t border-[var(--adm-border)] text-[11px] text-[var(--adm-text-muted)]">
                Akun terdaftar pada panel admin
              </p>
            </div>

            <div className="rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] overflow-hidden">
              <div className="p-4 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[var(--adm-text-muted)]">
                    Akun Aktif
                  </p>
                  <p className="mt-1.5 text-2xl font-sans font-bold tracking-tight tabular-nums text-[var(--adm-text)]">
                    {activeUsersCount}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl adm-badge-emerald border flex items-center justify-center shrink-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                </div>
              </div>
              <p className="px-4 py-2.5 bg-[var(--adm-surface-subtle)] border-t border-[var(--adm-border)] text-[11px] text-[var(--adm-text-muted)] tabular-nums">
                {users.length - activeUsersCount} akun berstatus nonaktif
              </p>
            </div>

            <div className="rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] overflow-hidden">
              <div className="p-4 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[var(--adm-text-muted)]">
                    Super Admin
                  </p>
                  <p className="mt-1.5 text-2xl font-sans font-bold tracking-tight tabular-nums text-[var(--adm-text)]">
                    {superAdminCount}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl adm-badge-indigo border flex items-center justify-center shrink-0">
                  <SettingsIcon className="w-5 h-5" />
                </div>
              </div>
              <p className="px-4 py-2.5 bg-[var(--adm-surface-subtle)] border-t border-[var(--adm-border)] text-[11px] text-[var(--adm-text-muted)]">
                Akses penuh pengaturan &amp; manajemen user
              </p>
            </div>
          </section>

          <section className="bg-[var(--adm-surface)] rounded-2xl border border-[var(--adm-border)] overflow-hidden">
            <div className="p-5 border-b border-[var(--adm-border)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="font-sans text-base font-bold text-[var(--adm-text)]">
                  Daftar Anggota Tim &amp; Akses Role
                </h2>
                <p className="text-xs text-[var(--adm-text-muted)] mt-0.5">
                  Ubah role atau status aktif langsung pada baris anggota.
                </p>
              </div>

              <div className="relative w-full sm:w-64 shrink-0">
                <SearchIcon className="w-4 h-4 text-[var(--adm-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  placeholder="Cari nama, email, atau role..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  className="w-full h-9 pl-9 pr-3 rounded-xl border border-[var(--adm-border)] bg-[var(--adm-input-bg)] text-xs sm:text-sm text-[var(--adm-text)] placeholder:text-[var(--adm-text-muted)] focus:outline-none focus:border-[#C8A15A] focus:ring-2 focus:ring-[#C8A15A]/20 transition-colors"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[var(--adm-surface-subtle)] border-b border-[var(--adm-border)] text-[var(--adm-text-muted)] text-[11px] uppercase tracking-wider">
                    <th className="py-3.5 px-5 font-semibold">Nama &amp; Email</th>
                    <th className="py-3.5 px-4 font-semibold">Role Akses</th>
                    <th className="py-3.5 px-4 font-semibold">Status Akun</th>
                    <th className="py-3.5 px-5 font-semibold text-right">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--adm-border)] text-sm">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-14 px-6 text-center text-[var(--adm-text-muted)]"
                      >
                        Tidak ada anggota tim yang cocok dengan pencarian Anda.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((member) => {
                      const isSelf = member.id === currentUserId;
                      const isBusy = busyUserIds.has(member.id);
                      const normalizedRole = normalizeAdminRole(member.role);
                      const roleMeta = getRoleBadgeMeta(normalizedRole);
                      const displayName =
                        member.full_name?.trim() ||
                        member.email.split("@")[0] ||
                        "User";

                      return (
                        <tr
                          key={member.id}
                          className="hover:bg-[var(--adm-surface-subtle)] transition-colors"
                        >
                          {/* Nama & Email */}
                          <td className="py-4 px-5">
                            <div className="flex items-center gap-3 min-w-[220px]">
                              <span className="w-9 h-9 rounded-full bg-[#C8A15A]/18 border border-[var(--adm-border-strong)] text-[var(--adm-gold)] text-xs font-bold flex items-center justify-center shrink-0">
                                {displayName.charAt(0).toUpperCase()}
                              </span>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <p className="font-semibold text-[var(--adm-text)] truncate">
                                    {displayName}
                                  </p>
                                  {isSelf && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#C8A15A]/20 text-[var(--adm-gold)] border border-[var(--adm-border-strong)]">
                                      Anda
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-[var(--adm-text-muted)] truncate">
                                  {member.email}
                                </p>
                              </div>
                            </div>
                          </td>

                          {/* Quick Role Dropdown */}
                          <td className="py-4 px-4 whitespace-nowrap">
                            {isSelf ? (
                              <span
                                title="Role akun Anda sendiri terkunci agar tidak kehilangan akses Super Admin"
                                className={`inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-semibold ${roleMeta.badgeClass}`}
                              >
                                {roleMeta.label}
                              </span>
                            ) : (
                              <select
                                aria-label={`Ubah role ${displayName}`}
                                value={normalizedRole}
                                disabled={isBusy}
                                onChange={(e) =>
                                  handleQuickUpdate(member, {
                                    role: e.target.value as AdminRole,
                                  })
                                }
                                className="h-9 px-3 rounded-lg border border-[var(--adm-border)] bg-[var(--adm-input-bg)] text-xs font-semibold text-[var(--adm-text)] focus:outline-none focus:border-[#C8A15A] cursor-pointer disabled:opacity-50"
                              >
                                {ADMIN_ROLES.map((roleOption) => (
                                  <option
                                    key={roleOption}
                                    value={roleOption}
                                    
                                  >
                                    {getRoleBadgeMeta(roleOption).label}
                                  </option>
                                ))}
                              </select>
                            )}
                          </td>

                          {/* Active / Inactive Toggle */}
                          <td className="py-4 px-4 whitespace-nowrap">
                            <button
                              type="button"
                              disabled={isSelf || isBusy}
                              onClick={() =>
                                handleQuickUpdate(member, {
                                  is_active: !member.is_active,
                                })
                              }
                              title={
                                isSelf
                                  ? "Akun Super Admin yang sedang login tidak dapat dinonaktifkan"
                                  : member.is_active
                                    ? "Klik untuk menonaktifkan akun"
                                    : "Klik untuk mengaktifkan kembali akun"
                              }
                              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                                isSelf
                                  ? "adm-badge-emerald border opacity-75 cursor-not-allowed"
                                  : member.is_active
                                    ? "adm-badge-emerald border hover:opacity-85 cursor-pointer"
                                    : "adm-badge-rose border hover:opacity-85 cursor-pointer"
                              }`}
                            >
                              <span
                                className={`w-2 h-2 rounded-full ${
                                  member.is_active
                                    ? "bg-emerald-400"
                                    : "bg-rose-400"
                                }`}
                              />
                              <span>
                                {member.is_active ? "Aktif" : "Nonaktif"}
                              </span>
                            </button>
                          </td>

                          {/* Actions */}
                          <td className="py-4 px-5 whitespace-nowrap text-right">
                            <button
                              type="button"
                              onClick={() => openEditModal(member)}
                              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[var(--adm-border)] bg-[var(--adm-surface)] hover:bg-[var(--adm-surface-hover)] hover:border-[var(--adm-border-strong)] text-xs font-semibold text-[var(--adm-text-secondary)] hover:text-[var(--adm-text)] transition-colors cursor-pointer"
                            >
                              <EditIcon className="w-3.5 h-3.5" />
                              <span>Edit / Reset Password</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* SECTION 2: PENGATURAN WEBSITE ONLY (3 Clean Dashboard-Style Cards) */}
      {mode === "website" && (
        <div className="space-y-5 w-full">
          {settingsFeedback && (
            <div
              role="status"
              className={`rounded-2xl px-4 py-3 flex items-center justify-between gap-4 border text-xs sm:text-sm font-medium ${
                settingsFeedback.type === "success"
                  ? "adm-badge-emerald"
                  : "adm-badge-rose"
              }`}
            >
              <span>{settingsFeedback.message}</span>
              <button
                type="button"
                onClick={() => setSettingsFeedback(null)}
                className="text-xs font-bold opacity-80 hover:opacity-100 cursor-pointer shrink-0"
              >
                Tutup
              </button>
            </div>
          )}

          <form onSubmit={handleSaveSiteSettings} className="space-y-5">
            {/* Card 1: Profil Situs & Kontak Marketing */}
            <section className="rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] overflow-hidden">
              <div className="px-5 sm:px-6 py-4 border-b border-[var(--adm-border)]">
                <h2 className="font-sans text-base font-bold text-[var(--adm-text)]">
                  Profil Situs &amp; Kontak Marketing
                </h2>
                <p className="text-xs text-[var(--adm-text-muted)] mt-0.5">
                  Identitas perusahaan, nomor WhatsApp resmi, alamat kantor, dan
                  suku bunga default kalkulator KPR.
                </p>
              </div>

              <div className="p-5 sm:p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="setting-company-name"
                      className="block text-xs font-semibold text-[var(--adm-text-secondary)] mb-1.5"
                    >
                      Nama Perusahaan *
                    </label>
                    <input
                      id="setting-company-name"
                      type="text"
                      required
                      value={siteForm.company_name}
                      onChange={(e) =>
                        setSiteForm((prev) => ({
                          ...prev,
                          company_name: e.target.value,
                        }))
                      }
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="setting-whatsapp"
                      className="block text-xs font-semibold text-[var(--adm-text-secondary)] mb-1.5"
                    >
                      Nomor WhatsApp Marketing (628...) *
                    </label>
                    <input
                      id="setting-whatsapp"
                      type="tel"
                      required
                      placeholder="6285121186505"
                      value={siteForm.whatsapp_number}
                      onChange={(e) =>
                        setSiteForm((prev) => ({
                          ...prev,
                          whatsapp_number: e.target.value,
                        }))
                      }
                      className={`${INPUT_CLASS} font-mono tabular-nums`}
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="setting-office-address"
                    className="block text-xs font-semibold text-[var(--adm-text-secondary)] mb-1.5"
                  >
                    Alamat Kantor
                  </label>
                  <textarea
                    id="setting-office-address"
                    rows={2}
                    value={siteForm.office_address}
                    onChange={(e) =>
                      setSiteForm((prev) => ({
                        ...prev,
                        office_address: e.target.value,
                      }))
                    }
                    className={TEXTAREA_CLASS}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="setting-operating-hours"
                      className="block text-xs font-semibold text-[var(--adm-text-secondary)] mb-1.5"
                    >
                      Jam Operasional
                    </label>
                    <input
                      id="setting-operating-hours"
                      type="text"
                      placeholder="Senin - Minggu, 08.00 - 17.00 WIB"
                      value={siteForm.operating_hours}
                      onChange={(e) =>
                        setSiteForm((prev) => ({
                          ...prev,
                          operating_hours: e.target.value,
                        }))
                      }
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="setting-kpr-rate"
                      className="block text-xs font-semibold text-[var(--adm-text-secondary)] mb-1.5"
                    >
                      Suku Bunga KPR Default (%)
                    </label>
                    <input
                      id="setting-kpr-rate"
                      type="number"
                      step="0.01"
                      min="0"
                      max="30"
                      required
                      value={siteForm.kpr_interest_rate}
                      onChange={(e) =>
                        setSiteForm((prev) => ({
                          ...prev,
                          kpr_interest_rate: e.target.value,
                        }))
                      }
                      className={`${INPUT_CLASS} tabular-nums`}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Card 2: Tautan Media Sosial */}
            <section className="rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] overflow-hidden">
              <div className="px-5 sm:px-6 py-4 border-b border-[var(--adm-border)]">
                <h2 className="font-sans text-base font-bold text-[var(--adm-text)]">
                  Tautan Media Sosial
                </h2>
                <p className="text-xs text-[var(--adm-text-muted)] mt-0.5">
                  Tautan resmi yang ditampilkan di halaman beranda dan footer
                  website.
                </p>
              </div>

              <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="setting-instagram"
                    className="block text-xs font-semibold text-[var(--adm-text-secondary)] mb-1.5"
                  >
                    Instagram
                  </label>
                  <input
                    id="setting-instagram"
                    type="url"
                    placeholder="https://www.instagram.com/..."
                    value={siteForm.instagram_url}
                    onChange={(e) =>
                      setSiteForm((prev) => ({
                        ...prev,
                        instagram_url: e.target.value,
                      }))
                    }
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label
                    htmlFor="setting-tiktok"
                    className="block text-xs font-semibold text-[var(--adm-text-secondary)] mb-1.5"
                  >
                    TikTok
                  </label>
                  <input
                    id="setting-tiktok"
                    type="url"
                    placeholder="https://www.tiktok.com/@..."
                    value={siteForm.tiktok_url}
                    onChange={(e) =>
                      setSiteForm((prev) => ({
                        ...prev,
                        tiktok_url: e.target.value,
                      }))
                    }
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label
                    htmlFor="setting-facebook"
                    className="block text-xs font-semibold text-[var(--adm-text-secondary)] mb-1.5"
                  >
                    Facebook
                  </label>
                  <input
                    id="setting-facebook"
                    type="url"
                    placeholder="https://www.facebook.com/..."
                    value={siteForm.facebook_url}
                    onChange={(e) =>
                      setSiteForm((prev) => ({
                        ...prev,
                        facebook_url: e.target.value,
                      }))
                    }
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </section>

            {/* Card 3: Basis Pengetahuan NIRA AI + Save Footer */}
            <section className="rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] overflow-hidden">
              <div className="px-5 sm:px-6 py-4 border-b border-[var(--adm-border)] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-sans text-base font-bold text-[var(--adm-text)]">
                    Knowledge Base &amp; Promo NIRA AI
                  </h2>
                  <p className="text-xs text-[var(--adm-text-muted)] mt-0.5">
                    Perubahan di sini langsung dibaca oleh asisten virtual NIRA
                    secara real-time.
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold tabular-nums adm-badge-gold border">
                  {siteForm.ai_knowledge.length} / 2.000 karakter
                </span>
              </div>

              <div className="p-5 sm:p-6">
                <label htmlFor="setting-ai-knowledge" className="sr-only">
                  Knowledge Base &amp; Info Promo AI
                </label>
                <textarea
                  id="setting-ai-knowledge"
                  rows={7}
                  maxLength={2000}
                  placeholder="Contoh:&#10;- Promo bulan ini: KPR DP 0%, All-in Booking Fee Rp 1 juta, bebas biaya BPHTB & AJB.&#10;- Bank rekanan: BSI, BTN Syariah, BCA, Mandiri, BTN.&#10;- Syarat KPR: KTP, KK, slip gaji 3 bulan terakhir / rekening koran usaha."
                  value={siteForm.ai_knowledge}
                  onChange={(e) =>
                    setSiteForm((prev) => ({
                      ...prev,
                      ai_knowledge: e.target.value,
                    }))
                  }
                  className={TEXTAREA_CLASS}
                />
              </div>

              <div className="px-5 sm:px-6 py-3.5 bg-[var(--adm-surface-subtle)] border-t border-[var(--adm-border)] flex items-center justify-between gap-4">
                <p className="text-xs text-[var(--adm-text-muted)]">
                  Semua perubahan langsung diterapkan ke website publik.
                </p>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="inline-flex items-center justify-center h-9 px-5 rounded-xl bg-[var(--adm-primary)] hover:bg-[var(--adm-primary-hover)] text-[var(--adm-primary-fg)] text-xs sm:text-sm font-semibold shadow-xs transition-colors disabled:opacity-60 cursor-pointer shrink-0"
                >
                  {savingSettings ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </section>
          </form>
        </div>
      )}

      {/* MODAL: TAMBAH ANGGOTA TIM (Portaled to document.body at z-[100]) */}
      <AdminModalPortal
        open={isAddModalOpen}
        ariaLabel="Tambah Anggota Tim"
        onBackdropClick={() => !creatingUser && setIsAddModalOpen(false)}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="bg-[var(--adm-surface)] w-full max-w-lg rounded-2xl shadow-2xl border border-[var(--adm-border)] overflow-hidden flex flex-col max-h-[90vh]"
        >
              <div className="bg-[var(--adm-surface-subtle)] border-b border-[var(--adm-border)] text-[var(--adm-text)] px-6 py-4 flex items-center justify-between shrink-0">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--adm-gold)]">
                    Manajemen Tim
                  </p>
                  <h3 className="font-sans text-lg font-bold mt-0.5 text-[var(--adm-text)]">
                    Tambah Anggota Tim Baru
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => !creatingUser && setIsAddModalOpen(false)}
                  className="w-9 h-9 rounded-xl bg-[var(--adm-surface)] hover:bg-[var(--adm-surface-hover)] border border-[var(--adm-border)] text-[var(--adm-text-secondary)] hover:text-[var(--adm-text)] flex items-center justify-center transition-colors cursor-pointer"
                  aria-label="Tutup modal"
                >
                  <CloseIcon className="w-5 h-5" />
                </button>
              </div>

              <form
                id="create-team-member-form"
                onSubmit={handleCreateMember}
                className="p-6 flex-1 min-h-0 overflow-y-auto space-y-4"
              >
                {createError && (
                  <div className="rounded-xl adm-badge-rose border px-4 py-3 text-sm font-medium">
                    {createError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--adm-text-secondary)] mb-1.5">
                    Nama Lengkap *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Andi Pratama"
                    value={createForm.full_name}
                    onChange={(e) =>
                      setCreateForm((prev) => ({
                        ...prev,
                        full_name: e.target.value,
                      }))
                    }
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--adm-text-secondary)] mb-1.5">
                    Email *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="andi@nusantaraindahproperty.com"
                    value={createForm.email}
                    onChange={(e) =>
                      setCreateForm((prev) => ({
                        ...prev,
                        email: e.target.value,
                      }))
                    }
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--adm-text-secondary)] mb-1.5">
                    Password * (min. 8 karakter)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    maxLength={128}
                    placeholder="••••••••"
                    value={createForm.password}
                    onChange={(e) =>
                      setCreateForm((prev) => ({
                        ...prev,
                        password: e.target.value,
                      }))
                    }
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--adm-text-secondary)] mb-1.5">
                    Role Akses *
                  </label>
                  <select
                    value={createForm.role}
                    onChange={(e) =>
                      setCreateForm((prev) => ({
                        ...prev,
                        role: e.target.value as AdminRole,
                      }))
                    }
                    className={INPUT_CLASS}
                  >
                    {ADMIN_ROLES.map((roleOption) => (
                      <option
                        key={roleOption}
                        value={roleOption}
                        
                      >
                        {getRoleBadgeMeta(roleOption).label}
                      </option>
                    ))}
                  </select>
                </div>
              </form>

              <div className="px-6 py-4 bg-[var(--adm-surface-subtle)] border-t border-[var(--adm-border)] flex items-center justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  disabled={creatingUser}
                  onClick={() => setIsAddModalOpen(false)}
                  className="h-9 px-4 rounded-xl border border-[var(--adm-border)] bg-[var(--adm-surface)] hover:bg-[var(--adm-surface-hover)] text-xs sm:text-sm font-semibold text-[var(--adm-text-secondary)] hover:text-[var(--adm-text)] transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  form="create-team-member-form"
                  disabled={creatingUser}
                  className="h-9 px-5 rounded-xl bg-[var(--adm-primary)] hover:bg-[var(--adm-primary-hover)] text-[var(--adm-primary-fg)] text-xs sm:text-sm font-semibold disabled:opacity-60 transition-colors shadow-xs cursor-pointer"
                >
                  {creatingUser ? "Membuat..." : "Buat Akun"}
                </button>
              </div>
        </div>
      </AdminModalPortal>

      {/* MODAL: EDIT / RESET PASSWORD (Portaled to document.body at z-[100]) */}
      <AdminModalPortal
        open={Boolean(editForm)}
        ariaLabel="Edit Anggota Tim"
        onBackdropClick={() => !updatingUser && setEditForm(null)}
      >
        {editForm && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[var(--adm-surface)] w-full max-w-lg rounded-2xl shadow-2xl border border-[var(--adm-border)] overflow-hidden flex flex-col max-h-[90vh]"
          >
              <div className="bg-[var(--adm-surface-subtle)] border-b border-[var(--adm-border)] text-[var(--adm-text)] px-6 py-4 flex items-center justify-between shrink-0">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--adm-gold)]">
                    Edit &amp; Reset Password
                  </p>
                  <h3 className="font-sans text-lg font-bold mt-0.5 truncate text-[var(--adm-text)]">
                    {editForm.full_name || editForm.email}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => !updatingUser && setEditForm(null)}
                  className="w-9 h-9 rounded-xl bg-[var(--adm-surface)] hover:bg-[var(--adm-surface-hover)] border border-[var(--adm-border)] text-[var(--adm-text-secondary)] hover:text-[var(--adm-text)] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  aria-label="Tutup modal"
                >
                  <CloseIcon className="w-5 h-5" />
                </button>
              </div>

              <form
                id="edit-team-member-form"
                onSubmit={handleSaveEditModal}
                className="p-6 flex-1 min-h-0 overflow-y-auto space-y-4"
              >
                {editError && (
                  <div className="rounded-xl adm-badge-rose border px-4 py-3 text-sm font-medium">
                    {editError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--adm-text-secondary)] mb-1.5">
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.full_name}
                    onChange={(e) =>
                      setEditForm((prev) =>
                        prev ? { ...prev, full_name: e.target.value } : null
                      )
                    }
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--adm-text-secondary)] mb-1.5">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    value={editForm.email}
                    onChange={(e) =>
                      setEditForm((prev) =>
                        prev ? { ...prev, email: e.target.value } : null
                      )
                    }
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--adm-text-secondary)] mb-1.5">
                    Role Akses
                  </label>
                  <select
                    value={editForm.role}
                    disabled={editForm.id === currentUserId}
                    onChange={(e) =>
                      setEditForm((prev) =>
                        prev
                          ? { ...prev, role: e.target.value as AdminRole }
                          : null
                      )
                    }
                    className={`${INPUT_CLASS} disabled:opacity-50`}
                  >
                    {ADMIN_ROLES.map((roleOption) => (
                      <option
                        key={roleOption}
                        value={roleOption}
                        
                      >
                        {getRoleBadgeMeta(roleOption).label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--adm-text-secondary)] mb-1.5">
                    Password Baru{" "}
                    <span className="text-[var(--adm-text-muted)] font-normal normal-case tracking-normal">
                      (opsional — kosongkan jika tidak diubah)
                    </span>
                  </label>
                  <input
                    type="password"
                    minLength={8}
                    maxLength={128}
                    placeholder="Minimal 8 karakter"
                    value={editForm.password}
                    onChange={(e) =>
                      setEditForm((prev) =>
                        prev ? { ...prev, password: e.target.value } : null
                      )
                    }
                    className={INPUT_CLASS}
                  />
                </div>

                {editForm.id !== currentUserId && (
                  <label className="inline-flex items-center gap-2.5 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={editForm.is_active}
                      onChange={(e) =>
                        setEditForm((prev) =>
                          prev
                            ? { ...prev, is_active: e.target.checked }
                            : null
                        )
                      }
                      className="w-4 h-4 accent-[#C8A15A] rounded"
                    />
                    <span className="text-sm font-medium text-[var(--adm-text)]">
                      Akun Aktif (bisa login ke dashboard)
                    </span>
                  </label>
                )}
              </form>

              <div className="px-6 py-4 bg-[var(--adm-surface-subtle)] border-t border-[var(--adm-border)] flex items-center justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  disabled={updatingUser}
                  onClick={() => setEditForm(null)}
                  className="h-9 px-4 rounded-xl border border-[var(--adm-border)] bg-[var(--adm-surface)] hover:bg-[var(--adm-surface-hover)] text-xs sm:text-sm font-semibold text-[var(--adm-text-secondary)] hover:text-[var(--adm-text)] transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  form="edit-team-member-form"
                  disabled={updatingUser}
                  className="h-9 px-5 rounded-xl bg-[var(--adm-primary)] hover:bg-[var(--adm-primary-hover)] text-[var(--adm-primary-fg)] text-xs sm:text-sm font-semibold disabled:opacity-60 transition-colors shadow-xs cursor-pointer"
                >
                  {updatingUser ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
          </div>
        )}
      </AdminModalPortal>
    </div>
  );
}
