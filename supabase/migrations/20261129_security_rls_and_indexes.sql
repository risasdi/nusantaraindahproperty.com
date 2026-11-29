-- =============================================================================
-- Nusantara Indah Property - Tahap 1: Security RLS, Indexes & Analytics RPC
-- File: supabase/migrations/20261129_security_rls_and_indexes.sql
--
-- Mengacu pada Supabase Postgres Best Practices:
--   - security-rls-basics       : Database-enforced RBAC & tenant isolation
--   - security-rls-performance  : (SELECT auth.uid()) & SECURITY DEFINER helpers
--   - security-privileges       : Least privilege GRANT/REVOKE & CHECK constraints
--   - query-missing-indexes     : B-tree indexes pada kolom WHERE/ORDER BY/FK
--   - query-partial-indexes     : Partial indexes untuk featured, ViewContent & active
--
-- Idempotent: aman dijalankan ulang di Supabase SQL Editor maupun `supabase db push`.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. SCHEMA PRIVAT & SECURITY DEFINER HELPER FUNCTIONS (tidak terekspos PostgREST)
-- -----------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS private;

REVOKE ALL ON SCHEMA private FROM PUBLIC;
REVOKE ALL ON SCHEMA private FROM anon;
GRANT USAGE ON SCHEMA private TO authenticated;

CREATE OR REPLACE FUNCTION private.has_admin_role(allowed_roles text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.is_active IS TRUE
      AND p.role = ANY(allowed_roles)
  );
$$;

CREATE OR REPLACE FUNCTION private.is_active_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.is_active IS TRUE
      AND p.role IN ('super_admin', 'head_sales', 'property_admin', 'marketing', 'sales')
  );
$$;

REVOKE ALL ON FUNCTION private.has_admin_role(text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.has_admin_role(text[]) TO authenticated;

REVOKE ALL ON FUNCTION private.is_active_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_active_admin() TO authenticated;

-- -----------------------------------------------------------------------------
-- 2. SCHEMA HARDENING: KOLOM OWNERSHIP LEADS & CHECK CONSTRAINTS
-- -----------------------------------------------------------------------------
-- Pastikan kolom assigned_to tersedia untuk scoping RLS role `sales`
ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS assigned_to uuid REFERENCES auth.users(id) ON DELETE SET NULL;

-- Validasi integritas & batas ukuran payload publik (NOT VALID agar aman terhadap data lama)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'leads_status_check'
      AND conrelid = 'public.leads'::regclass
  ) THEN
    ALTER TABLE public.leads
      ADD CONSTRAINT leads_status_check
      CHECK (status IN ('Baru', 'Dihubungi', 'Survei', 'Closing', 'Batal'))
      NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'leads_input_length_check'
      AND conrelid = 'public.leads'::regclass
  ) THEN
    ALTER TABLE public.leads
      ADD CONSTRAINT leads_input_length_check
      CHECK (
        char_length(name) BETWEEN 1 AND 150
        AND char_length(whatsapp) BETWEEN 6 AND 30
        AND (message IS NULL OR char_length(message) <= 2000)
        AND (property_title IS NULL OR char_length(property_title) <= 250)
        AND (source IS NULL OR char_length(source) <= 100)
      )
      NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'analytics_events_valid_check'
      AND conrelid = 'public.analytics_events'::regclass
  ) THEN
    ALTER TABLE public.analytics_events
      ADD CONSTRAINT analytics_events_valid_check
      CHECK (
        event_name IN ('PageView', 'ViewContent', 'Contact', 'Lead')
        AND (page_path IS NULL OR char_length(page_path) <= 500)
        AND (property_title IS NULL OR char_length(property_title) <= 300)
        AND (utm_source IS NULL OR char_length(utm_source) <= 120)
        AND (utm_medium IS NULL OR char_length(utm_medium) <= 120)
        AND (utm_campaign IS NULL OR char_length(utm_campaign) <= 150)
      )
      NOT VALID;
  END IF;
END;
$$;

-- -----------------------------------------------------------------------------
-- 3. LEAST-PRIVILEGE GRANTS PADA SCHEMA & TABEL PUBLIC
-- -----------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- properties: publik hanya baca, authenticated diatur oleh RLS
REVOKE ALL ON TABLE public.properties FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.properties TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.properties TO authenticated;

-- site_settings: publik hanya baca, authenticated diatur oleh RLS (hanya super_admin write)
REVOKE ALL ON TABLE public.site_settings FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.site_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.site_settings TO authenticated;

