import { createClient } from "@/lib/supabase/client";

export type AnalyticsEventName =
  | "PageView"
  | "ViewContent"
  | "Contact"
  | "Lead"
  | (string & {});

export interface TrackAnalyticsInput {
  event_name: AnalyticsEventName;
  page_path?: string;
  property_title?: string | null;
}

const UTM_STORAGE_KEY = "nip_utm_params";
const VALID_EVENTS = new Set(["PageView", "ViewContent", "Contact", "Lead"]);

interface UtmParams {
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
}

let cachedBrowserClient: ReturnType<typeof createClient> | null = null;

function getAnalyticsClient() {
  if (!cachedBrowserClient) {
    cachedBrowserClient = createClient();
  }
  return cachedBrowserClient;
}

function clampString(
  value: string | null | undefined,
  maxLength: number
): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLength);
}

function isExcludedPath(path: string): boolean {
  return path.startsWith("/admin") || path.startsWith("/login");
}

function readUtmParams(): UtmParams {
  if (typeof window === "undefined") {
    return { utm_source: null, utm_medium: null, utm_campaign: null };
  }

  const searchParams = new URLSearchParams(window.location.search);
  const urlSource = clampString(searchParams.get("utm_source"), 120);
  const urlMedium = clampString(searchParams.get("utm_medium"), 120);
  const urlCampaign = clampString(searchParams.get("utm_campaign"), 150);

  if (urlSource || urlMedium || urlCampaign) {
    const fresh: UtmParams = {
      utm_source: urlSource,
      utm_medium: urlMedium,
      utm_campaign: urlCampaign,
    };
    try {
      window.sessionStorage.setItem(UTM_STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Ignore storage access errors in private browsing modes
    }
    return fresh;
  }

  try {
    const cached = window.sessionStorage.getItem(UTM_STORAGE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached) as Partial<UtmParams>;
      return {
        utm_source: clampString(parsed.utm_source, 120),
        utm_medium: clampString(parsed.utm_medium, 120),
        utm_campaign: clampString(parsed.utm_campaign, 150),
      };
    }
  } catch {
    // Ignore storage/parse errors
  }

  return { utm_source: null, utm_medium: null, utm_campaign: null };
}

export function trackEvent({
  event_name,
  page_path,
  property_title,
}: TrackAnalyticsInput): void {
  if (typeof window === "undefined") return;
  if (!VALID_EVENTS.has(event_name)) return;

  const resolvedPath = clampString(page_path ?? window.location.pathname, 500);
  if (!resolvedPath || isExcludedPath(resolvedPath)) return;

  const { utm_source, utm_medium, utm_campaign } = readUtmParams();

  // Fire-and-forget non-blocking insert (no .select() so anon INSERT-only RLS succeeds)
  void (async () => {
    try {
      const supabase = getAnalyticsClient();
      await supabase.from("analytics_events").insert([
        {
          event_name,
          page_path: resolvedPath,
          property_title: clampString(property_title, 300),
          utm_source,
          utm_medium,
          utm_campaign,
        },
      ]);
    } catch {
      // Never block or surface analytics errors to end users
    }
  })();
}
