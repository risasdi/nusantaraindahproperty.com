-- =============================================================================
-- Nusantara Indah Property - Tahap 3: Admin Panel & Storage Security Hardening
-- File: supabase/migrations/20261201_admin_security_hardening.sql
--
-- Mencakup temuan Audit Fase 2 (C-2, M-1):
--   1. Membatasi MIME type & ukuran file (5 MB) pada bucket `property-images`
--      (menolak SVG / HTML / file non-gambar di level Supabase Storage).
--   2. Menambahkan CHECK constraint pada `public.properties` dan
--      `public.site_settings` (harga positif, status valid, batas panjang,
--      suku bunga KPR 0-30%, ai_knowledge <= 2000 karakter).
--
-- CATATAN: Tidak mengubah atau mencabut hak akses `service_role`.
-- Idempotent: aman dijalankan ulang di Supabase SQL Editor maupun `supabase db push`.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. STORAGE BUCKET `property-images`: WHITELIST MIME & BATAS UKURAN 5 MB
-- -----------------------------------------------------------------------------
UPDATE storage.buckets
SET
  file_size_limit = 5242880, -- 5 MB
  allowed_mime_types = ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/avif'
  ]
WHERE id = 'property-images';

-- -----------------------------------------------------------------------------
-- 2. CHECK CONSTRAINTS PADA public.properties & public.site_settings
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'properties_price_range_check'
      AND conrelid = 'public.properties'::regclass
  ) THEN
    ALTER TABLE public.properties
      ADD CONSTRAINT properties_price_range_check
      CHECK (price > 0 AND price <= 100000000000)
      NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'properties_status_valid_check'
      AND conrelid = 'public.properties'::regclass
  ) THEN
    ALTER TABLE public.properties
      ADD CONSTRAINT properties_status_valid_check
      CHECK (
        status IS NULL
        OR upper(btrim(status)) IN ('DIJUAL', 'TERJUAL')
      )
      NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'properties_text_length_check'
      AND conrelid = 'public.properties'::regclass
  ) THEN
    ALTER TABLE public.properties
      ADD CONSTRAINT properties_text_length_check
      CHECK (
        char_length(btrim(title)) BETWEEN 1 AND 200
        AND char_length(btrim(slug)) BETWEEN 1 AND 200
        AND char_length(btrim(location)) BETWEEN 1 AND 250
        AND (description IS NULL OR char_length(description) <= 5000)
      )
      NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'site_settings_kpr_rate_check'
      AND conrelid = 'public.site_settings'::regclass
  ) THEN
    ALTER TABLE public.site_settings
      ADD CONSTRAINT site_settings_kpr_rate_check
      CHECK (
        kpr_interest_rate IS NULL
        OR (kpr_interest_rate >= 0 AND kpr_interest_rate <= 30)
      )
      NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'site_settings_ai_knowledge_len_check'
      AND conrelid = 'public.site_settings'::regclass
  ) THEN
    ALTER TABLE public.site_settings
      ADD CONSTRAINT site_settings_ai_knowledge_len_check
      CHECK (
        ai_knowledge IS NULL
        OR char_length(ai_knowledge) <= 2000
      )
      NOT VALID;
  END IF;
END;
$$;

-- -----------------------------------------------------------------------------
-- 3. VALIDATE CONSTRAINTS (aman bila ada data lama tidak standar)
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  BEGIN
    ALTER TABLE public.properties VALIDATE CONSTRAINT properties_price_range_check;
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'Skipped VALIDATE properties_price_range_check: legacy rows exist.';
  END;

  BEGIN
    ALTER TABLE public.properties VALIDATE CONSTRAINT properties_status_valid_check;
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'Skipped VALIDATE properties_status_valid_check: legacy rows exist.';
  END;

  BEGIN
    ALTER TABLE public.properties VALIDATE CONSTRAINT properties_text_length_check;
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'Skipped VALIDATE properties_text_length_check: legacy rows exist.';
  END;

  BEGIN
    ALTER TABLE public.site_settings VALIDATE CONSTRAINT site_settings_kpr_rate_check;
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'Skipped VALIDATE site_settings_kpr_rate_check: legacy rows exist.';
  END;

  BEGIN
    ALTER TABLE public.site_settings VALIDATE CONSTRAINT site_settings_ai_knowledge_len_check;
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'Skipped VALIDATE site_settings_ai_knowledge_len_check: legacy rows exist.';
  END;
END;
$$;
