-- ============================================================================
-- Vardhman Investment — 0001_schema.sql
-- Core tables, enums, indexes and housekeeping triggers.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------- enums ----
do $$
begin
  if not exists (select 1 from pg_type where typname = 'app_role') then
    create type public.app_role as enum ('admin', 'client');
  end if;
  if not exists (select 1 from pg_type where typname = 'mf_source') then
    create type public.mf_source as enum ('CAMS', 'KFintech');
  end if;
end
$$;

-- ------------------------------------------------------------- profiles ----
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text        not null,
  email       text        not null unique,
  phone       text,
  -- Only ever store a masked PAN (e.g. ABCDE****F). Never the full number.
  pan_masked  text,
  role        public.app_role not null default 'client',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint profiles_pan_masked_shape
    check (pan_masked is null or pan_masked ~ '^[A-Z]{5}\*{4}[A-Z]$')
);

comment on table public.profiles is
  'One row per authenticated user. role drives every authorization decision.';

create index if not exists profiles_role_idx on public.profiles (role);
create index if not exists profiles_full_name_idx on public.profiles (lower(full_name));

-- ---------------------------------------------------- client_permissions ----
create table if not exists public.client_permissions (
  client_id           uuid primary key
                        references public.profiles (id) on delete cascade,
  view_mutual_funds   boolean     not null default true,
  view_bonds          boolean     not null default true,
  can_download_reports boolean    not null default true,
  updated_at          timestamptz not null default now()
);

comment on table public.client_permissions is
  'Per-client feature visibility. Enforced in RLS, middleware and the UI.';

-- ----------------------------------------------------------- mf_holdings ----
create table if not exists public.mf_holdings (
  id               uuid primary key default gen_random_uuid(),
  client_id        uuid not null references public.profiles (id) on delete cascade,
  source           public.mf_source not null,
  scheme_name      text        not null,
  folio_no         text        not null,
  units            numeric(18, 4) not null check (units >= 0),
  invested_amount  numeric(16, 2) not null check (invested_amount >= 0),
  current_value    numeric(16, 2) not null check (current_value >= 0),
  xirr             numeric(6, 2),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint mf_holdings_folio_scheme_uniq unique (client_id, source, folio_no, scheme_name)
);

comment on column public.mf_holdings.source is
  'Registrar the folio is serviced by: CAMS or KFintech (formerly Karvy).';
comment on column public.mf_holdings.xirr is 'Annualised XIRR in percent.';

create index if not exists mf_holdings_client_idx on public.mf_holdings (client_id);
create index if not exists mf_holdings_client_source_idx on public.mf_holdings (client_id, source);

-- --------------------------------------------------------- bond_holdings ----
create table if not exists public.bond_holdings (
  id               uuid primary key default gen_random_uuid(),
  client_id        uuid not null references public.profiles (id) on delete cascade,
  issuer           text        not null,
  coupon_rate      numeric(5, 2) not null check (coupon_rate >= 0 and coupon_rate <= 100),
  maturity_date    date        not null,
  invested_amount  numeric(16, 2) not null check (invested_amount >= 0),
  current_value    numeric(16, 2) not null check (current_value >= 0),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

comment on column public.bond_holdings.coupon_rate is 'Annual coupon in percent.';

create index if not exists bond_holdings_client_idx on public.bond_holdings (client_id);
create index if not exists bond_holdings_maturity_idx on public.bond_holdings (maturity_date);

-- -------------------------------------------------------- client_reports ----
create table if not exists public.client_reports (
  id             uuid primary key default gen_random_uuid(),
  client_id      uuid not null references public.profiles (id) on delete cascade,
  financial_year text        not null check (financial_year ~ '^FY \d{4}-\d{2}$'),
  title          text        not null,
  -- Storage object path inside the private `client-reports` bucket.
  -- Never a public URL: downloads are issued as short-lived signed URLs
  -- only after can_download_reports has been verified server-side.
  file_url       text        not null,
  created_at     timestamptz not null default now()
);

create index if not exists client_reports_client_fy_idx
  on public.client_reports (client_id, financial_year);

-- ----------------------------------------------------- updated_at trigger ----
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists client_permissions_set_updated_at on public.client_permissions;
create trigger client_permissions_set_updated_at
  before update on public.client_permissions
  for each row execute function public.set_updated_at();

drop trigger if exists mf_holdings_set_updated_at on public.mf_holdings;
create trigger mf_holdings_set_updated_at
  before update on public.mf_holdings
  for each row execute function public.set_updated_at();

drop trigger if exists bond_holdings_set_updated_at on public.bond_holdings;
create trigger bond_holdings_set_updated_at
  before update on public.bond_holdings
  for each row execute function public.set_updated_at();

-- ------------------------------------------- provision profile on signup ----
-- Keeps profiles/client_permissions in step with auth.users so a user created
-- through the dashboard or an invite link is immediately usable.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, full_name, email, phone, pan_masked, role)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1)),
    new.email,
    nullif(new.raw_user_meta_data ->> 'phone', ''),
    nullif(new.raw_user_meta_data ->> 'pan_masked', ''),
    coalesce((new.raw_user_meta_data ->> 'role')::public.app_role, 'client')
  )
  on conflict (id) do nothing;

  insert into public.client_permissions (client_id)
  select new.id
  where coalesce((new.raw_user_meta_data ->> 'role')::public.app_role, 'client') = 'client'
  on conflict (client_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------ reports storage ----
insert into storage.buckets (id, name, public)
values ('client-reports', 'client-reports', false)
on conflict (id) do nothing;
