"use client";

import { useCallback, useSyncExternalStore } from "react";

export type SiteTheme = "dark" | "light";

const THEME_STORAGE_KEY = "nip_theme";
const THEME_CHANGE_EVENT = "nip-theme-change";

function subscribeTheme(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  const handleStorage = (e: StorageEvent) => {
    if (e.key === THEME_STORAGE_KEY) {
      const next: SiteTheme = e.newValue === "light" ? "light" : "dark";
      applyThemeToDom(next);
      callback();
    }
  };

  window.addEventListener(THEME_CHANGE_EVENT, callback);
  window.addEventListener("storage", handleStorage);

  return () => {
    window.removeEventListener(THEME_CHANGE_EVENT, callback);
    window.removeEventListener("storage", handleStorage);
  };
}

function getThemeSnapshot(): SiteTheme {
  if (typeof document === "undefined") return "dark";
  return document.documentElement.getAttribute("data-theme") === "light"
    ? "light"
    : "dark";
}

function getServerThemeSnapshot(): SiteTheme {
  return "dark";
}

function applyThemeToDom(theme: SiteTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);
  root.classList.remove("dark", "light");
  root.classList.add(theme);

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute("content", theme === "light" ? "#F8F7F4" : "#070D0C");
  }
}

export function useSiteTheme() {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  );

  const setTheme = useCallback((next: SiteTheme) => {
    applyThemeToDom(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors in private browsing modes
    }
    window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
  }, []);

  const toggleTheme = useCallback(() => {
    const current = getThemeSnapshot();
    setTheme(current === "dark" ? "light" : "dark");
  }, [setTheme]);

  return { theme, setTheme, toggleTheme };
}

interface ThemeToggleButtonProps {
  className?: string;
  showLabel?: boolean;
}

export function ThemeToggleButton({
  className = "",
  showLabel = false,
}: ThemeToggleButtonProps) {
  const { toggleTheme } = useSiteTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="Ubah tema gelap atau terang"
      title="Ubah tema (Dark / Light)"
      className={`theme-toggle-btn cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A15A] ${className}`.trim()}
    >
      {/* Sun icon shown in Dark Mode (click to switch to Light) */}
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.85}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="theme-icon-sun w-4 h-4 shrink-0"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
      </svg>

      {/* Moon icon shown in Light Mode (click to switch to Dark) */}
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.85}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="theme-icon-moon w-4 h-4 shrink-0"
        aria-hidden="true"
      >
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
      </svg>

      {showLabel && (
        <>
          <span className="theme-label-to-light text-xs font-semibold">
            Mode Terang
          </span>
          <span className="theme-label-to-dark text-xs font-semibold">
            Mode Gelap
          </span>
        </>
      )}
    </button>
  );
}
