-- ============================================================================
-- Vardhman Investment — 0004_reports_and_settings.sql
--
-- Adds the document-library metadata the owner needs when uploading return
-- files for a client, and a firm-level settings row that decides what a newly
-- provisioned client can see.
-- ============================================================================

-- ------------------------------------------------------- report categories --
do $$
begin
  if not exists (select 1 from pg_type where typname = 'report_category') then
    create type public.report_category as enum (
      'returns',        -- ITR / income tax return filings
      'statement',      -- portfolio or account statements
      'capital_gains',  -- realised gain / loss statements
      'tax_proof',      -- 80C / ELSS proofs
      'other'
    );
  end if;
end
$$;

alter table public.client_reports
  add column if not exists category    public.report_category not null default 'statement',
  add column if not exists file_size   bigint,
  add column if not exists mime_type   text,
  add column if not exists uploaded_by uuid references public.profiles (id) on delete set null,
  add column if not exists note        text;

comment on column public.client_reports.category is
  'Document type. ''returns'' is the ITR filing pack the owner uploads per client.';
comment on column public.client_reports.uploaded_by is
  'Owner who published the document. Null once that profile is removed.';

create index if not exists client_reports_category_idx
  on public.client_reports (client_id, category, financial_year);

-- One object per client/FY/title: re-uploading replaces rather than duplicates.
create unique index if not exists client_reports_unique_doc
  on public.client_reports (client_id, financial_year, category, title);

-- ------------------------------------------------------------ app settings --
-- Single-row table. The `singleton` primary key makes a second row impossible.
create table if not exists public.app_settings (
  singleton                    boolean primary key default true
                                 check (singleton),
  default_view_mutual_funds    boolean not null default true,
  default_view_bonds           boolean not null default true,
  default_can_download_reports boolean not null default true,
  ios_app_url                  text,
  android_app_url              text,
  support_email                text not null default 'support@vardhmaninvestment.in',
  updated_at                   timestamptz not null default now(),
  updated_by                   uuid references public.profiles (id) on delete set null
);

comment on table public.app_settings is
  'Firm-wide defaults. Read by handle_new_user when provisioning a client.';

insert into public.app_settings (singleton) values (true)
on conflict (singleton) do nothing;

drop trigger if exists app_settings_set_updated_at on public.app_settings;
create trigger app_settings_set_updated_at
  before update on public.app_settings
  for each row execute function public.set_updated_at();

alter table public.app_settings enable row level security;
alter table public.app_settings force row level security;

-- Everyone signed in may read the settings (the portal needs the store links
-- and support address); only an owner may change them.
drop policy if exists app_settings_select on public.app_settings;
create policy app_settings_select
  on public.app_settings for select
  to authenticated
  using (true);

drop policy if exists app_settings_write_admin on public.app_settings;
create policy app_settings_write_admin
  on public.app_settings for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- -------------------------------- provisioning now honours those defaults ---
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  new_role     public.app_role;
  defaults     public.app_settings%rowtype;
begin
  new_role := coalesce((new.raw_user_meta_data ->> 'role')::public.app_role, 'client');

  insert into public.profiles (id, full_name, email, phone, pan_masked, role)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1)),
    new.email,
    nullif(new.raw_user_meta_data ->> 'phone', ''),
    nullif(new.raw_user_meta_data ->> 'pan_masked', ''),
    new_role
  )
  on conflict (id) do nothing;

  if new_role = 'client' then
    select * into defaults from public.app_settings where singleton limit 1;

    insert into public.client_permissions (
      client_id, view_mutual_funds, view_bonds, can_download_reports
    )
    values (
      new.id,
      coalesce(defaults.default_view_mutual_funds, true),
      coalesce(defaults.default_view_bonds, true),
      coalesce(defaults.default_can_download_reports, true)
    )
    on conflict (client_id) do nothing;
  end if;

  return new;
end;
$$;

-- ------------------------------------------------ owner-facing document RPC --
-- Per-client document counts for the admin reports view, in one round-trip.
create or replace function public.admin_report_summary()
returns table (
  client_id       uuid,
  full_name       text,
  email           text,
  total_documents bigint,
  returns_filed   bigint,
  latest_year     text,
  can_download    boolean
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  if not public.is_admin() then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  return query
  select
    p.id,
    p.full_name,
    p.email,
    coalesce(r.total, 0),
    coalesce(r.returns, 0),
    r.latest,
    coalesce(cp.can_download_reports, false)
  from public.profiles p
  left join public.client_permissions cp on cp.client_id = p.id
  left join (
    select
      client_id,
      count(*)                                        as total,
      count(*) filter (where category = 'returns')    as returns,
      max(financial_year)                             as latest
    from public.client_reports
    group by client_id
  ) r on r.client_id = p.id
  where p.role = 'client'
  order by p.full_name asc;
end;
$$;

revoke all on function public.admin_report_summary() from public;
grant execute on function public.admin_report_summary() to authenticated;
