"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  formatAdminError,
  formatNotificationBadge,
  type DbLead,
} from "@/lib/admin-constants";
import { formatDateTimeWIB } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import { useAdminActions } from "./AdminShell";
import {
  BellIcon,
  CalendarIcon,
  CheckCircleIcon,
  MessageSquareIcon,
  SparklesIcon,
  UsersIcon,
  WhatsAppIcon,
} from "./AdminIcons";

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

function getStatusBadgeClass(status: string): string {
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
      return "bg-[var(--adm-surface-subtle)] text-[var(--adm-text-secondary)] border-[var(--adm-border)]";
  }
}

function isSameJakartaDay(isoDate: string): boolean {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return false;
  return formatter.format(parsed) === formatter.format(new Date());
}

interface AdminNotificationsPanelProps {
  initialLeads: DbLead[];
  initialError: string | null;
}

export default function AdminNotificationsPanel({
  initialLeads,
  initialError,
}: AdminNotificationsPanelProps) {
  const router = useRouter();
  const { permissions, globalSearch } = useAdminActions();
  const [leads, setLeads] = useState<DbLead[]>(initialLeads);
  const [activeTab, setActiveTab] = useState<"unread" | "all">("unread");
  const [markingIds, setMarkingIds] = useState<Set<string>>(() => new Set());
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(
    initialError
      ? {
          type: "error",
          message: "Gagal memuat notifikasi dari Supabase. Silakan muat ulang halaman.",
        }
      : null
  );

  const unreadLeads = leads.filter((lead) => lead.status === "Baru");
  const todayLeadsCount = leads.filter((lead) =>
    isSameJakartaDay(lead.created_at)
  ).length;
  const unreadBadgeText = formatNotificationBadge(unreadLeads.length);

  const normalizedQuery = globalSearch.trim().toLowerCase();
  const baseList = activeTab === "unread" ? unreadLeads : leads;
  const visibleItems = baseList.filter((lead) => {
    if (!normalizedQuery) return true;
    return (
      lead.name.toLowerCase().includes(normalizedQuery) ||
      lead.whatsapp.toLowerCase().includes(normalizedQuery) ||
      (lead.property_title ?? "").toLowerCase().includes(normalizedQuery) ||
      (lead.message ?? "").toLowerCase().includes(normalizedQuery)
    );
  });

  const handleMarkContacted = async (lead: DbLead) => {
    if (
      !permissions.canUpdateLeads ||
      lead.status !== "Baru" ||
      markingIds.has(lead.id)
    ) {
      return;
    }

    setMarkingIds((prev) => {
      const next = new Set(prev);
      next.add(lead.id);
      return next;
    });
    setLeads((prev) =>
      prev.map((item) =>
        item.id === lead.id ? { ...item, status: "Dihubungi" } : item
      )
    );

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("leads")
        .update({ status: "Dihubungi" })
        .eq("id", lead.id);

      if (error) throw error;

      setFeedback({
        type: "success",
        message: `Notifikasi untuk "${lead.name}" ditandai sudah dihubungi.`,
      });
      router.refresh();
    } catch (err) {
      setLeads((prev) =>
        prev.map((item) =>
          item.id === lead.id ? { ...item, status: "Baru" } : item
        )
      );
      setFeedback({
        type: "error",
        message: formatAdminError(err, "Gagal memperbarui status notifikasi."),
      });
    } finally {
      setMarkingIds((prev) => {
        const next = new Set(prev);
        next.delete(lead.id);
        return next;
      });
    }
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-sans text-lg sm:text-xl font-bold text-[var(--adm-text)] leading-tight">
              Notifikasi
            </h1>
            {unreadBadgeText ? (
              <span className="min-w-[24px] h-6 px-2.5 rounded-full bg-[var(--adm-badge-bg)] text-[var(--adm-badge-fg)] text-xs font-bold tabular-nums inline-flex items-center justify-center">
                {unreadBadgeText} baru
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold adm-badge-emerald border">
                Semua tertangani
              </span>
            )}
          </div>
          <p className="text-xs text-[var(--adm-text-muted)] mt-0.5">
            Pusat pemberitahuan real-time untuk leads baru dan aktivitas calon
            pembeli dari website.
          </p>
        </div>

        <Link
          href="/admin/leads?view=inbox"
          prefetch={true}
          className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-xl border border-[var(--adm-border)] bg-[var(--adm-surface)] hover:bg-[var(--adm-surface-hover)] text-xs font-semibold text-[var(--adm-text)] transition-colors self-start sm:self-auto"
        >
          <MessageSquareIcon className="w-3.5 h-3.5 text-[var(--adm-primary)]" />
          <span>Buka Pesan Masuk</span>
        </Link>
      </div>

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
            className="text-xs font-bold underline underline-offset-2 opacity-80 hover:opacity-100 cursor-pointer shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      {/* 3 Compact KPI Summary Cards (Matching Dashboard Style) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-[var(--adm-border)] bg-[var(--adm-surface)] p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[var(--adm-text-muted)]">
              Belum Ditangani
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--adm-text)]">
              {unreadLeads.length}
            </p>
            <p className="text-[11px] text-[var(--adm-text-muted)] mt-1">
              Menunggu respon pertama
            </p>
          </div>
          <span className="w-10 h-10 rounded-xl adm-badge-sky border flex items-center justify-center shrink-0">
            <BellIcon className="w-5 h-5" />
          </span>
        </div>

        <div className="rounded-2xl border border-[var(--adm-border)] bg-[var(--adm-surface)] p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[var(--adm-text-muted)]">
              Aktivitas Hari Ini
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--adm-text)]">
              {todayLeadsCount}
            </p>
            <p className="text-[11px] text-[var(--adm-text-muted)] mt-1">
              Leads masuk tanggal hari ini
            </p>
          </div>
          <span className="w-10 h-10 rounded-xl adm-badge-amber border flex items-center justify-center shrink-0">
            <CalendarIcon className="w-5 h-5" />
          </span>
        </div>

        <div className="rounded-2xl border border-[var(--adm-border)] bg-[var(--adm-surface)] p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[var(--adm-text-muted)]">
              Total Aktivitas CRM
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--adm-text)]">
              {leads.length}
            </p>
            <p className="text-[11px] text-[var(--adm-text-muted)] mt-1">
              Seluruh riwayat notifikasi
            </p>
          </div>
          <span className="w-10 h-10 rounded-xl adm-badge-emerald border flex items-center justify-center shrink-0">
            <UsersIcon className="w-5 h-5" />
          </span>
        </div>
      </div>

      {/* Notification Feed Container */}
      <div className="rounded-2xl border border-[var(--adm-border)] bg-[var(--adm-surface)] overflow-hidden">
        {/* Filter Header */}
        <div className="px-5 py-3.5 border-b border-[var(--adm-border)] flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--adm-surface-subtle)] border border-[var(--adm-border)]">
            <button
              type="button"
              onClick={() => setActiveTab("unread")}
              className={`h-8 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                activeTab === "unread"
                  ? "bg-[var(--adm-surface)] text-[var(--adm-text)] shadow-xs border border-[var(--adm-border)]"
                  : "text-[var(--adm-text-muted)] hover:text-[var(--adm-text)]"
              }`}
            >
              <span>Belum Ditangani</span>
              <span className="tabular-nums text-[11px] opacity-80">
                ({unreadLeads.length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("all")}
              className={`h-8 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                activeTab === "all"
                  ? "bg-[var(--adm-surface)] text-[var(--adm-text)] shadow-xs border border-[var(--adm-border)]"
                  : "text-[var(--adm-text-muted)] hover:text-[var(--adm-text)]"
              }`}
            >
              <span>Semua Aktivitas</span>
              <span className="tabular-nums text-[11px] opacity-80">
                ({leads.length})
              </span>
            </button>
          </div>

          <span className="text-xs text-[var(--adm-text-muted)] tabular-nums">
            Menampilkan {visibleItems.length} item
          </span>
        </div>

        {/* Feed Items */}
        {visibleItems.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <div className="w-12 h-12 rounded-2xl mx-auto mb-3.5 bg-[var(--adm-surface-subtle)] border border-[var(--adm-border)] flex items-center justify-center text-[var(--adm-primary)]">
              <CheckCircleIcon className="w-6 h-6" />
            </div>
            <h2 className="text-sm font-bold text-[var(--adm-text)]">
              {activeTab === "unread"
                ? "Semua notifikasi sudah ditangani"
                : "Belum ada aktivitas notifikasi"}
            </h2>
            <p className="text-xs text-[var(--adm-text-muted)] mt-1 max-w-sm mx-auto">
              {activeTab === "unread"
                ? "Tidak ada pesan atau lead baru yang menunggu respon saat ini."
                : "Notifikasi akan muncul otomatis saat pengunjung mengirim pesan atau permintaan survei."}
            </p>
            {activeTab === "unread" && leads.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab("all")}
                className="mt-4 h-9 px-4 rounded-xl border border-[var(--adm-border)] bg-[var(--adm-surface)] hover:bg-[var(--adm-surface-hover)] text-xs font-semibold text-[var(--adm-text)] transition-colors cursor-pointer"
              >
                Lihat Semua Aktivitas ({leads.length})
              </button>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-[var(--adm-border)]">
            {visibleItems.map((lead) => {
              const isNew = lead.status === "Baru";
              const isMarking = markingIds.has(lead.id);

              return (
                <li
                  key={lead.id}
                  className={`p-4 sm:px-5 sm:py-4 transition-colors hover:bg-[var(--adm-surface-hover)] ${
                    isNew ? "bg-[var(--adm-surface)]" : "bg-[var(--adm-surface-subtle)]/40"
                  }`}
                >
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      <span
                        className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${
                          isNew
                            ? "adm-badge-sky"
                            : "bg-[var(--adm-surface-subtle)] border-[var(--adm-border)] text-[var(--adm-text-muted)]"
                        }`}
                      >
                        {isNew ? (
                          <SparklesIcon className="w-4 h-4" />
                        ) : (
                          <CheckCircleIcon className="w-4 h-4" />
                        )}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-[var(--adm-text)] truncate">
                            {lead.name}
                          </p>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${getStatusBadgeClass(
                              lead.status
                            )}`}
                          >
                            {lead.status}
                          </span>
                          {lead.source && (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--adm-surface-subtle)] border border-[var(--adm-border)] text-[var(--adm-text-muted)]">
                              {lead.source}
                            </span>
                          )}
                        </div>

                        {lead.property_title && (
                          <p className="text-xs font-medium text-[var(--adm-primary)] mt-1 truncate">
                            Properti: {lead.property_title}
                          </p>
                        )}

                        <p className="text-xs text-[var(--adm-text-secondary)] mt-1 line-clamp-2 leading-relaxed">
                          {lead.message?.trim() ||
                            "Calon pembeli mengirimkan permintaan informasi properti dan menunggu respon tim marketing."}
                        </p>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-[11px] text-[var(--adm-text-muted)]">
                          <span className="tabular-nums">
                            {formatDateTimeWIB(lead.created_at)}
                          </span>
                          <span aria-hidden="true">&bull;</span>
                          <span className="tabular-nums">{lead.whatsapp}</span>
                        </div>
                      </div>
                    </div>

                    {/* Row Actions */}
                    <div className="flex flex-wrap items-center gap-2 md:shrink-0 pl-12 md:pl-0">
                      <a
                        href={buildWhatsAppUrl(lead)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl adm-badge-emerald border text-xs font-semibold hover:opacity-90 transition-opacity"
                      >
                        <WhatsAppIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>Chat WA</span>
                      </a>

                      {isNew && permissions.canUpdateLeads && (
                        <button
                          type="button"
                          onClick={() => handleMarkContacted(lead)}
                          disabled={isMarking}
                          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl bg-[var(--adm-primary)] hover:bg-[var(--adm-primary-hover)] text-[var(--adm-primary-fg)] text-xs font-semibold disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          <CheckCircleIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {isMarking ? "Menyimpan..." : "Tandai Dihubungi"}
                          </span>
                        </button>
                      )}

                      <Link
                        href={isNew ? "/admin/leads?view=inbox" : "/admin/leads"}
                        prefetch={true}
                        className="inline-flex items-center h-8 px-3 rounded-xl border border-[var(--adm-border)] bg-[var(--adm-surface)] hover:bg-[var(--adm-surface-hover)] text-xs font-semibold text-[var(--adm-text-secondary)] hover:text-[var(--adm-text)] transition-colors"
                      >
                        Lihat Detail
                      </Link>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
