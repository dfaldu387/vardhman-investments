-- ============================================================================
-- Vardhman Investment — PostgreSQL Schema (no Supabase Auth)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ---------------------------------------------------------------- enums ----
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'app_role') THEN
    CREATE TYPE public.app_role AS ENUM ('admin', 'client');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'mf_source') THEN
    CREATE TYPE public.mf_source AS ENUM ('CAMS', 'KFintech');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'report_category') THEN
    CREATE TYPE public.report_category AS ENUM (
      'returns', 'statement', 'capital_gains', 'tax_proof', 'other'
    );
  END IF;
END $$;

-- ----------------------------------------------------------------- users ----
CREATE TABLE IF NOT EXISTS public.users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------- profiles ----
CREATE TABLE IF NOT EXISTS public.profiles (
  id          uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  full_name   text NOT NULL,
  email       text NOT NULL UNIQUE,
  phone       text,
  pan_masked  text,
  role        public.app_role NOT NULL DEFAULT 'client',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_pan_masked_shape
    CHECK (pan_masked IS NULL OR pan_masked ~ '^[A-Z]{5}\*{4}[A-Z]$')
);

CREATE INDEX IF NOT EXISTS profiles_role_idx ON public.profiles (role);
CREATE INDEX IF NOT EXISTS profiles_full_name_idx ON public.profiles (lower(full_name));

