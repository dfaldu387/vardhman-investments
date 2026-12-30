-- ============================================================================
-- Vardhman Investment — 0002_rls.sql
-- Row-Level Security. This is the authoritative authorization boundary;
-- the Next.js middleware and server guards are defence in depth, not a
-- substitute for these policies.
-- ============================================================================

-- ------------------------------------------------------ helper predicates ----
-- SECURITY DEFINER so that reading profiles.role from inside a profiles
-- policy does not recurse through that same policy.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- True when the caller is the given client AND holds the named permission.
create or replace function public.client_has_permission(
  target_client uuid,
  permission text
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select auth.uid() = target_client
     and exists (
       select 1
       from public.client_permissions cp
       where cp.client_id = target_client
         and case permission
               when 'view_mutual_funds'    then cp.view_mutual_funds
               when 'view_bonds'           then cp.view_bonds
               when 'can_download_reports' then cp.can_download_reports
               else false
             end
     );
$$;

revoke all on function public.client_has_permission(uuid, text) from public;
grant execute on function public.client_has_permission(uuid, text) to authenticated;

-- ------------------------------------------------------------- enable RLS ----
alter table public.profiles            enable row level security;
alter table public.client_permissions  enable row level security;
alter table public.mf_holdings         enable row level security;
alter table public.bond_holdings       enable row level security;
alter table public.client_reports      enable row level security;

alter table public.profiles            force row level security;
alter table public.client_permissions  force row level security;
alter table public.mf_holdings         force row level security;
alter table public.bond_holdings       force row level security;
alter table public.client_reports      force row level security;

-- ---------------------------------------------------------------- profiles ----
drop policy if exists profiles_select_self on public.profiles;
create policy profiles_select_self
  on public.profiles for select
  to authenticated
  using (id = auth.uid());

drop policy if exists profiles_select_admin on public.profiles;
create policy profiles_select_admin
  on public.profiles for select
  to authenticated
  using (public.is_admin());

-- A user may edit their own contact details but never their own role.
drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and role = (select p.role from public.profiles p where p.id = auth.uid())
  );

drop policy if exists profiles_write_admin on public.profiles;
create policy profiles_write_admin
  on public.profiles for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ------------------------------------------------------- client_permissions ----
-- Clients read their own flags (the portal needs them to decide what to render)
-- but can never change them.
drop policy if exists client_permissions_select_self on public.client_permissions;
create policy client_permissions_select_self
  on public.client_permissions for select
  to authenticated
  using (client_id = auth.uid());

drop policy if exists client_permissions_admin_all on public.client_permissions;
create policy client_permissions_admin_all
  on public.client_permissions for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- -------------------------------------------------------------- mf_holdings ----
-- A client sees their mutual funds only while view_mutual_funds is true.
-- Revoking the flag removes the rows from every query, not just the UI.
drop policy if exists mf_holdings_select_self on public.mf_holdings;
create policy mf_holdings_select_self
  on public.mf_holdings for select
  to authenticated
  using (public.client_has_permission(client_id, 'view_mutual_funds'));

drop policy if exists mf_holdings_admin_all on public.mf_holdings;
create policy mf_holdings_admin_all
  on public.mf_holdings for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ------------------------------------------------------------ bond_holdings ----
drop policy if exists bond_holdings_select_self on public.bond_holdings;
create policy bond_holdings_select_self
  on public.bond_holdings for select
  to authenticated
  using (public.client_has_permission(client_id, 'view_bonds'));

drop policy if exists bond_holdings_admin_all on public.bond_holdings;
create policy bond_holdings_admin_all
  on public.bond_holdings for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ----------------------------------------------------------- client_reports ----
-- Report metadata (title, FY) is visible to the owning client so the portal can
-- show a locked row. file_url is a private storage path; the bytes are reachable
-- only through a signed URL minted server-side after can_download_reports passes.
drop policy if exists client_reports_select_self on public.client_reports;
create policy client_reports_select_self
  on public.client_reports for select
  to authenticated
  using (client_id = auth.uid());

drop policy if exists client_reports_admin_all on public.client_reports;
create policy client_reports_admin_all
  on public.client_reports for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- --------------------------------------------------------- storage policies ----
-- Direct object reads are admin-only. Clients never read the bucket with their
-- own JWT; they receive a short-lived signed URL from a Server Action instead.
drop policy if exists client_reports_objects_admin on storage.objects;
create policy client_reports_objects_admin
  on storage.objects for all
  to authenticated
  using (bucket_id = 'client-reports' and public.is_admin())
  with check (bucket_id = 'client-reports' and public.is_admin());
