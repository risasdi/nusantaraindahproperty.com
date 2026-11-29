"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  formatAdminError,
  LEAD_STATUSES,
  type DbLead,
} from "@/lib/admin-constants";
import { formatDateTimeWIB } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import { useAdminActions } from "./AdminShell";
import AdminModalPortal from "./AdminModalPortal";
import {
  AwardIcon,
  BellIcon,
  CalendarIcon,
  MessageSquareIcon,
  SearchIcon,
  SparklesIcon,
  TrashIcon,
  UsersIcon,
  WhatsAppIcon,
} from "./AdminIcons";

function getStatusSelectClasses(status: string): string {
  switch (status) {
    case "Baru":
      return "adm-badge-sky";
    case "Dihubungi":
      return "adm-badge-amber";
    case "Survei":
      return "adm-badge-indigo";
    case "Closing":
      return "adm-badge-emerald";
    case "Batal":
      return "adm-badge-rose";
    default:
      return "bg-[var(--adm-surface-subtle)] text-[var(--adm-text)] border-[var(--adm-border)]";
  }
}

function buildWhatsAppUrl(lead: DbLead): string {
  let digits = lead.whatsapp.replace(/[^0-9]/g, "");
  if (digits.startsWith("0")) {
    digits = `62${digits.slice(1)}`;
  } else if (digits.startsWith("8")) {
    digits = `62${digits}`;
  }

  const greeting = lead.property_title
    ? `Halo Bapak/Ibu ${lead.name}, terima kasih telah menghubungi Nusantara Indah Property terkait ${lead.property_title}. Apakah ada informasi lebih lanjut atau jadwal survei lokasi yang bisa kami bantu?`
    : `Halo Bapak/Ibu ${lead.name}, terima kasih telah menghubungi Nusantara Indah Property. Apakah ada informasi properti atau jadwal survei yang bisa kami bantu?`;

  return `https://wa.me/${digits}?text=${encodeURIComponent(greeting)}`;
}

interface AdminLeadsDashboardProps {
  initialLeads: DbLead[];
  initialError: string | null;
  initialStatusFilter?: string;
  viewMode?: "all" | "inbox";
}

