"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

interface AdminLoginFormProps {
  initialError?: string | null;
}

export default function AdminLoginForm({
  initialError = null,
}: AdminLoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(initialError);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { data: authData, error: signInError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (signInError) {
        setError(
          signInError.message === "Invalid login credentials"
            ? "Email atau password salah. Silakan coba lagi."
            : signInError.message
        );
        return;
      }

      if (authData.user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("is_active")
          .eq("id", authData.user.id)
          .maybeSingle();

        if (profile && profile.is_active === false) {
          await supabase.auth.signOut();
          setError("Akun Anda dinonaktifkan. Silakan hubungi Super Admin.");
          return;
        }
      }

      router.push("/admin");
      router.refresh();
    } catch {
      setError("Terjadi kesalahan saat login. Periksa koneksi Anda.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--adm-bg)] text-[var(--adm-text)] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-[420px]">
        {/* Main SaaS Auth Card */}
        <div className="rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] shadow-sm p-7 sm:p-9">
          {/* Brand Header */}
          <div className="flex flex-col items-center text-center mb-7">
            <div className="mb-4 p-2 rounded-2xl bg-[var(--adm-surface-subtle)] border border-[#C8A15A]/35 shadow-xs">
              <Image
                src="/images/logo/logo-10.png"
                alt="Nusantara Indah Property"
                width={48}
                height={48}
                className="rounded-xl"
                priority
              />
            </div>

            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-[0.16em] uppercase bg-[#C8A15A]/12 text-[var(--adm-gold)] border border-[#C8A15A]/30 mb-3">
              Nusantara Indah Property
            </span>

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
                autoComplete="current-password"
                placeholder="Masukkan password Anda"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[var(--adm-border)] bg-[var(--adm-input-bg)] text-[var(--adm-text)] text-sm placeholder:text-[var(--adm-text-muted)] focus:outline-none focus:border-[var(--adm-primary)] focus:ring-2 focus:ring-[var(--adm-primary)]/15 transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 mt-1 rounded-xl bg-[var(--adm-primary)] hover:bg-[var(--adm-primary-hover)] text-[var(--adm-primary-fg)] font-semibold text-sm disabled:opacity-60 disabled:cursor-not-allowed transition-colors shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--adm-primary)]/30"
            >
              {loading ? "Memproses..." : "Masuk ke Dashboard"}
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