-- profiles: anon dilarang total, authenticated diatur oleh RLS
REVOKE ALL ON TABLE public.profiles FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.profiles TO authenticated;

-- leads: anon hanya INSERT, authenticated diatur oleh RLS
REVOKE ALL ON TABLE public.leads FROM PUBLIC, anon;
GRANT INSERT ON TABLE public.leads TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.leads TO authenticated;

-- analytics_events: anon hanya INSERT, authenticated diatur oleh RLS
REVOKE ALL ON TABLE public.analytics_events FROM PUBLIC, anon;
GRANT INSERT ON TABLE public.analytics_events TO anon, authenticated;
GRANT SELECT, DELETE ON TABLE public.analytics_events TO authenticated;

-- -----------------------------------------------------------------------------
-- 4. AKTIFKAN RLS & BERSIHKAN POLICY LAMA YANG BERPOTENSI PERMISIF
-- -----------------------------------------------------------------------------
ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  pol record;
BEGIN
  FOR pol IN
    SELECT tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN (
        'properties',
        'site_settings',
        'profiles',
        'leads',
        'analytics_events'
      )
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS %I ON public.%I',
      pol.policyname,
      pol.tablename
    );
  END LOOP;
END;
$$;

-- -----------------------------------------------------------------------------
-- 5. RLS POLICIES KETAT PER TABEL
-- -----------------------------------------------------------------------------

-- 5A. public.properties (Public read; super_admin & property_admin write)
CREATE POLICY "properties_select_public"
  ON public.properties
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "properties_insert_admin"
  ON public.properties
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.has_admin_role(ARRAY['super_admin', 'property_admin']))
  );

CREATE POLICY "properties_update_admin"
  ON public.properties
  FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.has_admin_role(ARRAY['super_admin', 'property_admin']))
  )
  WITH CHECK (
    (SELECT private.has_admin_role(ARRAY['super_admin', 'property_admin']))
  );

CREATE POLICY "properties_delete_admin"
  ON public.properties
  FOR DELETE
  TO authenticated
  USING (
    (SELECT private.has_admin_role(ARRAY['super_admin', 'property_admin']))
  );

-- 5B. storage.objects bucket "property-images" (Public read; super_admin & property_admin write)
DROP POLICY IF EXISTS "Public can view property images" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload property images" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update property images" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete property images" ON storage.objects;
DROP POLICY IF EXISTS "property_images_select_public" ON storage.objects;
DROP POLICY IF EXISTS "property_images_insert_admin" ON storage.objects;
DROP POLICY IF EXISTS "property_images_update_admin" ON storage.objects;
DROP POLICY IF EXISTS "property_images_delete_admin" ON storage.objects;

CREATE POLICY "property_images_select_public"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'property-images');

CREATE POLICY "property_images_insert_admin"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'property-images'
    AND (SELECT private.has_admin_role(ARRAY['super_admin', 'property_admin']))
  );

CREATE POLICY "property_images_update_admin"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'property-images'
    AND (SELECT private.has_admin_role(ARRAY['super_admin', 'property_admin']))
  )
  WITH CHECK (
    bucket_id = 'property-images'
    AND (SELECT private.has_admin_role(ARRAY['super_admin', 'property_admin']))
  );

CREATE POLICY "property_images_delete_admin"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'property-images'
    AND (SELECT private.has_admin_role(ARRAY['super_admin', 'property_admin']))
  );

-- 5C. public.site_settings (Public read; super_admin ONLY write)
CREATE POLICY "site_settings_select_public"
  ON public.site_settings
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "site_settings_insert_super_admin"
  ON public.site_settings
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.has_admin_role(ARRAY['super_admin']))
  );

CREATE POLICY "site_settings_update_super_admin"
  ON public.site_settings
  FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.has_admin_role(ARRAY['super_admin']))
  )
  WITH CHECK (
    (SELECT private.has_admin_role(ARRAY['super_admin']))
  );

CREATE POLICY "site_settings_delete_super_admin"
  ON public.site_settings
  FOR DELETE
  TO authenticated
  USING (
    (SELECT private.has_admin_role(ARRAY['super_admin']))
  );

-- 5D. public.profiles (User baca profil sendiri; super_admin akses penuh)
CREATE POLICY "profiles_select_own_or_super_admin"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    id = (SELECT auth.uid())
    OR (SELECT private.has_admin_role(ARRAY['super_admin']))
  );

