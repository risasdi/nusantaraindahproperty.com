interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Map<string, RateLimitEntry>>();
const MAX_ENTRIES_PER_BUCKET = 2000;

const TRUSTED_EXACT_HOSTNAMES = new Set([
  "nusantaraindahproperty.my.id",
  "www.nusantaraindahproperty.my.id",
  "nusantaraindahproperty.com",
  "www.nusantaraindahproperty.com",
  "localhost",
  "127.0.0.1",
]);

const TRUSTED_SUFFIX_HOSTNAMES = [
  ".nusantaraindahproperty.my.id",
  ".nusantaraindahproperty.com",
  ".netlify.app",
];

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(
  bucketName: string,
  key: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  let bucket = buckets.get(bucketName);
  if (!bucket) {
    bucket = new Map<string, RateLimitEntry>();
    buckets.set(bucketName, bucket);
  }

  // Opportunistic cleanup to keep memory strictly bounded
  if (bucket.size > MAX_ENTRIES_PER_BUCKET) {
    for (const [k, entry] of bucket.entries()) {
      if (entry.resetAt <= now) {
        bucket.delete(k);
      }
    }
  }

  const current = bucket.get(key);
  if (!current || current.resetAt <= now) {
    bucket.set(key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, limit - 1),
      retryAfterSeconds: Math.ceil(windowMs / 1000),
    };
  }

  if (current.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }

  current.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, limit - current.count),
    retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
  };
}

export function getClientIp(request: Request): string {
  // Netlify's authoritative client IP header
  const netlifyIp = request.headers.get("x-nf-client-connection-ip")?.trim();
  if (netlifyIp) return netlifyIp;

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return "unknown";
}

function parseHostname(rawHostOrUrl: string | null | undefined): string {
  const value = (rawHostOrUrl ?? "").split(",")[0]?.trim().toLowerCase();
  if (!value) return "";

  if (value.includes("://")) {
    try {
      return new URL(value).hostname.toLowerCase();
    } catch {
      return "";
    }
  }

  // Strip optional :port from host header (handles IPv4/domain:port)
  return value.replace(/:\d+$/, "");
}

function isTrustedHostname(hostname: string): boolean {
  if (!hostname) return false;
  if (TRUSTED_EXACT_HOSTNAMES.has(hostname)) return true;
  return TRUSTED_SUFFIX_HOSTNAMES.some((suffix) => hostname.endsWith(suffix));
}

export function isAllowedPublicOrigin(request: Request): boolean {
  const origin = request.headers.get("origin")?.trim() ?? "";
  const secFetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase() ?? "";

  // Collect dynamic allowed hostnames from request & Netlify/Next env vars
  const dynamicAllowedHostnames = new Set<string>();
  const candidates = [
    request.headers.get("x-forwarded-host"),
    request.headers.get("host"),
    request.url,
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.URL,
    process.env.DEPLOY_PRIME_URL,
    process.env.SITE_URL,
  ];

  for (const candidate of candidates) {
    const parsed = parseHostname(candidate);
    if (parsed) {
      dynamicAllowedHostnames.add(parsed);
    }
  }

  // If Origin header is present, verify it against trusted domains or request/env hosts
  if (origin) {
    let originHostname = "";
    try {
      originHostname = new URL(origin).hostname.toLowerCase();
    } catch {
      return false;
    }

    if (
      isTrustedHostname(originHostname) ||
      dynamicAllowedHostnames.has(originHostname)
    ) {
      return true;
    }

    return false;
  }

  // When Origin is omitted (e.g., same-origin or Safari edge cases),
  // never reject empty Sec-Fetch-Site; only reject explicit cross-site fetches.
  if (secFetchSite === "cross-site") {
    return false;
  }

  return true;
}

export async function readBoundedJson<T>(
  request: Request,
  maxBytes: number
): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string }> {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    return {
      ok: false,
      status: 413,
      error: "Ukuran permintaan terlalu besar.",
    };
  }

  const rawText = await request.text();
  if (Buffer.byteLength(rawText, "utf8") > maxBytes) {
    return {
      ok: false,
      status: 413,
      error: "Ukuran permintaan terlalu besar.",
    };
  }

  try {
    const parsed = JSON.parse(rawText) as T;
    if (!parsed || typeof parsed !== "object") {
      return {
        ok: false,
        status: 400,
        error: "Format data tidak valid.",
      };
    }
    return { ok: true, data: parsed };
  } catch {
    return {
      ok: false,
      status: 400,
      error: "Format JSON tidak valid.",
    };
  }
}
