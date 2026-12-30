-- ============================================================================
-- Vardhman Investment — 0003_functions.sql
-- Aggregate RPCs. These keep AUM roll-ups in Postgres instead of pulling every
-- holding row into the app, so the admin dashboard stays O(1) round-trips as
-- the book grows.
-- ============================================================================

-- ------------------------------------------------- firm-wide AUM roll-up ----
create or replace function public.admin_portfolio_totals()
returns table (
  total_aum        numeric,
  total_invested   numeric,
  active_clients   bigint,
  mf_aum_cams      numeric,
  mf_aum_kfintech  numeric,
  mf_aum_total     numeric,
  bonds_value      numeric,
  bonds_invested   numeric,
  mf_invested      numeric
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  return query
  with mf as (
    select
      coalesce(sum(current_value) filter (where source = 'CAMS'), 0)     as cams,
      coalesce(sum(current_value) filter (where source = 'KFintech'), 0) as kfin,
      coalesce(sum(current_value), 0)                                    as total,
      coalesce(sum(invested_amount), 0)                                  as invested
    from public.mf_holdings
  ),
  bonds as (
    select
      coalesce(sum(current_value), 0)   as total,
      coalesce(sum(invested_amount), 0) as invested
    from public.bond_holdings
  ),
  clients as (
    select count(*) as n
    from public.profiles
    where role = 'client'
  )
  select
    mf.total + bonds.total,
    mf.invested + bonds.invested,
    clients.n,
    mf.cams,
    mf.kfin,
    mf.total,
    bonds.total,
    bonds.invested,
    mf.invested
  from mf, bonds, clients;
end;
$$;

revoke all on function public.admin_portfolio_totals() from public;
grant execute on function public.admin_portfolio_totals() to authenticated;

-- ------------------------------------------ per-client overview for admin ----
create or replace function public.admin_client_overview()
returns table (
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
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
-- The OUT parameters share names with columns in the aggregates below
-- (client_id in particular); resolve such references to the column.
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
    p.phone,
    p.pan_masked,
    coalesce(mf.value, 0),
    coalesce(mf.invested, 0),
    coalesce(b.value, 0),
    coalesce(b.invested, 0),
    coalesce(mf.value, 0) + coalesce(b.value, 0),
    coalesce(mf.invested, 0) + coalesce(b.invested, 0),
    -- Value-weighted XIRR across the client's mutual fund folios.
    case
      when coalesce(mf.xirr_weight, 0) > 0
        then round(mf.xirr_weighted / mf.xirr_weight, 2)
      else null
    end,
    coalesce(mf.n, 0) + coalesce(b.n, 0),
    coalesce(cp.view_mutual_funds, true),
    coalesce(cp.view_bonds, true),
    coalesce(cp.can_download_reports, true),
    p.created_at
  from public.profiles p
  left join public.client_permissions cp on cp.client_id = p.id
  left join (
    select
      client_id,
      sum(current_value)                                      as value,
      sum(invested_amount)                                    as invested,
      count(*)                                                as n,
      sum(coalesce(xirr, 0) * current_value)                  as xirr_weighted,
      sum(current_value) filter (where xirr is not null)       as xirr_weight
    from public.mf_holdings
    group by client_id
  ) mf on mf.client_id = p.id
  left join (
    select
      client_id,
      sum(current_value)   as value,
      sum(invested_amount) as invested,
      count(*)             as n
    from public.bond_holdings
    group by client_id
  ) b on b.client_id = p.id
  where p.role = 'client'
  order by (coalesce(mf.value, 0) + coalesce(b.value, 0)) desc, p.full_name asc;
end;
$$;

revoke all on function public.admin_client_overview() from public;
grant execute on function public.admin_client_overview() to authenticated;