CREATE POLICY "profiles_insert_super_admin"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.has_admin_role(ARRAY['super_admin']))
  );

CREATE POLICY "profiles_update_super_admin"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.has_admin_role(ARRAY['super_admin']))
  )
  WITH CHECK (
    (SELECT private.has_admin_role(ARRAY['super_admin']))
  );

CREATE POLICY "profiles_delete_super_admin"
  ON public.profiles
  FOR DELETE
  TO authenticated
  USING (
    (SELECT private.has_admin_role(ARRAY['super_admin']))
  );

-- 5E. public.leads
--   * anon INSERT wajib status = 'Baru' & assigned_to IS NULL
--   * SELECT: super_admin, head_sales, property_admin, marketing (semua); sales (miliknya)
--   * UPDATE: super_admin & head_sales (semua); sales (miliknya)
--   * DELETE: super_admin ONLY
CREATE POLICY "leads_insert_anon"
  ON public.leads
  FOR INSERT
  TO anon
  WITH CHECK (
    status = 'Baru'
    AND assigned_to IS NULL
  );

CREATE POLICY "leads_insert_authenticated"
  ON public.leads
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (status = 'Baru' AND assigned_to IS NULL)
    OR (SELECT private.has_admin_role(ARRAY['super_admin', 'head_sales']))
  );

CREATE POLICY "leads_select_admin"
  ON public.leads
  FOR SELECT
  TO authenticated
  USING (
    (SELECT private.has_admin_role(ARRAY['super_admin', 'head_sales', 'property_admin', 'marketing']))
    OR (
      (SELECT private.has_admin_role(ARRAY['sales']))
      AND assigned_to = (SELECT auth.uid())
    )
  );

CREATE POLICY "leads_update_admin"
  ON public.leads
  FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.has_admin_role(ARRAY['super_admin', 'head_sales']))
    OR (
      (SELECT private.has_admin_role(ARRAY['sales']))
      AND assigned_to = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    (SELECT private.has_admin_role(ARRAY['super_admin', 'head_sales']))
    OR (
      (SELECT private.has_admin_role(ARRAY['sales']))
      AND assigned_to = (SELECT auth.uid())
    )
  );

CREATE POLICY "leads_delete_super_admin"
  ON public.leads
  FOR DELETE
  TO authenticated
  USING (
    (SELECT private.has_admin_role(ARRAY['super_admin']))
  );

-- 5F. public.analytics_events (Public INSERT terbatas event valid; SELECT hanya admin aktif)
CREATE POLICY "analytics_events_insert_public"
  ON public.analytics_events
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    event_name IN ('PageView', 'ViewContent', 'Contact', 'Lead')
  );

CREATE POLICY "analytics_events_select_admin"
  ON public.analytics_events
  FOR SELECT
  TO authenticated
  USING (
    (SELECT private.is_active_admin())
  );

CREATE POLICY "analytics_events_delete_super_admin"
  ON public.analytics_events
  FOR DELETE
  TO authenticated
  USING (
    (SELECT private.has_admin_role(ARRAY['super_admin']))
  );

-- -----------------------------------------------------------------------------
-- 6. INDEKS POSTGRES (WHERE, ORDER BY, FK & PARTIAL INDEXES)
-- Catatan: Menggunakan CREATE INDEX IF NOT EXISTS agar kompatibel dalam 1 transaksi
-- di Supabase SQL Editor.
-- -----------------------------------------------------------------------------

-- public.properties
CREATE UNIQUE INDEX IF NOT EXISTS properties_slug_uidx
  ON public.properties (slug);

CREATE INDEX IF NOT EXISTS properties_featured_created_idx
  ON public.properties (created_at ASC)
  WHERE is_featured IS TRUE;

CREATE INDEX IF NOT EXISTS properties_type_price_idx
  ON public.properties (type, price);

CREATE INDEX IF NOT EXISTS properties_created_at_desc_idx
  ON public.properties (created_at DESC);

