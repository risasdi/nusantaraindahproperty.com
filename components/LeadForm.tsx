"use client";

import { useState, type FormEvent } from "react";
import { trackEvent as trackAnalyticsEvent } from "@/lib/analytics";
import { trackEvent as trackMetaEvent } from "@/lib/meta-pixel";

interface LeadFormProps {
  propertyId?: string;
  propertyTitle?: string;
  source: string;
  heading?: string;
  subheading?: string;
}

export default function LeadForm({
  propertyId,
  propertyTitle,
  source,
  heading,
  subheading,
}: LeadFormProps) {
  const [name, setName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [message, setMessage] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const safeIdSuffix = source.toLowerCase().replace(/[^a-z0-9]+/g, "-");

  const defaultHeading = propertyTitle
    ? `Tertarik dengan ${propertyTitle}?`
    : "Kirim Pesan Konsultasi";
  const defaultSubheading = propertyTitle
    ? "Tinggalkan kontak Anda untuk brosur lengkap, simulasi KPR DP 0%, atau jadwal survei lokasi bersama agen kami."
    : "Isi formulir singkat di bawah ini, tim marketing kami akan segera menghubungi Anda via WhatsApp.";

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const trimmedName = name.trim();
    const trimmedWa = whatsapp.trim();
    const digitsOnly = trimmedWa.replace(/[^0-9]/g, "");

    if (!trimmedName || trimmedName.length > 150) {
      setErrorMessage("Mohon masukkan nama lengkap Anda (maksimal 150 karakter).");
      return;
    }

    if (digitsOnly.length < 9 || digitsOnly.length > 16 || trimmedWa.length > 30) {
      setErrorMessage("Mohon masukkan nomor WhatsApp yang valid (9–16 digit).");
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          whatsapp: trimmedWa,
          property_id: propertyId ?? null,
          property_title: propertyTitle?.trim() || null,
          message: message.trim() || null,
          source,
          website: honeypot,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!response.ok) {
        setErrorMessage(
          payload.error ||
            "Gagal mengirim permintaan saat ini. Silakan coba lagi atau hubungi kami melalui WhatsApp."
        );
        return;
      }

      trackMetaEvent("Lead", {
        content_name: propertyTitle || "General Inquiry",
      });

      trackAnalyticsEvent({
        event_name: "Lead",
        property_title: propertyTitle || "General Inquiry",
      });

      setName("");
      setWhatsapp("");
      setMessage("");
      setHoneypot("");
      setSuccessMessage(
        "Terima kasih! Data Anda telah kami terima. Tim marketing Nusantara Indah Property akan segera menghubungi Anda melalui WhatsApp."
      );
    } catch {
      setErrorMessage(
        "Terjadi gangguan jaringan. Silakan periksa koneksi internet Anda lalu coba kembali."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-gold)] p-6 sm:p-8 text-left"
      style={{ boxShadow: "var(--card-shadow)" }}
    >
      <div className="mb-6">
        <h3 className="font-sans text-xl sm:text-2xl font-bold text-[var(--text-heading)] leading-snug text-balance">
          {heading || defaultHeading}
        </h3>
        <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1.5 leading-relaxed">
          {subheading || defaultSubheading}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Hidden anti-bot honeypot field (invisible & non-focusable for real users) */}
        <div className="sr-only" aria-hidden="true">
          <label htmlFor={`lead-website-${safeIdSuffix}`}>Website</label>
          <input
            id={`lead-website-${safeIdSuffix}`}
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
          />
        </div>

        {successMessage && (
          <div
            role="status"
            className="rounded-xl border px-4 py-3.5 text-sm font-medium leading-relaxed"
            style={{
              backgroundColor: "var(--alert-success-bg)",
              borderColor: "var(--alert-success-border)",
              color: "var(--alert-success-text)",
            }}
          >
            {successMessage}
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl border px-4 py-3.5 text-sm font-medium"
            style={{
              backgroundColor: "var(--alert-error-bg)",
              borderColor: "var(--alert-error-border)",
              color: "var(--alert-error-text)",
            }}
          >
            {errorMessage}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor={`lead-name-${safeIdSuffix}`}
              className="block text-xs font-semibold text-[var(--text-secondary)] mb-2"
            >
              Nama Lengkap <span className="text-[var(--accent-gold)]">*</span>
            </label>
            <input
              id={`lead-name-${safeIdSuffix}`}
              type="text"
              required
              maxLength={150}
              autoComplete="name"
              placeholder="Contoh: Budi Santoso"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-12 px-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-primary)] text-sm placeholder:text-[var(--text-placeholder)] focus:outline-none focus:border-[#C8A15A] focus:bg-[var(--bg-input-focus)] focus:ring-2 focus:ring-[#C8A15A]/20 transition-[border-color,background-color,box-shadow]"
            />
          </div>

          <div>
            <label
              htmlFor={`lead-whatsapp-${safeIdSuffix}`}
              className="block text-xs font-semibold text-[var(--text-secondary)] mb-2"
            >
              Nomor WhatsApp <span className="text-[var(--accent-gold)]">*</span>
            </label>
            <input
              id={`lead-whatsapp-${safeIdSuffix}`}
              type="tel"
              required
              maxLength={30}
              autoComplete="tel"
              inputMode="tel"
              placeholder="Contoh: 081234567890"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              className="w-full h-12 px-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-primary)] text-sm placeholder:text-[var(--text-placeholder)] focus:outline-none focus:border-[#C8A15A] focus:bg-[var(--bg-input-focus)] focus:ring-2 focus:ring-[#C8A15A]/20 transition-[border-color,background-color,box-shadow]"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor={`lead-message-${safeIdSuffix}`}
            className="block text-xs font-semibold text-[var(--text-secondary)] mb-2"
          >
            Pesan / Rencana Jadwal Survei{" "}
            <span className="text-[var(--text-muted)] font-normal">
              (opsional)
            </span>
          </label>
          <textarea
            id={`lead-message-${safeIdSuffix}`}
            rows={4}
            maxLength={2000}
            placeholder="Ceritakan tipe rumah yang dicari atau rencana jadwal survei Anda..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-primary)] text-sm placeholder:text-[var(--text-placeholder)] focus:outline-none focus:border-[#C8A15A] focus:bg-[var(--bg-input-focus)] focus:ring-2 focus:ring-[#C8A15A]/20 transition-[border-color,background-color,box-shadow] resize-y"
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-1">
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            Data Anda dijaga kerahasiaannya dan hanya digunakan untuk layanan
            konsultasi properti.
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="shrink-0 inline-flex items-center justify-center px-7 py-3.5 rounded-full bg-[#C8A15A] hover:bg-[#D9B56F] text-[#070D0C] font-bold text-xs sm:text-sm tracking-wide disabled:opacity-60 disabled:cursor-not-allowed transition-[background-color,transform,box-shadow] duration-250 shadow-[0_10px_28px_rgba(200,161,90,0.28)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A15A] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-surface-solid)]"
          >
            {submitting ? "Mengirim..." : "Kirim Permintaan"}
          </button>
        </div>
      </form>
    </div>
  );
}
