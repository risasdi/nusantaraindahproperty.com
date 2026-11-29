"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  extractPropertyStoragePath,
  formatAdminError,
  isValidAdminImageUrl,
  type PropertyStatusFilter,
} from "@/lib/admin-constants";
import { formatRupiah, formatThousands } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import type { DbProperty } from "@/lib/properties";
import { useAdminActions } from "./AdminShell";
import AdminModalPortal from "./AdminModalPortal";

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

const ALLOWED_IMAGE_EXTENSIONS = new Set([
  "jpg",
  "jpeg",
  "png",
  "webp",
  "avif",
]);

const MAX_IMAGE_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_PROPERTY_PRICE = 100_000_000_000; // Rp 100 Miliar
const VALID_PROPERTY_STATUSES = new Set(["DIJUAL", "TERJUAL"]);

async function removeStoragePathsBestEffort(urls: string[]): Promise<void> {
  const paths = Array.from(
    new Set(
      urls
        .map((url) => extractPropertyStoragePath(url))
        .filter((p): p is string => Boolean(p))
    )
  );
  if (paths.length === 0) return;

  try {
    const supabase = createClient();
    await supabase.storage.from("property-images").remove(paths);
  } catch {
    // Best-effort orphan cleanup; never block user workflow
  }
}
import {
  BuildingIcon,
  CheckCircleIcon,
  CloseIcon,
  EditIcon,
  EyeIcon,
  MapPinIcon,
  PlusIcon,
  SearchIcon,
  StarIcon,
  TagIcon,
  TrashIcon,
} from "./AdminIcons";

const LEGACY_SLUGS = new Set([
  "cluster-sukamukti-islamic-tipe-36",
  "cluster-sukamukti-islamic-tipe-45",
  "villa-resik",
  "taman-katapang-indah",
]);