export default function AdminLeadsDashboard({
  initialLeads,
  initialError,
  initialStatusFilter = "all",
  viewMode = "all",
}: AdminLeadsDashboardProps) {
  const router = useRouter();
  const { permissions, globalSearch } = useAdminActions();
  const { canUpdateLeads, canDeleteLeads } = permissions;

  const [leads, setLeads] = useState<DbLead[]>(initialLeads);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>(initialStatusFilter);
  const [updatingStatusIds, setUpdatingStatusIds] = useState<Set<string>>(
    () => new Set()
  );
  const [deleteTarget, setDeleteTarget] = useState<DbLead | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(
    initialError
      ? {
          type: "error",
          message: "Gagal memuat data leads dari Supabase. Silakan muat ulang halaman.",
        }
      : null
  );

  // Lock body scroll & close modal on Escape key
  useEffect(() => {
    if (!deleteTarget) return;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !deleting) {
        setDeleteTarget(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [deleteTarget, deleting]);

  const handleStatusChange = async (lead: DbLead, nextStatus: string) => {
    if (!canUpdateLeads || updatingStatusIds.has(lead.id)) return;
    const prevStatus = lead.status;
    setUpdatingStatusIds((prev) => {
      const next = new Set(prev);
      next.add(lead.id);
      return next;
    });
    setLeads((prev) =>
      prev.map((item) =>
        item.id === lead.id ? { ...item, status: nextStatus } : item
      )
    );

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("leads")
        .update({ status: nextStatus })
        .eq("id", lead.id);

      if (error) throw error;

      setFeedback({
        type: "success",
        message: `Status lead "${lead.name}" diperbarui menjadi ${nextStatus}.`,
      });
      router.refresh();
    } catch (err) {
      setLeads((prev) =>
        prev.map((item) =>
          item.id === lead.id ? { ...item, status: prevStatus } : item
        )
      );
      setFeedback({
        type: "error",
        message: formatAdminError(err, "Gagal memperbarui status lead."),
      });
    } finally {
      setUpdatingStatusIds((prev) => {
        const next = new Set(prev);
        next.delete(lead.id);
        return next;
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !canDeleteLeads) return;
    setDeleting(true);

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("leads")
        .delete()
        .eq("id", deleteTarget.id);

      if (error) throw error;

      setLeads((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setFeedback({
        type: "success",
        message: `Lead "${deleteTarget.name}" berhasil dihapus.`,
      });
      setDeleteTarget(null);
      router.refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        message: formatAdminError(err, "Gagal menghapus data lead."),
      });
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  // KPI metrics
  const totalLeads = leads.length;
  const newLeads = leads.filter((l) => l.status === "Baru").length;
  const inProgressLeads = leads.filter(
    (l) => l.status === "Dihubungi" || l.status === "Survei"
  ).length;
  const closingLeads = leads.filter((l) => l.status === "Closing").length;

  // Filtering (combines local search + global topbar search)
  const normalizedQuery = (searchQuery || globalSearch).trim().toLowerCase();
  const filteredLeads = leads.filter((lead) => {
    const matchesStatus =
      statusFilter === "all" || lead.status === statusFilter;
    const matchesSearch =
      !normalizedQuery ||
      lead.name.toLowerCase().includes(normalizedQuery) ||
      lead.whatsapp.toLowerCase().includes(normalizedQuery) ||
      (lead.property_title ?? "").toLowerCase().includes(normalizedQuery) ||
      (lead.message ?? "").toLowerCase().includes(normalizedQuery);

    return matchesStatus && matchesSearch;
  });

  const isInboxView = viewMode === "inbox";
  const isViewingInboxNew = isInboxView || statusFilter === "Baru";

  return (
    <div className="space-y-5">
      {/* Contextual Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-sans text-lg sm:text-xl font-bold text-[var(--adm-text)] leading-tight">
              {isInboxView ? "Pesan Masuk" : "Leads & Klien CRM"}
            </h1>
            {isInboxView && newLeads > 0 && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold tabular-nums adm-badge-sky border">
                {newLeads} belum dibalas
              </span>
            )}
          </div>
          <p className="text-xs text-[var(--adm-text-muted)] mt-0.5">
            {isInboxView
              ? "Daftar pesan dan pertanyaan baru dari calon pembeli yang belum dibalas."
              : "Pantau seluruh calon pembeli, perbarui status follow-up, dan hubungi langsung via WhatsApp."}
          </p>
        </div>

        {isInboxView ? (
          <Link
            href="/admin/leads"
            prefetch={true}
            className="inline-flex items-center justify-center h-9 px-3.5 rounded-xl border border-[var(--adm-border)] bg-[var(--adm-surface)] hover:bg-[var(--adm-surface-hover)] text-xs font-semibold text-[var(--adm-text-secondary)] hover:text-[var(--adm-text)] transition-colors self-start sm:self-auto"
          >
            Lihat Semua Leads ({totalLeads})
          </Link>
        ) : (
          statusFilter === "Baru" && (
            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              className="inline-flex items-center justify-center h-9 px-3.5 rounded-xl border border-[var(--adm-border)] bg-[var(--adm-surface)] hover:bg-[var(--adm-surface-hover)] text-xs font-semibold text-[var(--adm-text-secondary)] hover:text-[var(--adm-text)] transition-colors cursor-pointer self-start sm:self-auto"
            >
              Tampilkan Semua Leads ({totalLeads})
            </button>
          )
        )}
      </div>

      {/* Contextual Banner when opened from Pesan Masuk (?view=inbox) or filtered to Baru */}
      {isViewingInboxNew && (
        <div className="rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 adm-badge-sky">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium">
            {isInboxView ? (
              <MessageSquareIcon className="w-4 h-4 shrink-0" />
            ) : (
              <BellIcon className="w-4 h-4 shrink-0" />
            )}
            <span>
              {isInboxView ? (
                <>
                  Menampilkan <strong>Pesan Masuk (Status Baru)</strong> — segera
                  balas via WhatsApp lalu ubah status ke{" "}
                  <strong>Dihubungi</strong> atau <strong>Survei</strong>.
                </>
              ) : (
                <>
                  Filter aktif: <strong>Leads Baru</strong> — segera tindak
                  lanjuti via WhatsApp lalu ubah status ke{" "}
                  <strong>Dihubungi</strong> atau <strong>Survei</strong>.
                </>
              )}
            </span>
          </div>
          {isInboxView ? (
            <Link
              href="/admin/leads"
              prefetch={true}
              className="text-xs font-bold underline underline-offset-2 hover:opacity-80 shrink-0"
            >
              Lihat Semua Leads
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              className="text-xs font-bold underline underline-offset-2 hover:opacity-80 cursor-pointer shrink-0"
            >
              Lihat Semua
            </button>
          )}
        </div>
      )}

      {/* Feedback Banner */}
      {feedback && (
        <div
          role="status"
          className={`rounded-2xl px-4 py-3 flex items-center justify-between gap-4 border text-xs sm:text-sm font-medium ${
            feedback.type === "success" ? "adm-badge-emerald" : "adm-badge-rose"
          }`}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-bold opacity-80 hover:opacity-100 cursor-pointer shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Row 1: 4 Dashboard-Style KPI Stat Cards */}
      <section
        aria-label="Ringkasan statistik leads"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <div className="rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] overflow-hidden flex flex-col justify-between">
          <div className="p-4 flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[var(--adm-text-muted)]">
                Total Leads
              </p>
              <p className="text-2xl font-sans font-bold tracking-tight tabular-nums text-[var(--adm-text)] mt-1.5">
                {totalLeads}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl adm-badge-gold border flex items-center justify-center shrink-0">
              <UsersIcon className="w-5 h-5" />
            </div>
          </div>
          <div className="px-4 py-2.5 bg-[var(--adm-surface-subtle)] border-t border-[var(--adm-border)] flex items-center justify-between text-[11px]">
            <span className="text-[var(--adm-text-muted)]">
              Seluruh calon pembeli
            </span>
            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              className="font-medium text-[var(--adm-text-secondary)] hover:text-[var(--adm-primary)] cursor-pointer"
            >
              Semua &rarr;
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] overflow-hidden flex flex-col justify-between">
          <div className="p-4 flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[var(--adm-text-muted)]">
                Baru / Menunggu
              </p>
              <p className="text-2xl font-sans font-bold tracking-tight tabular-nums text-[var(--adm-text)] mt-1.5">
                {newLeads}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl adm-badge-sky border flex items-center justify-center shrink-0">
              <SparklesIcon className="w-5 h-5" />
            </div>
          </div>
          <div className="px-4 py-2.5 bg-[var(--adm-surface-subtle)] border-t border-[var(--adm-border)] flex items-center justify-between text-[11px]">
            <span className="font-semibold text-[var(--adm-trend-fg)]">
              Perlu respon cepat
            </span>
            <button
              type="button"
              onClick={() => setStatusFilter("Baru")}
              className="font-medium text-[var(--adm-text-secondary)] hover:text-[var(--adm-primary)] cursor-pointer"
            >
              Filter &rarr;
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] overflow-hidden flex flex-col justify-between">
          <div className="p-4 flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[var(--adm-text-muted)]">
                Diproses
              </p>
              <p className="text-2xl font-sans font-bold tracking-tight tabular-nums text-[var(--adm-text)] mt-1.5">
                {inProgressLeads}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl adm-badge-indigo border flex items-center justify-center shrink-0">
              <CalendarIcon className="w-5 h-5" />
            </div>
          </div>
          <div className="px-4 py-2.5 bg-[var(--adm-surface-subtle)] border-t border-[var(--adm-border)] flex items-center justify-between text-[11px]">
            <span className="text-[var(--adm-text-muted)]">
              Dihubungi &amp; jadwal survei
            </span>
            <button
              type="button"
              onClick={() => setStatusFilter("Survei")}
              className="font-medium text-[var(--adm-text-secondary)] hover:text-[var(--adm-primary)] cursor-pointer"
            >
              Survei &rarr;
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] overflow-hidden flex flex-col justify-between">
          <div className="p-4 flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[var(--adm-text-muted)]">
                Closing
              </p>
              <p className="text-2xl font-sans font-bold tracking-tight tabular-nums text-[var(--adm-text)] mt-1.5">
                {closingLeads}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl adm-badge-emerald border flex items-center justify-center shrink-0">
              <AwardIcon className="w-5 h-5" />
            </div>
          </div>
          <div className="px-4 py-2.5 bg-[var(--adm-surface-subtle)] border-t border-[var(--adm-border)] flex items-center justify-between text-[11px]">
            <span className="font-semibold text-[var(--adm-trend-fg)] tabular-nums">
              {totalLeads > 0
                ? `${Math.round((closingLeads / totalLeads) * 100)}% rasio closing`
                : "0% closing"}
            </span>
            <button
              type="button"
              onClick={() => setStatusFilter("Closing")}
              className="font-medium text-[var(--adm-text-secondary)] hover:text-[var(--adm-primary)] cursor-pointer"
            >
              Filter &rarr;
            </button>
          </div>
        </div>
      </section>

      {/* Row 2: Modern Leads CRM Table with Pill Filters */}
      <section className="rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] overflow-hidden">
        <div className="p-5 border-b border-[var(--adm-border)] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5">
          {/* Status Filter Pills */}
          <div
            role="tablist"
            aria-label="Filter status leads"
            className="flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={statusFilter === "all"}
              onClick={() => setStatusFilter("all")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === "all"
                  ? "bg-[var(--adm-primary)] text-[var(--adm-primary-fg)]"
                  : "bg-[var(--adm-surface-subtle)] text-[var(--adm-text-secondary)] border border-[var(--adm-border)] hover:text-[var(--adm-text)]"
              }`}
            >
              <span>Semua</span>
              <span
                className={`tabular-nums text-[11px] ${
                  statusFilter === "all"
                    ? "opacity-85"
                    : "text-[var(--adm-text-muted)]"
                }`}
              >
                {totalLeads}
              </span>
            </button>

            {LEAD_STATUSES.map((status) => {
              const active = statusFilter === status;
              const count = leads.filter((l) => l.status === status).length;
              return (
                <button
                  key={status}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(status)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? "bg-[var(--adm-primary)] text-[var(--adm-primary-fg)]"
                      : "bg-[var(--adm-surface-subtle)] text-[var(--adm-text-secondary)] border border-[var(--adm-border)] hover:text-[var(--adm-text)]"
                  }`}
                >
                  <span>{status}</span>
                  <span
                    className={`tabular-nums text-[11px] ${
                      active ? "opacity-85" : "text-[var(--adm-text-muted)]"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search Input */}
          <div className="relative w-full lg:w-64 shrink-0">
            <SearchIcon className="w-4 h-4 text-[var(--adm-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              placeholder="Cari nama, WA, atau properti..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-9 pl-9 pr-3 rounded-xl border border-[var(--adm-border)] bg-[var(--adm-input-bg)] text-xs sm:text-sm text-[var(--adm-text)] placeholder:text-[var(--adm-text-muted)] focus:outline-none focus:border-[#C8A15A] focus:ring-2 focus:ring-[#C8A15A]/20 transition-colors"
            />
          </div>
        </div>

        {/* Mobile Card View (< md) */}
        <div className="md:hidden divide-y divide-[var(--adm-border)]">
          {filteredLeads.length === 0 ? (
            <div className="py-12 px-5 text-center text-[var(--adm-text-muted)]">
              <p className="font-semibold text-sm text-[var(--adm-text)]">
                {leads.length === 0
                  ? "Belum ada leads yang masuk"
                  : "Tidak ada leads yang cocok dengan filter"}
              </p>
              <p className="text-xs text-[var(--adm-text-muted)] mt-1">
                {leads.length === 0
                  ? "Leads baru dari formulir Homepage dan halaman Detail Properti akan otomatis muncul di sini."
                  : "Coba ubah kata kunci pencarian atau pilih tab status lainnya."}
              </p>
            </div>
          ) : (
            filteredLeads.map((lead) => {
              const isUpdating = updatingStatusIds.has(lead.id);

              return (
                <div key={lead.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-[var(--adm-text)] truncate">
                        {lead.name}
                      </p>
                      <p className="text-xs text-[var(--adm-gold)] font-mono mt-0.5 tabular-nums">
                        {lead.whatsapp}
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-[var(--adm-surface-subtle)] border border-[var(--adm-border)] text-[10px] font-semibold text-[var(--adm-text-muted)] shrink-0">
                      {lead.source || "Website"}
                    </span>
                  </div>

                  <div className="space-y-1 text-xs">
                    <p className="font-medium text-[var(--adm-text-secondary)]">
                      {lead.property_title || "General Inquiry"}
                    </p>
                    <p className="text-[var(--adm-text-secondary)] leading-relaxed whitespace-pre-line">
                      {lead.message?.trim() || (
                        <span className="text-[var(--adm-text-muted)] italic">
                          Tidak ada pesan tambahan
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] tabular-nums text-[var(--adm-text-muted)] pt-0.5">
                      {formatDateTimeWIB(lead.created_at)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {canUpdateLeads ? (
                      <select
                        aria-label={`Ubah status ${lead.name}`}
                        value={lead.status}
                        disabled={isUpdating}
                        onChange={(e) =>
                          handleStatusChange(lead, e.target.value)
                        }
                        className={`h-8 px-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 focus:outline-none ${getStatusSelectClasses(
                          lead.status
                        )}`}
                      >
                        {LEAD_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-xl border text-xs font-semibold ${getStatusSelectClasses(
                          lead.status
                        )}`}
                      >
                        {lead.status}
                      </span>
                    )}

                    <div className="inline-flex items-center gap-1.5">
                      <a
                        href={buildWhatsAppUrl(lead)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl adm-badge-emerald border text-xs font-semibold hover:opacity-90 transition-opacity"
                      >
                        <WhatsAppIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>Chat WA</span>
                      </a>
                      {canDeleteLeads && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(lead)}
                          title="Hapus lead"
                          aria-label={`Hapus lead ${lead.name}`}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-xl adm-badge-rose border hover:opacity-85 transition-opacity cursor-pointer"
                        >
                          <TrashIcon className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table View (md+) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[var(--adm-surface-subtle)] border-b border-[var(--adm-border)] text-[var(--adm-text-muted)] text-[11px] uppercase tracking-wider">
                <th className="py-3 px-5 font-semibold">Tanggal</th>
                <th className="py-3 px-4 font-semibold">Nama &amp; No. WA</th>
                <th className="py-3 px-4 font-semibold">Minat Properti</th>
                <th className="py-3 px-4 font-semibold">Pesan</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-5 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--adm-border)] text-sm">
              {filteredLeads.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-16 px-6 text-center text-[var(--adm-text-muted)]"
                  >
                    <p className="font-semibold text-[var(--adm-text)]">
                      {leads.length === 0
                        ? "Belum ada leads yang masuk"
                        : "Tidak ada leads yang cocok dengan filter"}
                    </p>
                    <p className="text-xs text-[var(--adm-text-muted)] mt-1">
                      {leads.length === 0
                        ? "Leads baru dari formulir Homepage dan halaman Detail Properti akan otomatis muncul di sini."
                        : "Coba ubah kata kunci pencarian atau pilih tab status lainnya."}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredLeads.map((lead) => {
                  const isUpdating = updatingStatusIds.has(lead.id);

                  return (
                    <tr
                      key={lead.id}
                      className="hover:bg-[var(--adm-surface-subtle)]/70 transition-colors align-top"
                    >
                      {/* Tanggal & Source */}
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <p className="text-xs font-semibold tabular-nums text-[var(--adm-text)]">
                          {formatDateTimeWIB(lead.created_at)}
                        </p>
                        <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-[var(--adm-surface-subtle)] border border-[var(--adm-border)] text-[10px] font-semibold text-[var(--adm-text-muted)]">
                          {lead.source || "Website"}
                        </span>
                      </td>

                      {/* Nama & No. WA */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="font-semibold text-[var(--adm-text)]">
                          {lead.name}
                        </p>
                        <p className="text-xs text-[var(--adm-gold)] font-mono mt-0.5 tabular-nums">
                          {lead.whatsapp}
                        </p>
                      </td>

                      {/* Minat Properti */}
                      <td className="py-3.5 px-4">
                        <p className="text-xs sm:text-sm font-medium text-[var(--adm-text-secondary)] min-w-[160px] max-w-[220px]">
                          {lead.property_title || "General Inquiry"}
                        </p>
                      </td>

                      {/* Pesan */}
                      <td className="py-3.5 px-4">
                        <p className="text-xs text-[var(--adm-text-secondary)] leading-relaxed min-w-[200px] max-w-[300px] whitespace-pre-line">
                          {lead.message?.trim() || (
                            <span className="text-[var(--adm-text-muted)] italic">
                              Tidak ada pesan tambahan
                            </span>
                          )}
                        </p>
                      </td>

                      {/* Inline Status Select */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {canUpdateLeads ? (
                          <select
                            aria-label={`Ubah status ${lead.name}`}
                            value={lead.status}
                            disabled={isUpdating}
                            onChange={(e) =>
                              handleStatusChange(lead, e.target.value)
                            }
                            className={`h-8 px-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 focus:outline-none ${getStatusSelectClasses(
                              lead.status
                            )}`}
                          >
                            {LEAD_STATUSES.map((status) => (
                              <option key={status} value={status}>
                                {status}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-xl border text-xs font-semibold ${getStatusSelectClasses(
                              lead.status
                            )}`}
                          >
                            {lead.status}
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <a
                            href={buildWhatsAppUrl(lead)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl adm-badge-emerald border text-xs font-semibold hover:opacity-90 transition-opacity"
                          >
                            <WhatsAppIcon className="w-3.5 h-3.5 shrink-0" />
                            <span>Chat WA</span>
                          </a>
                          {canDeleteLeads && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(lead)}
                              title="Hapus lead"
                              aria-label={`Hapus lead ${lead.name}`}
                              className="inline-flex items-center justify-center w-8 h-8 rounded-xl adm-badge-rose border hover:opacity-85 transition-opacity cursor-pointer"
                            >
                              <TrashIcon className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3 bg-[var(--adm-surface-subtle)] border-t border-[var(--adm-border)] flex items-center justify-between text-xs text-[var(--adm-text-muted)]">
          <span className="tabular-nums">
            Menampilkan {filteredLeads.length} dari {totalLeads} leads
          </span>
          {(statusFilter !== "all" || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setStatusFilter("all");
                setSearchQuery("");
              }}
              className="font-semibold text-[var(--adm-primary)] hover:underline cursor-pointer"
            >
              Reset Filter
            </button>
          )}
        </div>
      </section>

      {/* Delete Confirmation Modal (Portaled to document.body at z-[100]) */}
      <AdminModalPortal
        open={Boolean(deleteTarget)}
        ariaLabel="Konfirmasi hapus lead"
        onBackdropClick={() => !deleting && setDeleteTarget(null)}
      >
        {deleteTarget && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[var(--adm-surface)] w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl p-6 shadow-2xl border border-[var(--adm-border)]"
          >
            <h3 className="font-sans text-lg font-bold text-[var(--adm-text)]">
              Hapus Data Lead?
            </h3>
            <p className="text-sm text-[var(--adm-text-secondary)] mt-2 leading-relaxed">
              Anda yakin ingin menghapus data lead atas nama{" "}
              <strong className="text-[var(--adm-text)]">
                {deleteTarget.name}
              </strong>
              ? Tindakan ini tidak dapat dibatalkan.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="h-9 px-4 rounded-xl border border-[var(--adm-border)] bg-[var(--adm-surface)] hover:bg-[var(--adm-surface-hover)] text-xs sm:text-sm font-semibold text-[var(--adm-text-secondary)] hover:text-[var(--adm-text)] transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="h-9 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-semibold disabled:opacity-60 transition-colors cursor-pointer"
              >
                {deleting ? "Menghapus..." : "Ya, Hapus"}
              </button>
            </div>
          </div>
        )}
      </AdminModalPortal>
    </div>
  );
}
