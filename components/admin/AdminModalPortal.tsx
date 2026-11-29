"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useAdminActions } from "./AdminShell";

const emptySubscribe = () => () => {};

interface AdminModalPortalProps {
  open: boolean;
  ariaLabel: string;
  onBackdropClick?: () => void;
  children: ReactNode;
}

export default function AdminModalPortal({
  open,
  ariaLabel,
  onBackdropClick,
  children,
}: AdminModalPortalProps) {
  const { adminTheme } = useAdminActions();
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!open || !isClient || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      className="admin-theme fixed inset-0 z-[100] bg-black/55 backdrop-blur-xs overflow-y-auto p-4 sm:p-6 text-[var(--adm-text)]"
      data-admin-theme={adminTheme}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      onClick={onBackdropClick}
    >
      <div className="flex min-h-full items-center justify-center">
        {children}
      </div>
    </div>,
    document.body
  );
}