function getPublicHref(slug: string): string {
  return LEGACY_SLUGS.has(slug) ? `/${slug}` : `/properti/${slug}`;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function extractArea(location: string): string {
  const firstSegment = location.split(",")[0]?.trim() ?? "";
  return firstSegment;
}

function formatBillionsValue(amount: number): string {
  const val = (amount / 1_000_000_000).toFixed(
    amount % 1_000_000_000 === 0 ? 0 : 1
  );
  return val.replace(".", ",");
}

function formatCompactPrice(amount: number): string {
  if (amount >= 1_000_000_000) {
    return `Rp ${formatBillionsValue(amount)} M`;
  }
  if (amount >= 1_000_000) {
    const val = Math.round(amount / 1_000_000);
    return `Rp ${val} Jt`;
  }
  return formatRupiah(amount);
}

function formatCompactPriceRange(minPrice: number, maxPrice: number): string {
  if (minPrice === maxPrice) {
    return formatCompactPrice(minPrice);
  }
  if (
    minPrice >= 1_000_000 &&
    minPrice < 1_000_000_000 &&
    maxPrice >= 1_000_000 &&
    maxPrice < 1_000_000_000
  ) {
    return `Rp ${Math.round(minPrice / 1_000_000)}–${Math.round(maxPrice / 1_000_000)} Jt`;
  }
  if (minPrice >= 1_000_000_000 && maxPrice >= 1_000_000_000) {
    return `Rp ${formatBillionsValue(minPrice)}–${formatBillionsValue(maxPrice)} M`;
  }
  if (minPrice >= 1_000_000 && maxPrice >= 1_000_000_000) {
    return `Rp ${Math.round(minPrice / 1_000_000)} Jt–${formatBillionsValue(maxPrice)} M`;
  }
  return `${formatCompactPrice(minPrice)} – ${formatCompactPrice(maxPrice)}`;
}

interface PropertyFormState {
  title: string;
  slug: string;
  location: string;
  price: string;
  type: string;
  status: string;
  bedrooms: string;
  bathrooms: string;
  land_area: string;
  building_area: string;
  description: string;
  featuresText: string;
  images: string[];
  is_featured: boolean;
}

const EMPTY_FORM: PropertyFormState = {
  title: "",
  slug: "",
  location: "",
  price: "",
  type: "Rumah",
  status: "DIJUAL",
  bedrooms: "2",
  bathrooms: "1",
  land_area: "60",
  building_area: "36",
  description: "",
  featuresText: "",
  images: [],
  is_featured: false,
};

function propertyToForm(property: DbProperty): PropertyFormState {
  return {
    title: property.title,
    slug: property.slug,
    location: property.location,
    price: formatThousands(Number(property.price) || 0),
    type: property.type ?? "Rumah",
    status: property.status ?? "DIJUAL",
    bedrooms: String(property.bedrooms ?? 2),
    bathrooms: String(property.bathrooms ?? 1),
    land_area: String(property.land_area ?? 60),
    building_area: String(property.building_area ?? 36),
    description: property.description ?? "",
    featuresText: (property.features ?? []).join("\n"),
    images: property.images ?? [],
    is_featured: Boolean(property.is_featured),
  };
}

type StatusFilter = PropertyStatusFilter;

interface AdminDashboardProps {
  initialProperties: DbProperty[];
  initialError: string | null;
  showKpiCards?: boolean;
  autoOpenCreate?: boolean;
  initialStatusFilter?: StatusFilter;
  initialEditId?: string;
  initialSearchQuery?: string;
}

const INPUT_CLASS =
  "w-full h-10 px-3.5 rounded-xl border border-[var(--adm-border)] bg-[var(--adm-input-bg)] text-sm text-[var(--adm-text)] placeholder:text-[var(--adm-text-muted)] focus:outline-none focus:border-[var(--adm-primary)] focus:ring-2 focus:ring-[var(--adm-primary)]/15 transition-colors";

const TEXTAREA_CLASS =
  "w-full p-3.5 rounded-xl border border-[var(--adm-border)] bg-[var(--adm-input-bg)] text-sm text-[var(--adm-text)] placeholder:text-[var(--adm-text-muted)] focus:outline-none focus:border-[var(--adm-primary)] focus:ring-2 focus:ring-[var(--adm-primary)]/15 transition-colors";

export default function AdminDashboard({
  initialProperties,
  initialError,
  showKpiCards = true,
  autoOpenCreate = false,
  initialStatusFilter = "all",
  initialEditId,
  initialSearchQuery = "",
}: AdminDashboardProps) {
  const router = useRouter();
  const { permissions, registerCreateHandler, globalSearch } =
    useAdminActions();
  const canManageProperties = permissions.canManageProperties;

  const initialEditTarget =
    initialEditId && canManageProperties
      ? (initialProperties.find((p) => p.id === initialEditId) ?? null)
      : null;

  const [properties, setProperties] = useState<DbProperty[]>(initialProperties);
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  const [statusFilter, setStatusFilter] =
    useState<StatusFilter>(initialStatusFilter);
  const [areaFilter, setAreaFilter] = useState<string>("all");
  const [togglingFeaturedIds, setTogglingFeaturedIds] = useState<Set<string>>(
    () => new Set()
  );
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(
    initialError
      ? {
          type: "error",
          message:
            "Gagal memuat data properti dari Supabase. Pastikan migrasi RLS di supabase/migrations/ sudah dijalankan.",
        }
      : null
  );

  // Track newly uploaded bucket URLs in the active modal session so cancelling removes orphans
  const sessionUploadedUrlsRef = useRef<string[]>([]);

  // Modal state (supports direct ?edit=<id> or ?new=1 without effect setState)
  const [isModalOpen, setIsModalOpen] = useState(
    Boolean(initialEditTarget || (autoOpenCreate && canManageProperties))
  );
  const [editingProperty, setEditingProperty] = useState<DbProperty | null>(
    initialEditTarget
  );
  const [slugTouched, setSlugTouched] = useState(Boolean(initialEditTarget));
  const [form, setForm] = useState<PropertyFormState>(
    initialEditTarget ? propertyToForm(initialEditTarget) : EMPTY_FORM
  );
  const [manualImageUrl, setManualImageUrl] = useState("");
  const [uploadingImages, setUploadingImages] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState<DbProperty | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openCreateModal = useCallback(() => {
    if (!canManageProperties) return;
    sessionUploadedUrlsRef.current = [];
    setEditingProperty(null);
    setSlugTouched(false);
    setForm(EMPTY_FORM);
    setManualImageUrl("");
    setFormError(null);
    setIsModalOpen(true);
  }, [canManageProperties]);

  const closeModal = useCallback(() => {
    if (saving || uploadingImages) return;
    const unsavedUploads = [...sessionUploadedUrlsRef.current];
    sessionUploadedUrlsRef.current = [];
    if (unsavedUploads.length > 0) {
      void removeStoragePathsBestEffort(unsavedUploads);
    }
    setIsModalOpen(false);
    setEditingProperty(null);
    setFormError(null);
  }, [saving, uploadingImages]);

  useEffect(() => {
    if (!canManageProperties) {
      registerCreateHandler(null);
      return;
    }
    registerCreateHandler(openCreateModal);
    return () => registerCreateHandler(null);
  }, [canManageProperties, registerCreateHandler, openCreateModal]);

  // Lock body scroll & close modals via Escape key
  useEffect(() => {
    if (!isModalOpen && !deleteTarget) return;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (deleteTarget && !deleting) {
        setDeleteTarget(null);
      } else if (isModalOpen && !saving && !uploadingImages) {
        closeModal();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isModalOpen, deleteTarget, deleting, saving, uploadingImages, closeModal]);

  const reloadProperties = async () => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("properties")
      .select(
        "id, slug, title, location, price, type, status, bedrooms, bathrooms, land_area, building_area, description, features, images, is_featured, created_at"
      )
      .order("created_at", { ascending: false });

    if (error) {
      setFeedback({
        type: "error",
        message: formatAdminError(error, "Gagal memuat ulang daftar properti."),
      });
      return;
    }

    setProperties((data as DbProperty[] | null) ?? []);
    router.refresh();
  };

  const openEditModal = (property: DbProperty) => {
    if (!canManageProperties) return;
    sessionUploadedUrlsRef.current = [];
    setEditingProperty(property);
    setSlugTouched(true);
    setForm(propertyToForm(property));
    setManualImageUrl("");
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleTitleChange = (value: string) => {
    setForm((prev) => ({
      ...prev,
      title: value,
      slug: !editingProperty && !slugTouched ? slugify(value) : prev.slug,
    }));
  };

  const handlePriceChange = (value: string) => {
    const digits = value.replace(/[^0-9]/g, "").slice(0, 12);
    setForm((prev) => ({
      ...prev,
      price: digits ? formatThousands(digits) : "",
    }));
  };

  const handleToggleFeatured = async (property: DbProperty) => {
    if (!canManageProperties || togglingFeaturedIds.has(property.id)) return;
    setTogglingFeaturedIds((prev) => {
      const next = new Set(prev);
      next.add(property.id);
      return next;
    });
    const nextValue = !property.is_featured;

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("properties")
        .update({ is_featured: nextValue })
        .eq("id", property.id);

      if (error) throw error;

      setProperties((prev) =>
        prev.map((item) =>
          item.id === property.id ? { ...item, is_featured: nextValue } : item
        )
      );
      router.refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        message: formatAdminError(err, "Gagal mengubah status unggulan."),
      });
    } finally {
      setTogglingFeaturedIds((prev) => {
        const next = new Set(prev);
        next.delete(property.id);
        return next;
      });
    }
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const selectedFiles = Array.from(files);

    // Pre-validate every file BEFORE uploading (strict whitelist + 5 MB cap, rejects SVG/HTML)
    for (const file of selectedFiles) {
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
      if (
        !ALLOWED_IMAGE_MIME_TYPES.has(file.type) ||
        !ALLOWED_IMAGE_EXTENSIONS.has(ext)
      ) {
        setFormError(
          `Format file "${file.name}" tidak didukung. Gunakan hanya JPG, PNG, WebP, atau AVIF.`
        );
        e.target.value = "";
        return;
      }

      if (file.size <= 0 || file.size > MAX_IMAGE_FILE_BYTES) {
        setFormError(
          `Ukuran file "${file.name}" melebihi batas maksimal 5 MB.`
        );
        e.target.value = "";
        return;
      }
    }

    setUploadingImages(true);
    setFormError(null);

    try {
      const supabase = createClient();
      const uploadedUrls: string[] = [];
      const baseSlug = slugify(form.slug || form.title || "property") || "property";

      for (const file of selectedFiles) {
        const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
        const safeName = file.name
          .replace(/\.[^.]+$/, "")
          .toLowerCase()
          .replace(/[^a-z0-9-_]/g, "-")
          .slice(0, 40);
        const filePath = `${baseSlug}/${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 7)}-${safeName || "img"}.${ext}`;

        const { error: uploadError } = await supabase.storage
          .from("property-images")
          .upload(filePath, file, {
            cacheControl: "3600",
            contentType: file.type,
            upsert: false,
          });

        if (uploadError) {
          throw new Error(
            formatAdminError(
              uploadError,
              `Gagal mengunggah "${file.name}". Pastikan format gambar valid & maksimal 5 MB.`
            )
          );
        }

        const { data: publicUrlData } = supabase.storage
          .from("property-images")
          .getPublicUrl(filePath);

        if (publicUrlData?.publicUrl) {
          uploadedUrls.push(publicUrlData.publicUrl);
        }
      }

      if (uploadedUrls.length > 0) {
        sessionUploadedUrlsRef.current = [
          ...sessionUploadedUrlsRef.current,
          ...uploadedUrls,
        ];
        setForm((prev) => ({
          ...prev,
          images: [...prev.images, ...uploadedUrls],
        }));
      }
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Gagal mengunggah gambar ke bucket property-images."
      );
    } finally {
      setUploadingImages(false);
      e.target.value = "";
    }
  };

  const handleAddManualImage = () => {
    const trimmed = manualImageUrl.trim();
    if (!trimmed) return;
    if (!isValidAdminImageUrl(trimmed)) {
      setFormError(
        "URL gambar tidak valid. Gunakan path lokal (/images/...) atau URL publik Supabase Storage."
      );
      return;
    }
    setFormError(null);
    setForm((prev) => ({
      ...prev,
      images: [...prev.images, trimmed],
    }));
    setManualImageUrl("");
  };

  const handleRemoveImage = (index: number) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index),
    }));
  };

  const handleSetPrimaryImage = (index: number) => {
    if (index === 0) return;
    setForm((prev) => {
      const next = [...prev.images];
      const [selected] = next.splice(index, 1);
      next.unshift(selected);
      return { ...prev, images: next };
    });
  };

  const handleSaveProperty = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canManageProperties) return;
    setFormError(null);

    const cleanTitle = form.title.trim();
    const cleanSlug = slugify(form.slug);
    const cleanLocation = form.location.trim();
    const numericPrice = Number(form.price.replace(/[^0-9]/g, ""));
    const normalizedStatus = form.status.trim().toUpperCase();

    if (!cleanTitle || !cleanSlug || !cleanLocation) {
      setFormError("Judul, slug, dan lokasi wajib diisi.");
      return;
    }

    if (cleanTitle.length > 180 || cleanSlug.length > 180 || cleanLocation.length > 200) {
      setFormError("Judul/slug maksimal 180 karakter dan lokasi maksimal 200 karakter.");
      return;
    }

    if (
      !Number.isFinite(numericPrice) ||
      numericPrice <= 0 ||
      numericPrice > MAX_PROPERTY_PRICE
    ) {
      setFormError(
        "Harga properti harus antara Rp 1 hingga Rp 100.000.000.000."
      );
      return;
    }

    if (!VALID_PROPERTY_STATUSES.has(normalizedStatus)) {
      setFormError("Status properti harus DIJUAL atau TERJUAL.");
      return;
    }

    if (form.description.trim().length > 5000) {
      setFormError("Deskripsi properti maksimal 5.000 karakter.");
      return;
    }

    const sanitizedImages = form.images.filter((url) =>
      isValidAdminImageUrl(url)
    );
    if (sanitizedImages.length !== form.images.length) {
      setFormError(
        "Terdapat URL gambar yang tidak valid. Hapus URL eksternal yang tidak terdaftar terlebih dahulu."
      );
      return;
    }

    const features = form.featuresText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 40);

    const payload = {
      slug: cleanSlug,
      title: cleanTitle,
      location: cleanLocation,
      price: numericPrice,
      type: form.type.trim().slice(0, 80) || "Rumah",
      status: normalizedStatus,
      bedrooms: Math.min(50, Math.max(0, parseInt(form.bedrooms, 10) || 0)),
      bathrooms: Math.min(50, Math.max(0, parseInt(form.bathrooms, 10) || 0)),
      land_area: Math.min(100_000, Math.max(0, parseInt(form.land_area, 10) || 0)),
      building_area: Math.min(
        100_000,
        Math.max(0, parseInt(form.building_area, 10) || 0)
      ),
      description: form.description.trim() || null,
      features,
      images: sanitizedImages,
      is_featured: form.is_featured,
    };

    // Determine any bucket images dropped during this edit/create session for post-save cleanup
    const originalImages = editingProperty?.images ?? [];
    const finalImageSet = new Set(sanitizedImages);
    const candidateOrphans = [
      ...originalImages,
      ...sessionUploadedUrlsRef.current,
    ].filter((url) => !finalImageSet.has(url));

    setSaving(true);

    try {
      const supabase = createClient();

      if (editingProperty) {
        const { error } = await supabase
          .from("properties")
          .update(payload)
          .eq("id", editingProperty.id);

        if (error) throw error;

        setFeedback({
          type: "success",
          message: `Properti "${payload.title}" berhasil diperbarui.`,
        });
      } else {
        const { error } = await supabase.from("properties").insert(payload);

        if (error) throw error;

        setFeedback({
          type: "success",
          message: `Properti "${payload.title}" berhasil ditambahkan.`,
        });
      }

      sessionUploadedUrlsRef.current = [];
      if (candidateOrphans.length > 0) {
        void removeStoragePathsBestEffort(candidateOrphans);
      }

      setIsModalOpen(false);
      setEditingProperty(null);
      await reloadProperties();
    } catch (err) {
      const rawMsg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: string }).message)
          : "";
      setFormError(
        rawMsg.includes("duplicate key") || rawMsg.includes("23505")
          ? `Slug "${cleanSlug}" sudah dipakai properti lain. Gunakan slug yang unik.`
          : formatAdminError(err, "Gagal menyimpan data properti.")
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !canManageProperties) return;
    setDeleting(true);

    const imagesToCleanup = deleteTarget.images ?? [];

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("properties")
        .delete()
        .eq("id", deleteTarget.id);

      if (error) throw error;

      // Remove only Supabase Storage bucket files (never touches local /images/...)
      if (imagesToCleanup.length > 0) {
        void removeStoragePathsBestEffort(imagesToCleanup);
      }

      setFeedback({
        type: "success",
        message: `Properti "${deleteTarget.title}" berhasil dihapus.`,
      });
      setDeleteTarget(null);
      await reloadProperties();
    } catch (err) {
      setFeedback({
        type: "error",
        message: formatAdminError(err, "Gagal menghapus properti."),
      });
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  // KPI calculations
  const totalCount = properties.length;
  const soldCount = properties.filter(
    (p) => (p.status ?? "").toLowerCase() === "terjual"
  ).length;
  const availableCount = totalCount - soldCount;
  const featuredCount = properties.filter((p) => p.is_featured).length;

  const prices = properties
    .map((p) => Number(p.price))
    .filter((price) => Number.isFinite(price) && price > 0);
  const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
  const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;

  const priceRangeDisplay =
    prices.length === 0
      ? "Rp 0"
      : formatCompactPriceRange(minPrice, maxPrice);

  // Dynamic area options (text before the first comma in location)
  const areaOptions = Array.from(
    new Set(
      properties
        .map((p) => extractArea(p.location))
        .filter((area) => area.length > 0)
    )
  ).sort((a, b) => a.localeCompare(b, "id"));

  // Table filtering (combines local search + Top Bar Quick Search)
  const normalizedQuery = (searchQuery || globalSearch).trim().toLowerCase();
  const filteredProperties = properties.filter((p) => {
    const isSold = (p.status ?? "").toLowerCase() === "terjual";
    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "available" && !isSold) ||
      (statusFilter === "sold" && isSold) ||
      (statusFilter === "featured" && Boolean(p.is_featured));

    const propertyArea = extractArea(p.location).toLowerCase();
    const matchesArea =
      areaFilter === "all" || propertyArea === areaFilter.toLowerCase();

    const matchesSearch =
      !normalizedQuery ||
      p.title.toLowerCase().includes(normalizedQuery) ||
      p.location.toLowerCase().includes(normalizedQuery) ||
      p.slug.toLowerCase().includes(normalizedQuery) ||
      (p.type ?? "").toLowerCase().includes(normalizedQuery);

    return matchesStatus && matchesArea && matchesSearch;
  });

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-sans text-lg sm:text-xl font-bold text-[var(--adm-text)] leading-tight">
            Kelola Properti
          </h1>
          <p className="text-xs text-[var(--adm-text-muted)] mt-0.5">
            Atur katalog properti, status penjualan, unit unggulan, dan galeri
            foto website.
          </p>
        </div>

        {canManageProperties && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-xl bg-[var(--adm-primary)] hover:bg-[var(--adm-primary-hover)] text-[var(--adm-primary-fg)] text-xs font-semibold transition-colors shadow-xs cursor-pointer self-start sm:self-auto"
          >
            <PlusIcon className="w-3.5 h-3.5" />
            <span>Tambah Properti</span>
          </button>
        )}
      </div>

      {/* Feedback Alert */}
      {feedback && (
        <div
          role="status"
          className={`rounded-2xl px-4 py-3 flex items-center justify-between gap-4 border text-xs sm:text-sm font-medium ${
            feedback.type === "success"
              ? "adm-badge-emerald"
              : "adm-badge-rose"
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
      {showKpiCards && (
        <section
          aria-label="Ringkasan statistik properti"
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
        >
          {/* KPI 1: Total Properti */}
          <div className="rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] overflow-hidden flex flex-col justify-between">
            <div className="p-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[var(--adm-text-muted)]">
                  Total Properti
                </p>
                <p className="mt-1.5 text-2xl font-sans font-bold tracking-tight tabular-nums text-[var(--adm-text)]">
                  {totalCount}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl adm-badge-gold border flex items-center justify-center shrink-0">
                <BuildingIcon className="w-5 h-5" />
              </div>
            </div>
            <div className="px-4 py-2.5 bg-[var(--adm-surface-subtle)] border-t border-[var(--adm-border)] flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[var(--adm-text-secondary)] tabular-nums">
                {featuredCount} unit unggulan
              </span>
              <span className="text-[var(--adm-text-muted)]">Katalog aktif</span>
            </div>
          </div>

          {/* KPI 2: Dijual / Tersedia */}
          <div className="rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] overflow-hidden flex flex-col justify-between">
            <div className="p-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[var(--adm-text-muted)]">
                  Dijual / Tersedia
                </p>
                <p className="mt-1.5 text-2xl font-sans font-bold tracking-tight tabular-nums text-[var(--adm-text)]">
                  {availableCount}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl adm-badge-emerald border flex items-center justify-center shrink-0">
                <CheckCircleIcon className="w-5 h-5" />
              </div>
            </div>
            <div className="px-4 py-2.5 bg-[var(--adm-surface-subtle)] border-t border-[var(--adm-border)] flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[var(--adm-trend-fg)] tabular-nums">
                {totalCount > 0
                  ? `${Math.round((availableCount / totalCount) * 100)}% siap dipasarkan`
                  : "0%"}
              </span>
              <button
                type="button"
                onClick={() => setStatusFilter("available")}
                className="font-medium text-[var(--adm-text-secondary)] hover:text-[var(--adm-primary)] cursor-pointer"
              >
                Filter &rarr;
              </button>
            </div>
          </div>

          {/* KPI 3: Terjual */}
          <div className="rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] overflow-hidden flex flex-col justify-between">
            <div className="p-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[var(--adm-text-muted)]">
                  Unit Terjual
                </p>
                <p className="mt-1.5 text-2xl font-sans font-bold tracking-tight tabular-nums text-[var(--adm-text)]">
                  {soldCount}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl adm-badge-rose border flex items-center justify-center shrink-0">
                <StarIcon className="w-5 h-5" />
              </div>
            </div>
            <div className="px-4 py-2.5 bg-[var(--adm-surface-subtle)] border-t border-[var(--adm-border)] flex items-center justify-between text-[11px]">
              <span className="text-[var(--adm-text-muted)]">
                Arsip unit terjual
              </span>
              <button
                type="button"
                onClick={() => setStatusFilter("sold")}
                className="font-medium text-[var(--adm-text-secondary)] hover:text-[var(--adm-primary)] cursor-pointer"
              >
                Filter &rarr;
              </button>
            </div>
          </div>

          {/* KPI 4: Rentang Harga */}
          <div className="rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] overflow-hidden flex flex-col justify-between">
            <div className="p-4 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[var(--adm-text-muted)]">
                  Rentang Harga
                </p>
                <p className="mt-1.5 text-xl xl:text-[1.2rem] 2xl:text-2xl font-sans font-bold tracking-tight tabular-nums text-[var(--adm-text)] leading-snug">
                  {priceRangeDisplay}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl adm-badge-gold border flex items-center justify-center shrink-0">
                <TagIcon className="w-5 h-5" />
              </div>
            </div>
            <div className="px-4 py-2.5 bg-[var(--adm-surface-subtle)] border-t border-[var(--adm-border)] text-[11px] text-[var(--adm-text-muted)] tabular-nums truncate">
              {prices.length > 0
                ? `${formatRupiah(minPrice)} – ${formatRupiah(maxPrice)}`
                : "Belum ada data harga"}
            </div>
          </div>
        </section>
      )}

      {/* Row 2: Modern Properties Card (Matching Dashboard Active Properties Standard) */}
      <section className="rounded-2xl bg-[var(--adm-surface)] border border-[var(--adm-border)] overflow-hidden">
        {/* Toolbar: Pill Status Tabs + Search & Area */}
        <div className="p-5 border-b border-[var(--adm-border)] flex flex-col gap-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            {/* Pill Status Filter Tabs */}
            <div
              role="tablist"
              aria-label="Filter status properti"
              className="flex flex-wrap items-center gap-1.5"
            >
              {(
                [
                  { id: "all", label: "Semua", count: totalCount },
                  { id: "available", label: "Dijual", count: availableCount },
                  { id: "sold", label: "Terjual", count: soldCount },
                  { id: "featured", label: "Unggulan", count: featuredCount },
                ] as const
              ).map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setStatusFilter(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? "bg-[var(--adm-primary)] text-[var(--adm-primary-fg)]"
                        : "bg-[var(--adm-surface-subtle)] text-[var(--adm-text-secondary)] border border-[var(--adm-border)] hover:text-[var(--adm-text)] hover:border-[var(--adm-border-strong)]"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`tabular-nums text-[11px] ${
                        active ? "opacity-85" : "text-[var(--adm-text-muted)]"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search & Area Filter */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative flex-1 sm:w-60">
                <SearchIcon className="w-4 h-4 text-[var(--adm-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  placeholder="Cari judul, lokasi, atau tipe..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-9 pl-9 pr-3 rounded-xl border border-[var(--adm-border)] bg-[var(--adm-input-bg)] text-xs sm:text-sm text-[var(--adm-text)] placeholder:text-[var(--adm-text-muted)] focus:outline-none focus:border-[#C8A15A] focus:ring-2 focus:ring-[#C8A15A]/20 transition-colors"
                />
              </div>

              <select
                aria-label="Filter area properti"
                value={areaFilter}
                onChange={(e) => setAreaFilter(e.target.value)}
                className="h-9 px-3 rounded-xl border border-[var(--adm-border)] bg-[var(--adm-input-bg)] text-xs sm:text-sm font-medium text-[var(--adm-text)] focus:outline-none focus:border-[#C8A15A] focus:ring-2 focus:ring-[#C8A15A]/20 transition-colors cursor-pointer"
              >
                <option value="all">Semua Area</option>
                {areaOptions.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Modern Horizontal Property Rows */}
        {filteredProperties.length === 0 ? (
          <div className="py-16 px-6 text-center text-[var(--adm-text-muted)]">
            <p className="font-semibold text-[var(--adm-text)]">
              {properties.length === 0
                ? "Belum ada data properti di Supabase"
                : "Tidak ada properti yang cocok dengan filter"}
            </p>
            <p className="text-xs text-[var(--adm-text-muted)] mt-1">
              {properties.length === 0
                ? "Tambahkan properti pertama Anda atau jalankan supabase/seed.sql di SQL Editor."
                : "Coba ubah kata kunci pencarian atau reset filter status."}
            </p>
            {properties.length === 0 && canManageProperties && (
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--adm-primary)] hover:bg-[var(--adm-primary-hover)] text-[var(--adm-primary-fg)] text-xs font-semibold transition-colors cursor-pointer"
              >
                <PlusIcon className="w-4 h-4" />
                Tambah Properti Baru
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[var(--adm-border)]">
            {filteredProperties.map((property) => {
              const thumb = property.images?.[0];
              const photoCount = property.images?.length ?? 0;
              const isSold =
                (property.status ?? "").toLowerCase() === "terjual";
              const isToggling = togglingFeaturedIds.has(property.id);

              return (
                <div
                  key={property.id}
                  className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[var(--adm-surface-subtle)]/70 transition-colors"
                >
                  {/* Left: Thumbnail + Price + Title + Specs + Location */}
                  <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                    <div className="relative w-24 h-16 sm:w-28 sm:h-[72px] rounded-xl overflow-hidden bg-[var(--adm-surface-subtle)] shrink-0 border border-[var(--adm-border)]">
                      {thumb ? (
                        <Image
                          src={thumb}
                          alt={property.title}
                          fill
                          loading="lazy"
                          decoding="async"
                          sizes="112px"
                          className="object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[10px] text-[var(--adm-text-muted)] font-semibold">
                          No Img
                        </div>
                      )}
                      {photoCount > 0 && (
                        <span className="absolute bottom-1 left-1 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-white">
                          {photoCount}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                        <p className="text-sm sm:text-base font-sans font-bold tabular-nums text-[var(--adm-text)]">
                          {formatRupiah(Number(property.price) || 0)}
                        </p>
                        <span className="text-[11px] font-medium text-[var(--adm-text-muted)]">
                          {property.type || "Rumah"}
                        </span>
                      </div>

                      <p className="mt-0.5 text-xs sm:text-sm font-semibold text-[var(--adm-heading)] truncate">
                        {property.title}
                      </p>

                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--adm-text-muted)]">
                        <span className="tabular-nums">
                          {property.bedrooms ?? 0} KT &bull;{" "}
                          {property.bathrooms ?? 0} KM &bull; LB{" "}
                          {property.building_area ?? 0}m&sup2; / LT{" "}
                          {property.land_area ?? 0}m&sup2;
                        </span>
                        <span className="inline-flex items-center gap-1 truncate max-w-[220px]">
                          <MapPinIcon className="w-3 h-3 text-[var(--adm-gold)] shrink-0" />
                          <span className="truncate">{property.location}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Status Badge + Featured Toggle + Compact Actions */}
                  <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2.5 shrink-0 pt-2.5 lg:pt-0 border-t lg:border-t-0 border-[var(--adm-border)]">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                          isSold ? "adm-badge-rose" : "adm-badge-emerald"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isSold ? "bg-rose-500" : "bg-emerald-500"
                          }`}
                        />
                        {property.status || "DIJUAL"}
                      </span>

                      {canManageProperties ? (
                        <button
                          type="button"
                          disabled={isToggling}
                          onClick={() => handleToggleFeatured(property)}
                          title={
                            property.is_featured
                              ? "Hapus dari Properti Unggulan"
                              : "Jadikan Properti Unggulan"
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer disabled:opacity-50 ${
                            property.is_featured
                              ? "adm-badge-gold"
                              : "bg-[var(--adm-surface-subtle)] border-[var(--adm-border)] text-[var(--adm-text-muted)] hover:text-[var(--adm-text)] hover:border-[var(--adm-border-strong)]"
                          }`}
                        >
                          <StarIcon
                            className="w-3 h-3"
                            fill={
                              property.is_featured ? "currentColor" : "none"
                            }
                          />
                          <span>
                            {property.is_featured ? "Unggulan" : "Standar"}
                          </span>
                        </button>
                      ) : (
                        property.is_featured && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border adm-badge-gold">
                            <StarIcon className="w-3 h-3" fill="currentColor" />
                            <span>Unggulan</span>
                          </span>
                        )
                      )}
                    </div>

                    <div className="inline-flex items-center gap-1.5">
                      <Link
                        href={getPublicHref(property.slug)}
                        target="_blank"
                        title="Lihat halaman publik"
                        aria-label={`Lihat halaman publik ${property.title}`}
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[var(--adm-border)] bg-[var(--adm-surface)] hover:bg-[var(--adm-surface-hover)] hover:border-[var(--adm-border-strong)] text-[var(--adm-text-secondary)] hover:text-[var(--adm-text)] transition-colors"
                      >
                        <EyeIcon className="w-3.5 h-3.5" />
                      </Link>
                      {canManageProperties && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditModal(property)}
                            title="Edit properti"
                            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[var(--adm-border)] bg-[var(--adm-surface)] hover:bg-[var(--adm-surface-hover)] hover:border-[var(--adm-border-strong)] text-xs font-semibold text-[var(--adm-text-secondary)] hover:text-[var(--adm-text)] transition-colors cursor-pointer"
                          >
                            <EditIcon className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(property)}
                            title="Hapus properti"
                            aria-label={`Hapus ${property.title}`}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-lg adm-badge-rose border hover:opacity-85 transition-opacity cursor-pointer"
                          >
                            <TrashIcon className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="px-5 py-3 bg-[var(--adm-surface-subtle)] border-t border-[var(--adm-border)] flex items-center justify-between text-xs text-[var(--adm-text-muted)]">
          <span className="tabular-nums">
            Menampilkan {filteredProperties.length} dari {totalCount} properti
          </span>
          {(statusFilter !== "all" || areaFilter !== "all" || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setStatusFilter("all");
                setAreaFilter("all");
                setSearchQuery("");
              }}
              className="font-semibold text-[var(--adm-primary)] hover:underline cursor-pointer"
            >
              Reset Filter
            </button>
          )}
        </div>
      </section>

      {/* Add / Edit Property Modal (Portaled to document.body at z-[100]) */}
      <AdminModalPortal
        open={isModalOpen}
        ariaLabel={editingProperty ? "Edit Properti" : "Tambah Properti Baru"}
        onBackdropClick={closeModal}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="bg-[var(--adm-surface)] w-full max-w-3xl rounded-2xl shadow-2xl border border-[var(--adm-border)] overflow-hidden flex flex-col max-h-[90vh]"
        >
              {/* Sticky Modal Header */}
              <div className="bg-[var(--adm-surface-subtle)] border-b border-[var(--adm-border)] text-[var(--adm-text)] px-6 py-4 flex items-center justify-between gap-4 shrink-0">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--adm-gold)]">
                    {editingProperty ? "Perbarui Data" : "Listing Baru"}
                  </p>
                  <h2 className="font-sans text-lg sm:text-xl font-bold mt-0.5 truncate text-[var(--adm-text)]">
                    {editingProperty
                      ? `Edit: ${editingProperty.title}`
                      : "Tambah Properti Baru"}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={closeModal}
                  className="w-9 h-9 rounded-xl bg-[var(--adm-surface)] hover:bg-[var(--adm-surface-hover)] border border-[var(--adm-border)] text-[var(--adm-text-secondary)] hover:text-[var(--adm-text)] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  aria-label="Tutup modal"
                >
                  <CloseIcon className="w-5 h-5" />
                </button>
              </div>

              {/* Scrollable Form Body */}
              <form
                id="property-crud-form"
                onSubmit={handleSaveProperty}
                className="p-6 flex-1 min-h-0 overflow-y-auto space-y-5"
              >
                {formError && (
                  <div className="rounded-xl adm-badge-rose border px-4 py-3 text-sm font-medium">
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--adm-text-secondary)] mb-1.5">
                      Judul Properti *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Cluster Harmoni Tipe 45"
                      value={form.title}
                      onChange={(e) => handleTitleChange(e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--adm-text-secondary)] mb-1.5">
                      Slug URL *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="cluster-harmoni-tipe-45"
                      value={form.slug}
                      onChange={(e) => {
                        setSlugTouched(true);
                        setForm((prev) => ({ ...prev, slug: e.target.value }));
                      }}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--adm-text-secondary)] mb-1.5">
                      Lokasi *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Katapang, Bandung, Jawa Barat"
                      value={form.location}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          location: e.target.value,
                        }))
                      }
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--adm-text-secondary)] mb-1.5">
                      Harga (Rp) *
                    </label>
                    <input
                      type="text"
                      required
                      inputMode="numeric"
                      placeholder="500.000.000"
                      value={form.price}
                      onChange={(e) => handlePriceChange(e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--adm-text-secondary)] mb-1.5">
                      Tipe / Nama Proyek
                    </label>
                    <input
                      type="text"
                      placeholder="Rumah / Cluster Sukamukti Islamic / Villa Resik"
                      value={form.type}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, type: e.target.value }))
                      }
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--adm-text-secondary)] mb-1.5">
                      Status
                    </label>
                    <select
                      value={form.status}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, status: e.target.value }))
                      }
                      className={INPUT_CLASS}
                    >
                      <option value="DIJUAL" >
                        DIJUAL
                      </option>
                      <option
                        value="Tersedia"
                        
                      >
                        Tersedia
                      </option>
                      <option
                        value="TERJUAL"
                        
                      >
                        TERJUAL
                      </option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--adm-text-secondary)] mb-1.5">
                      Kamar Tidur
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={form.bedrooms}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          bedrooms: e.target.value,
                        }))
                      }
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--adm-text-secondary)] mb-1.5">
                      Kamar Mandi
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={form.bathrooms}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          bathrooms: e.target.value,
                        }))
                      }
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--adm-text-secondary)] mb-1.5">
                      Luas Tanah (m²)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={form.land_area}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          land_area: e.target.value,
                        }))
                      }
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--adm-text-secondary)] mb-1.5">
                      Luas Bangunan (m²)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={form.building_area}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          building_area: e.target.value,
                        }))
                      }
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                <div>
                  <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={form.is_featured}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          is_featured: e.target.checked,
                        }))
                      }
                      className="w-4 h-4 accent-[#C8A15A] rounded"
                    />
                    <span className="text-sm font-medium text-[var(--adm-text)]">
                      Tampilkan sebagai Properti Unggulan di Homepage
                    </span>
                  </label>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--adm-text-secondary)] mb-1.5">
                    Deskripsi Properti
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Tulis deskripsi keunggulan hunian..."
                    value={form.description}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        description: e.target.value,
                      }))
                    }
                    className={TEXTAREA_CLASS}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--adm-text-secondary)] mb-1.5">
                    Spesifikasi Bangunan (1 poin per baris)
                  </label>
                  <textarea
                    rows={4}
                    placeholder={
                      "Pondasi Batu Belah\nDinding Bata Merah\nRangka Atap Baja Ringan\nListrik 1300 Watt"
                    }
                    value={form.featuresText}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        featuresText: e.target.value,
                      }))
                    }
                    className={TEXTAREA_CLASS}
                  />
                </div>

                {/* Image Upload Section */}
                <div className="rounded-2xl border border-[var(--adm-border)] bg-[var(--adm-input-bg)] p-4 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--adm-gold)]">
                        Galeri Foto (Bucket: property-images)
                      </label>
                      <p className="text-xs text-[var(--adm-text-muted)] mt-0.5">
                        Foto pertama otomatis menjadi gambar sampul (thumbnail).
                      </p>
                    </div>
                    <label className="inline-flex items-center justify-center px-4 py-2 rounded-full bg-[var(--adm-primary)] hover:bg-[var(--adm-primary-hover)] text-[var(--adm-primary-fg)] text-xs font-bold transition cursor-pointer shrink-0">
                      {uploadingImages ? "Mengunggah..." : "+ Upload Gambar"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        multiple
                        disabled={uploadingImages}
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {/* Manual URL input */}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      placeholder="Atau tempel URL / path gambar (/images/... atau https://...)"
                      value={manualImageUrl}
                      onChange={(e) => setManualImageUrl(e.target.value)}
                      className="flex-1 h-10 px-3.5 rounded-xl border border-[var(--adm-border)] bg-[var(--adm-surface)] text-xs text-[var(--adm-text)] placeholder:text-[var(--adm-text-muted)] focus:outline-none focus:border-[#C8A15A]"
                    />
                    <button
                      type="button"
                      onClick={handleAddManualImage}
                      className="px-4 h-10 rounded-xl border border-[var(--adm-border)] bg-[var(--adm-surface-hover)] text-xs font-semibold text-[var(--adm-text)] hover:border-[var(--adm-border-strong)] hover:text-[var(--adm-gold)] transition cursor-pointer shrink-0"
                    >
                      Tambah URL
                    </button>
                  </div>

                  {form.images.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {form.images.map((url, idx) => (
                        <div
                          key={`${url}-${idx}`}
                          className="relative group rounded-xl overflow-hidden bg-[var(--adm-surface)] border border-[var(--adm-border)] aspect-[4/3]"
                        >
                          <Image
                            src={url}
                            alt={`Preview ${idx + 1}`}
                            fill
                            sizes="160px"
                            className="object-cover"
                          />
                          {idx === 0 && (
                            <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-[var(--adm-primary)] text-[var(--adm-primary-fg)] text-[10px] font-bold">
                              Sampul
                            </span>
                          )}
                          <div className="absolute inset-x-0 bottom-0 bg-black/75 p-1.5 flex items-center justify-between gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition">
                            {idx > 0 ? (
                              <button
                                type="button"
                                onClick={() => handleSetPrimaryImage(idx)}
                                className="text-[10px] font-bold text-amber-300 hover:underline cursor-pointer"
                              >
                                Jadikan Sampul
                              </button>
                            ) : (
                              <span className="text-[10px] font-semibold text-white/90">
                                Utama
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => handleRemoveImage(idx)}
                              className="text-[10px] font-bold text-rose-300 hover:text-rose-200 cursor-pointer"
                            >
                              Hapus
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </form>

              {/* Sticky Modal Footer */}
              <div className="px-6 py-4 bg-[var(--adm-surface-subtle)] border-t border-[var(--adm-border)] flex items-center justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving || uploadingImages}
                  className="h-9 px-4 rounded-xl border border-[var(--adm-border)] bg-[var(--adm-surface)] hover:bg-[var(--adm-surface-hover)] text-xs sm:text-sm font-semibold text-[var(--adm-text-secondary)] hover:text-[var(--adm-text)] transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  form="property-crud-form"
                  disabled={saving || uploadingImages}
                  className="h-9 px-5 rounded-xl bg-[var(--adm-primary)] hover:bg-[var(--adm-primary-hover)] text-[var(--adm-primary-fg)] text-xs sm:text-sm font-semibold disabled:opacity-60 transition-colors shadow-xs cursor-pointer"
                >
                  {saving
                    ? "Menyimpan..."
                    : editingProperty
                      ? "Simpan Perubahan"
                      : "Simpan Properti"}
                </button>
              </div>
        </div>
      </AdminModalPortal>

      {/* Delete Confirmation Modal (Portaled to document.body at z-[100]) */}
      <AdminModalPortal
        open={Boolean(deleteTarget)}
        ariaLabel="Konfirmasi hapus properti"
        onBackdropClick={() => !deleting && setDeleteTarget(null)}
      >
        {deleteTarget && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[var(--adm-surface)] w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl p-6 shadow-2xl border border-[var(--adm-border)]"
          >
            <h3 className="font-sans text-lg font-bold text-[var(--adm-text)]">
              Hapus Properti?
            </h3>
            <p className="text-sm text-[var(--adm-text-secondary)] mt-2 leading-relaxed">
              Anda yakin ingin menghapus{" "}
              <strong className="text-[var(--adm-text)]">
                {deleteTarget.title}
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