-- public.leads
CREATE INDEX IF NOT EXISTS leads_created_at_desc_idx
  ON public.leads (created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS leads_status_created_idx
  ON public.leads (status, created_at DESC);

CREATE INDEX IF NOT EXISTS leads_property_id_idx
  ON public.leads (property_id)
  WHERE property_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS leads_assigned_to_idx
  ON public.leads (assigned_to)
  WHERE assigned_to IS NOT NULL;

-- public.analytics_events
CREATE INDEX IF NOT EXISTS analytics_events_created_at_event_idx
  ON public.analytics_events (created_at DESC, event_name);

CREATE INDEX IF NOT EXISTS analytics_events_viewcontent_idx
  ON public.analytics_events (created_at DESC, property_title)
  WHERE event_name = 'ViewContent' AND property_title IS NOT NULL;

-- public.profiles
CREATE INDEX IF NOT EXISTS profiles_role_active_idx
  ON public.profiles (role)
  WHERE is_active IS TRUE;

-- -----------------------------------------------------------------------------
-- 7. POSTGRES RPC UNTUK AGREGASI ANALITIK (WIB, BEBAS LIMIT 1.000 BARIS)
-- -----------------------------------------------------------------------------

-- 7A. Ringkasan Harian (7 / 30 hari terakhir zona WIB)
CREATE OR REPLACE FUNCTION public.get_analytics_daily_summary(p_days integer DEFAULT 7)
RETURNS TABLE (
  date_key text,
  page_view bigint,
  view_content bigint,
  contact bigint,
  lead bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_days integer := LEAST(GREATEST(COALESCE(p_days, 7), 1), 90);
  v_end_date date := (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Jakarta')::date;
  v_start_date date := v_end_date - (v_days - 1);
  v_start_ts timestamptz := (v_start_date::timestamp AT TIME ZONE 'Asia/Jakarta');
BEGIN
  IF NOT private.is_active_admin() THEN
    RAISE EXCEPTION 'Forbidden: active admin access required'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  WITH days AS (
    SELECT generate_series(v_start_date, v_end_date, interval '1 day')::date AS day_wib
  ),
  agg AS (
    SELECT
      (e.created_at AT TIME ZONE 'Asia/Jakarta')::date AS day_wib,
      COUNT(*) FILTER (WHERE e.event_name = 'PageView') AS pv_cnt,
      COUNT(*) FILTER (WHERE e.event_name = 'ViewContent') AS vc_cnt,
      COUNT(*) FILTER (WHERE e.event_name = 'Contact') AS ct_cnt,
      COUNT(*) FILTER (WHERE e.event_name = 'Lead') AS ld_cnt
    FROM public.analytics_events e
    WHERE e.created_at >= v_start_ts
    GROUP BY 1
  )
  SELECT
    to_char(d.day_wib, 'YYYY-MM-DD') AS date_key,
    COALESCE(a.pv_cnt, 0)::bigint AS page_view,
    COALESCE(a.vc_cnt, 0)::bigint AS view_content,
    COALESCE(a.ct_cnt, 0)::bigint AS contact,
    COALESCE(a.ld_cnt, 0)::bigint AS lead
  FROM days d
  LEFT JOIN agg a ON a.day_wib = d.day_wib
  ORDER BY d.day_wib ASC;
END;
$$;

-- 7B. Top N Properti Terpopuler berdasarkan ViewContent (WIB)
CREATE OR REPLACE FUNCTION public.get_top_viewed_properties(
  p_days integer DEFAULT 7,
  p_limit integer DEFAULT 5
)
RETURNS TABLE (
  title text,
  views bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_days integer := LEAST(GREATEST(COALESCE(p_days, 7), 1), 90);
  v_limit integer := LEAST(GREATEST(COALESCE(p_limit, 5), 1), 20);
  v_start_date date := (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Jakarta')::date - (v_days - 1);
  v_start_ts timestamptz := (v_start_date::timestamp AT TIME ZONE 'Asia/Jakarta');
BEGIN
  IF NOT private.is_active_admin() THEN
    RAISE EXCEPTION 'Forbidden: active admin access required'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    btrim(e.property_title) AS title,
    COUNT(*)::bigint AS views
  FROM public.analytics_events e
  WHERE e.event_name = 'ViewContent'
    AND e.property_title IS NOT NULL
    AND btrim(e.property_title) <> ''
    AND e.created_at >= v_start_ts
  GROUP BY btrim(e.property_title)
  ORDER BY views DESC, title ASC
  LIMIT v_limit;
END;
$$;

REVOKE ALL ON FUNCTION public.get_analytics_daily_summary(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_analytics_daily_summary(integer) TO authenticated;

REVOKE ALL ON FUNCTION public.get_top_viewed_properties(integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_top_viewed_properties(integer, integer) TO authenticated;