-- ---------------------------------------------------- client_permissions ----
CREATE TABLE IF NOT EXISTS public.client_permissions (
  client_id             uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  view_mutual_funds     boolean NOT NULL DEFAULT true,
  view_bonds            boolean NOT NULL DEFAULT true,
  can_download_reports  boolean NOT NULL DEFAULT true,
  updated_at            timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------- mf_holdings ----
CREATE TABLE IF NOT EXISTS public.mf_holdings (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id        uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  source           public.mf_source NOT NULL,
  scheme_name      text NOT NULL,
  folio_no         text NOT NULL,
  units            numeric(18,4) NOT NULL CHECK (units >= 0),
  invested_amount  numeric(16,2) NOT NULL CHECK (invested_amount >= 0),
  current_value    numeric(16,2) NOT NULL CHECK (current_value >= 0),
  xirr             numeric(6,2),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT mf_holdings_folio_scheme_uniq UNIQUE (client_id, source, folio_no, scheme_name)
);

CREATE INDEX IF NOT EXISTS mf_holdings_client_idx ON public.mf_holdings (client_id);
CREATE INDEX IF NOT EXISTS mf_holdings_client_source_idx ON public.mf_holdings (client_id, source);

-- --------------------------------------------------------- bond_holdings ----
CREATE TABLE IF NOT EXISTS public.bond_holdings (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id        uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  issuer           text NOT NULL,
  coupon_rate      numeric(5,2) NOT NULL CHECK (coupon_rate >= 0 AND coupon_rate <= 100),
  maturity_date    date NOT NULL,
  invested_amount  numeric(16,2) NOT NULL CHECK (invested_amount >= 0),
  current_value    numeric(16,2) NOT NULL CHECK (current_value >= 0),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS bond_holdings_client_idx ON public.bond_holdings (client_id);
CREATE INDEX IF NOT EXISTS bond_holdings_maturity_idx ON public.bond_holdings (maturity_date);

-- -------------------------------------------------------- client_reports ----
CREATE TABLE IF NOT EXISTS public.client_reports (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id      uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  financial_year text NOT NULL CHECK (financial_year ~ '^FY \d{4}-\d{2}$'),
  title          text NOT NULL,
  file_url       text NOT NULL,
  category       public.report_category NOT NULL DEFAULT 'statement',
  file_size      bigint,
  mime_type      text,
  uploaded_by    uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  note           text,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS client_reports_client_fy_idx ON public.client_reports (client_id, financial_year);
CREATE INDEX IF NOT EXISTS client_reports_category_idx ON public.client_reports (client_id, category, financial_year);
CREATE UNIQUE INDEX IF NOT EXISTS client_reports_unique_doc ON public.client_reports (client_id, financial_year, category, title);

-- ------------------------------------------------------------ app_settings ----
CREATE TABLE IF NOT EXISTS public.app_settings (
  singleton                    boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  default_view_mutual_funds    boolean NOT NULL DEFAULT true,
  default_view_bonds           boolean NOT NULL DEFAULT true,
  default_can_download_reports boolean NOT NULL DEFAULT true,
  ios_app_url                  text,
  android_app_url              text,
  support_email                text NOT NULL DEFAULT 'support@vardhmaninvestment.in',
  updated_at                   timestamptz NOT NULL DEFAULT now(),
  updated_by                   uuid REFERENCES public.profiles(id) ON DELETE SET NULL
);

INSERT INTO public.app_settings (singleton) VALUES (true) ON CONFLICT DO NOTHING;

-- ----------------------------------------------------- updated_at trigger ----
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_set_updated_at ON public.profiles;
CREATE TRIGGER profiles_set_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS client_permissions_set_updated_at ON public.client_permissions;
CREATE TRIGGER client_permissions_set_updated_at BEFORE UPDATE ON public.client_permissions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS mf_holdings_set_updated_at ON public.mf_holdings;
CREATE TRIGGER mf_holdings_set_updated_at BEFORE UPDATE ON public.mf_holdings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS bond_holdings_set_updated_at ON public.bond_holdings;
CREATE TRIGGER bond_holdings_set_updated_at BEFORE UPDATE ON public.bond_holdings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS app_settings_set_updated_at ON public.app_settings;
CREATE TRIGGER app_settings_set_updated_at BEFORE UPDATE ON public.app_settings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------ aggregate functions ----
CREATE OR REPLACE FUNCTION public.admin_portfolio_totals()
RETURNS TABLE (
  total_aum        numeric,
  total_invested   numeric,
  active_clients   bigint,
  mf_aum_cams      numeric,
  mf_aum_kfintech  numeric,
  mf_aum_total     numeric,
  bonds_value      numeric,
  bonds_invested   numeric,
  mf_invested      numeric
) LANGUAGE plpgsql STABLE AS $$
BEGIN
  RETURN QUERY
  WITH mf AS (
    SELECT
      COALESCE(SUM(current_value) FILTER (WHERE source = 'CAMS'), 0)     AS cams,
      COALESCE(SUM(current_value) FILTER (WHERE source = 'KFintech'), 0) AS kfin,
      COALESCE(SUM(current_value), 0)                                    AS total,
      COALESCE(SUM(invested_amount), 0)                                  AS invested
    FROM public.mf_holdings
  ),
  bonds AS (
    SELECT
      COALESCE(SUM(current_value), 0)   AS total,
      COALESCE(SUM(invested_amount), 0) AS invested
    FROM public.bond_holdings
  ),
  clients AS (
    SELECT COUNT(*) AS n FROM public.profiles WHERE role = 'client'
  )
  SELECT
    mf.total + bonds.total,
    mf.invested + bonds.invested,
    clients.n,
    mf.cams,
    mf.kfin,
    mf.total,
    bonds.total,
    bonds.invested,
    mf.invested
  FROM mf, bonds, clients;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_client_overview()
RETURNS TABLE (
  client_id            uuid,
  full_name            text,
  email                text,
  phone                text,
  pan_masked           text,
  mf_value             numeric,
  mf_invested          numeric,
  bond_value           numeric,
  bond_invested        numeric,
  total_value          numeric,
  total_invested       numeric,
  blended_xirr         numeric,
  holdings_count       bigint,
  view_mutual_funds    boolean,
  view_bonds           boolean,
  can_download_reports boolean,
  created_at           timestamptz
) LANGUAGE plpgsql STABLE AS $$
#variable_conflict use_column
BEGIN
  RETURN QUERY
  SELECT
    p.id,
    p.full_name,
    p.email,
    p.phone,
    p.pan_masked,
    COALESCE(mf.value, 0),
    COALESCE(mf.invested, 0),
    COALESCE(b.value, 0),
    COALESCE(b.invested, 0),
    COALESCE(mf.value, 0) + COALESCE(b.value, 0),
    COALESCE(mf.invested, 0) + COALESCE(b.invested, 0),
    CASE
      WHEN COALESCE(mf.xirr_weight, 0) > 0
        THEN ROUND(mf.xirr_weighted / mf.xirr_weight, 2)
      ELSE NULL
    END,
    COALESCE(mf.n, 0) + COALESCE(b.n, 0),
    COALESCE(cp.view_mutual_funds, true),
    COALESCE(cp.view_bonds, true),
    COALESCE(cp.can_download_reports, true),
    p.created_at
  FROM public.profiles p
  LEFT JOIN public.client_permissions cp ON cp.client_id = p.id
  LEFT JOIN (
    SELECT
      client_id,
      SUM(current_value)                                       AS value,
      SUM(invested_amount)                                     AS invested,
      COUNT(*)                                                 AS n,
      SUM(COALESCE(xirr, 0) * current_value)                  AS xirr_weighted,
      SUM(current_value) FILTER (WHERE xirr IS NOT NULL)       AS xirr_weight
    FROM public.mf_holdings
    GROUP BY client_id
  ) mf ON mf.client_id = p.id
  LEFT JOIN (
    SELECT
      client_id,
      SUM(current_value)   AS value,
      SUM(invested_amount) AS invested,
      COUNT(*)             AS n
    FROM public.bond_holdings
    GROUP BY client_id
  ) b ON b.client_id = p.id
  WHERE p.role = 'client'
  ORDER BY (COALESCE(mf.value, 0) + COALESCE(b.value, 0)) DESC, p.full_name ASC;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_report_summary()
RETURNS TABLE (
  client_id       uuid,
  full_name       text,
  email           text,
  total_documents bigint,
  returns_filed   bigint,
  latest_year     text,
  can_download    boolean
) LANGUAGE plpgsql STABLE AS $$
#variable_conflict use_column
BEGIN
  RETURN QUERY
  SELECT
    p.id,
    p.full_name,
    p.email,
    COALESCE(r.total, 0),
    COALESCE(r.returns, 0),
    r.latest,
    COALESCE(cp.can_download_reports, false)
  FROM public.profiles p
  LEFT JOIN public.client_permissions cp ON cp.client_id = p.id
  LEFT JOIN (
    SELECT
      client_id,
      COUNT(*)                                       AS total,
      COUNT(*) FILTER (WHERE category = 'returns')   AS returns,
      MAX(financial_year)                            AS latest
    FROM public.client_reports
    GROUP BY client_id
  ) r ON r.client_id = p.id
  WHERE p.role = 'client'
  ORDER BY p.full_name ASC;
END;
$$;

-- Grant permissions to app user
GRANT ALL ON ALL TABLES IN SCHEMA public TO vardhman;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO vardhman;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO vardhman;
