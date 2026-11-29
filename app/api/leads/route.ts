import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import {
  checkRateLimit,
  getClientIp,
  isAllowedPublicOrigin,
  readBoundedJson,
} from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PHONE_CHARS_REGEX = /^[+0-9()\-\s]+$/;
const MAX_BODY_BYTES = 8 * 1024; // 8 KB
const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes

interface LeadRequestPayload {
  name?: unknown;
  whatsapp?: unknown;
  property_id?: unknown;
  property_title?: unknown;
  message?: unknown;
  source?: unknown;
  website?: unknown; // Honeypot field (must remain empty for humans)
}

function getLeadsInsertClient() {
  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    return createAdminClient();
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    return null;
  }

  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export async function POST(request: Request) {
  if (!isAllowedPublicOrigin(request)) {
    console.error("POST /api/leads blocked by Origin check:", {
      origin: request.headers.get("origin"),
      host: request.headers.get("host"),
      forwardedHost: request.headers.get("x-forwarded-host"),
      secFetchSite: request.headers.get("sec-fetch-site"),
    });
    return NextResponse.json(
      { error: "Permintaan tidak diizinkan." },
      { status: 403 }
    );
  }

  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(
    "public-leads",
    ip,
    RATE_LIMIT_MAX,
    RATE_LIMIT_WINDOW_MS
  );
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error:
          "Terlalu banyak permintaan dalam waktu singkat. Silakan coba lagi beberapa menit lagi.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      }
    );
  }

  const parsed = await readBoundedJson<LeadRequestPayload>(
    request,
    MAX_BODY_BYTES
  );
  if (!parsed.ok) {
    return NextResponse.json(
      { error: parsed.error },
      { status: parsed.status }
    );
  }

  const body = parsed.data;

  // Silent success when honeypot is populated by automated bots
  if (typeof body.website === "string" && body.website.trim().length > 0) {
    return NextResponse.json({ ok: true }, { status: 200 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const whatsapp = typeof body.whatsapp === "string" ? body.whatsapp.trim() : "";
  const digitsOnly = whatsapp.replace(/[^0-9]/g, "");
  const message =
    typeof body.message === "string" ? body.message.trim() : "";
  const propertyTitle =
    typeof body.property_title === "string" ? body.property_title.trim() : "";
  const source =
    typeof body.source === "string" && body.source.trim().length > 0
      ? body.source.trim().slice(0, 100)
      : "Website";
  const rawPropertyId =
    typeof body.property_id === "string" ? body.property_id.trim() : "";
  const validPropertyUuid = UUID_REGEX.test(rawPropertyId)
    ? rawPropertyId
    : null;

  if (!name || name.length > 150) {
    return NextResponse.json(
      { error: "Mohon masukkan nama lengkap yang valid (maksimal 150 karakter)." },
      { status: 400 }
    );
  }

  if (
    !whatsapp ||
    whatsapp.length > 30 ||
    !PHONE_CHARS_REGEX.test(whatsapp) ||
    digitsOnly.length < 9 ||
    digitsOnly.length > 16
  ) {
    return NextResponse.json(
      { error: "Mohon masukkan nomor WhatsApp yang valid (9–16 digit angka)." },
      { status: 400 }
    );
  }

  if (message.length > 2000) {
    return NextResponse.json(
      { error: "Pesan terlalu panjang (maksimal 2.000 karakter)." },
      { status: 400 }
    );
  }

  const supabase = getLeadsInsertClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Layanan formulir sedang tidak tersedia. Silakan hubungi kami via WhatsApp." },
      { status: 503 }
    );
  }

  try {
    const { error } = await supabase.from("leads").insert([
      {
        name,
        whatsapp,
        property_id: validPropertyUuid,
        property_title: propertyTitle ? propertyTitle.slice(0, 250) : null,
        message: message || null,
        source,
        status: "Baru",
        assigned_to: null,
      },
    ]);

    if (error) {
      console.error("POST /api/leads insert error:", error.message);
      return NextResponse.json(
        {
          error:
            "Gagal menyimpan permintaan Anda saat ini. Silakan coba lagi atau hubungi kami langsung via WhatsApp.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    console.error("POST /api/leads unexpected error:", err);
    return NextResponse.json(
      {
        error:
          "Terjadi gangguan koneksi pada server. Silakan coba kembali sebentar lagi.",
      },
      { status: 500 }
    );
  }
}
