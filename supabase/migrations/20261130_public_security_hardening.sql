-- =============================================================================
-- Nusantara Indah Property - Tahap 2: Public Security Hardening (C-2, H-4, M-2)
-- File: supabase/migrations/20261130_public_security_hardening.sql
--
-- Mengacu pada Supabase Postgres Best Practices:
--   - security-privileges : Revoke anon direct INSERT on leads; column-level
--                           SELECT on site_settings (hide ai_knowledge)
--   - schema-constraints  : Strict btrim() + phone digit regex + VALIDATE
--
-- Idempotent: aman dijalankan ulang di Supabase SQL Editor maupun `supabase db push`.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. PUBLIC.LEADS: CABUT DIRECT INSERT DARI ROLE ANON
--    Submit form leads kini melalui server-side POST /api/leads (rate-limit +
--    honeypot + validasi ketat) memakai service-role client.
-- -----------------------------------------------------------------------------
REVOKE ALL ON TABLE public.leads FROM PUBLIC, anon;
DROP POLICY IF EXISTS "leads_insert_anon" ON public.leads;

-- Pastikan authenticated admin tetap punya akses penuh yang diatur oleh RLS
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.leads TO authenticated;

-- -----------------------------------------------------------------------------
-- 2. PUBLIC.SITE_SETTINGS: COLUMN-LEVEL SELECT UNTUK ANON (SEMBUNYIKAN ai_knowledge)
--    Kolom internal `ai_knowledge` hanya dibaca server-side (/api/chat) dan
--    admin terautentikasi (/admin/settings).
-- -----------------------------------------------------------------------------
REVOKE ALL ON TABLE public.site_settings FROM PUBLIC, anon;
GRANT SELECT (
  id,
  company_name,
  whatsapp_number,
  office_address,
  operating_hours,
  kpr_interest_rate,
  instagram_url,
  tiktok_url,
  facebook_url
) ON TABLE public.site_settings TO anon;

-- Authenticated tetap memiliki akses yang dijaga ketat oleh RLS super_admin
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.site_settings TO authenticated;

-- -----------------------------------------------------------------------------
-- 3. PENGUATAN CHECK CONSTRAINT (btrim + REGEX DIGIT WA) & VALIDATE CONSTRAINT
-- -----------------------------------------------------------------------------
ALTER TABLE public.leads
  DROP CONSTRAINT IF EXISTS leads_input_length_check;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'leads_input_strict_check'
      AND conrelid = 'public.leads'::regclass
  ) THEN
    ALTER TABLE public.leads
      ADD CONSTRAINT leads_input_strict_check
      CHECK (
        char_length(btrim(name)) BETWEEN 1 AND 150
        AND char_length(btrim(whatsapp)) BETWEEN 6 AND 30
        AND regexp_replace(whatsapp, '[^0-9]', '', 'g') ~ '^[0-9]{6,16}$'
        AND (message IS NULL OR char_length(message) <= 2000)
        AND (property_title IS NULL OR char_length(property_title) <= 250)
        AND (source IS NULL OR char_length(source) <= 100)
      )
      NOT VALID;
  END IF;
END;
$$;

-- Validasi seluruh constraint terhadap baris yang sudah ada (aman bila ada data lama tidak standar)
DO $$
BEGIN
  BEGIN
    ALTER TABLE public.leads VALIDATE CONSTRAINT leads_status_check;
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'Skipped VALIDATE leads_status_check: legacy rows exist.';
  END;

  BEGIN
    ALTER TABLE public.leads VALIDATE CONSTRAINT leads_input_strict_check;
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'Skipped VALIDATE leads_input_strict_check: legacy rows exist.';
  END;

  BEGIN
    ALTER TABLE public.analytics_events VALIDATE CONSTRAINT analytics_events_valid_check;
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'Skipped VALIDATE analytics_events_valid_check: legacy rows exist.';
  END;
END;
$$;
