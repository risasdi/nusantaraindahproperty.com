"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

interface PublicChromeProps {
  children: ReactNode;
  navbar: ReactNode;
  footer: ReactNode;
  floatingWidget: ReactNode;
}

export default function PublicChrome({
  children,
  navbar,
  footer,
  floatingWidget,
}: PublicChromeProps) {
  const pathname = usePathname();
  const isAdminRoute = pathname.startsWith("/admin");

  if (isAdminRoute) {
    return <>{children}</>;
  }

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[10000] focus:rounded-full focus:bg-[#C8A15A] focus:px-5 focus:py-2.5 focus:text-xs focus:font-bold focus:text-[#070D0C] focus:shadow-lg focus:outline-none"
      >
        Lewati ke konten utama
      </a>
      {navbar}
      {children}
      {footer}
      {floatingWidget}
    </>
  );
}
