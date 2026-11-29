"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { sanitizeAdminRedirectPath } from "@/lib/admin-constants";
import { isKnownAdminRole } from "@/lib/rbac";
import { createClient } from "@/lib/supabase/client";

const MAX_FAILED_ATTEMPTS = 5;
const COOLDOWN_SECONDS = 30;

interface AdminLoginFormProps {
  initialError?: string | null;
  redirectTo?: string;
}

export default function AdminLoginForm({
  initialError = null,
  redirectTo = "/admin",
}: AdminLoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(initialError);
  const [loading, setLoading] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [cooldownRemaining, setCooldownRemaining] = useState(0);

  useEffect(() => {
    if (cooldownRemaining <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownRemaining((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownRemaining]);

  const registerFailure = (message: string) => {
    const nextAttempts = failedAttempts + 1;
    setFailedAttempts(nextAttempts);
    if (nextAttempts >= MAX_FAILED_ATTEMPTS) {
      setCooldownRemaining(COOLDOWN_SECONDS);
      setFailedAttempts(0);
      setError(
        `Terlalu banyak percobaan login gagal. Silakan tunggu ${COOLDOWN_SECONDS} detik sebelum mencoba kembali.`
      );
    } else {
      setError(message);
    }
    setLoading(false);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (loading || cooldownRemaining > 0) return;

    setError(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { data: authData, error: signInError } =
        await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });

      if (signInError || !authData.user) {
        const lower = (signInError?.message ?? "").toLowerCase();
        if (lower.includes("rate limit") || lower.includes("too many")) {
          setCooldownRemaining(COOLDOWN_SECONDS);
          setError(
            "Terlalu banyak percobaan login. Silakan tunggu beberapa saat sebelum mencoba lagi."
          );
          setLoading(false);
          return;
        }

        registerFailure("Email atau password salah. Silakan coba lagi.");
        return;
      }

      // Fail-closed profile check: user MUST have an active profile with a valid admin role
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role, is_active")
        .eq("id", authData.user.id)
        .maybeSingle();

      if (
        profileError ||
        !profile ||
        profile.is_active !== true ||
        !isKnownAdminRole(profile.role)
      ) {
        await supabase.auth.signOut();
        setError(
          "Akun Anda belum terdaftar sebagai admin aktif atau telah dinonaktifkan. Silakan hubungi Super Admin."
        );
        setLoading(false);
        return;
      }

      // Keep button locked while transitioning to the target admin page
      const safeTarget = sanitizeAdminRedirectPath(redirectTo);
      router.push(safeTarget);
      router.refresh();
    } catch {
      registerFailure("Terjadi kesalahan saat login. Periksa koneksi Anda.");
    }
  };

  return (
    <div className="min-h-screen bg-[var(--adm-bg)] text-[var(--adm-text)] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-[420px]">
        {/* Main SaaS Auth Card */}
        <div className="rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] shadow-sm p-7 sm:p-9">
          {/* Brand Header (Full wordmark logo matching Navbar & Admin Shell) */}
          <div className="flex flex-col items-center text-center mb-7">
            <Link
              href="/"
              aria-label="Nusantara Indah Property"
              className="mb-5 inline-flex items-center justify-center hover:opacity-85 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--adm-primary)]/30 rounded-lg"
            >
              <Image
                src="/images/logo/logo-06.png"
                alt="Nusantara Indah Property"
                width={4426}
                height={1327}
                sizes="180px"
                priority
                className="admin-brand-logo h-10 sm:h-11 w-auto object-contain"
              />
            </Link>

            <h1 className="font-sans text-xl sm:text-2xl font-bold tracking-tight text-[var(--adm-heading)]">
              Masuk ke Admin Panel
            </h1>
            <p className="text-xs sm:text-sm text-[var(--adm-text-muted)] mt-1.5 leading-relaxed max-w-xs">
              Kelola daftar properti, leads calon pembeli, dan pengaturan
              website dari satu dashboard.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm font-medium"
                style={{
                  backgroundColor: "var(--adm-danger-bg)",
                  borderColor: "var(--adm-danger-border)",
                  color: "var(--adm-danger-fg)",
                }}
              >
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="admin-email"
                className="block text-xs font-semibold text-[var(--adm-text-secondary)] mb-1.5"
              >
                Alamat Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                maxLength={254}
                autoComplete="email"
                placeholder="admin@nusantaraindahproperty.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[var(--adm-border)] bg-[var(--adm-input-bg)] text-[var(--adm-text)] text-sm placeholder:text-[var(--adm-text-muted)] focus:outline-none focus:border-[var(--adm-primary)] focus:ring-2 focus:ring-[var(--adm-primary)]/15 transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-semibold text-[var(--adm-text-secondary)] mb-1.5"
              >
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                maxLength={128}
                autoComplete="current-password"
                placeholder="Masukkan password Anda"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[var(--adm-border)] bg-[var(--adm-input-bg)] text-[var(--adm-text)] text-sm placeholder:text-[var(--adm-text-muted)] focus:outline-none focus:border-[var(--adm-primary)] focus:ring-2 focus:ring-[var(--adm-primary)]/15 transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={loading || cooldownRemaining > 0}
              className="w-full h-11 mt-1 rounded-xl bg-[var(--adm-primary)] hover:bg-[var(--adm-primary-hover)] text-[var(--adm-primary-fg)] font-semibold text-sm disabled:opacity-60 disabled:cursor-not-allowed transition-colors shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--adm-primary)]/30"
            >
              {cooldownRemaining > 0
                ? `Tunggu ${cooldownRemaining} detik...`
                : loading
                  ? "Memproses..."
                  : "Masuk ke Dashboard"}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[var(--adm-border)] text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--adm-text-muted)] hover:text-[var(--adm-primary)] transition-colors"
            >
              <span aria-hidden="true">&larr;</span>
              <span>Kembali ke Beranda</span>
            </Link>
          </div>
        </div>

        <p className="text-center text-[11px] text-[var(--adm-text-muted)] mt-4">
          Akses terbatas untuk tim internal PT Nusantara Indah Property.
        </p>
      </div>
    </div>
  );
}
