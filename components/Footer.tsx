import Link from "next/link";
import {
  DEFAULT_SITE_SETTINGS,
  type SiteSettings,
} from "@/lib/site-settings";

interface FooterProps {
  settings?: SiteSettings;
}

export default function Footer({
  settings = DEFAULT_SITE_SETTINGS,
}: FooterProps) {
  return (
    <footer className="relative bg-[var(--bg-footer)] border-t border-[var(--border-gold)] pt-10 pb-20 sm:pb-10 px-5 text-[var(--text-primary)]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-[#C8A15A]/40 to-transparent"
      />
      <div className="mx-auto max-w-[1280px] flex flex-col items-center gap-4 text-center">
        <p className="font-serif text-sm sm:text-base font-medium tracking-[0.16em] text-[var(--accent-gold)] uppercase">
          {settings.company_name}
        </p>

        <nav
          aria-label="Navigasi footer"
          className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-[var(--text-secondary)]"
        >
          <Link
            href="/"
            className="hover:text-[var(--accent-gold)] transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A15A]"
          >
            Beranda
          </Link>
          <Link
            href="/#catalog"
            className="hover:text-[var(--accent-gold)] transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A15A]"
          >
            Portofolio
          </Link>
          <Link
            href="/kpr"
            className="hover:text-[var(--accent-gold)] transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A15A]"
          >
            Simulasi KPR
          </Link>
          <Link
            href="/#about"
            className="hover:text-[var(--accent-gold)] transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A15A]"
          >
            Tentang Kami
          </Link>
          <Link
            href="/#faq"
            className="hover:text-[var(--accent-gold)] transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A15A]"
          >
            FAQ
          </Link>
          <Link
            href="/#contact"
            className="hover:text-[var(--accent-gold)] transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A15A]"
          >
            Kontak
          </Link>
        </nav>

        <p className="text-xs text-[var(--text-muted)] pt-2">
          &copy; {new Date().getFullYear()} {settings.company_name}. All Rights
          Reserved.
        </p>
      </div>
    </footer>
  );
}
