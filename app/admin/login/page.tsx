import AdminLoginForm from "@/components/admin/AdminLoginForm";
import { sanitizeAdminRedirectPath } from "@/lib/admin-constants";

interface AdminLoginPageProps {
  searchParams: Promise<{
    error?: string | string[];
    redirectedFrom?: string | string[];
  }>;
}

function getSingle(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function AdminLoginPage({
  searchParams,
}: AdminLoginPageProps) {
  const params = await searchParams;
  const errorParam = getSingle(params.error);
  const redirectTo = sanitizeAdminRedirectPath(getSingle(params.redirectedFrom));

  const initialError =
    errorParam === "inactive"
      ? "Akun Anda dinonaktifkan atau belum memiliki akses admin aktif. Silakan hubungi Super Admin."
      : null;

  return (
    <AdminLoginForm initialError={initialError} redirectTo={redirectTo} />
  );
}
