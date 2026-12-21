-- ============================================================================
-- MOUNTAIN THRIFTS 2.0 — INITIAL DATABASE SCHEMA, GRANTS & RLS POLICIES
-- ============================================================================
-- Run this migration FIRST in the Supabase Dashboard → SQL Editor.
-- Safe to run once on a fresh project (uses IF NOT EXISTS where applicable).

-- ----------------------------------------------------------------------------
-- 1. UTILITY TRIGGER FUNCTION FOR updated_at
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. ADMIN ALLOWLIST TABLE (LINKED TO SUPABASE AUTH UUIDs)
-- ----------------------------------------------------------------------------
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text,
  role text not null default 'admin' check (role in ('owner', 'admin')),
  created_at timestamptz not null default now()
);

comment on table public.admin_users is
  'Strict allowlist of Supabase Auth user UUIDs permitted to manage Mountain Thrifts inventory, photos, and settings.';

-- ----------------------------------------------------------------------------
-- 3. AUTHORIZATION FUNCTION: public.is_admin()
-- ----------------------------------------------------------------------------
-- SECURITY DEFINER lets RLS policies check admin_users cleanly without
-- granting anonymous or ordinary authenticated users table read access.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 4. PRODUCTS TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.products (
  id text primary key,
  name text not null,
  category text not null check (category in ('shirts', 'hoodies', 'shorts', 'earrings')),
  brand text not null default '',
  price numeric(10, 2) check (price is null or price >= 0),
  description text not null default '',
  available_sizes text[] not null default '{}',
  condition text not null default '',
  images text[] not null default '{}',
  image_alts text[] not null default '{}',
  availability text not null default 'soon_to_stock'
    check (availability in ('available', 'sold', 'soon_to_stock')),
  stock_quantity integer check (stock_quantity is null or stock_quantity >= 0),
  slot_number integer check (slot_number is null or slot_number >= 1),
  featured boolean not null default false,
  new_arrival boolean not null default false,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_products_category_slot
  on public.products (category, slot_number);

create index if not exists idx_products_published_availability
  on public.products (is_published, availability);

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
  before update on public.products
  for each row
  execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. PUBLIC STORE SETTINGS TABLE (SINGLE ROW: id = 'default')
-- ----------------------------------------------------------------------------
create table if not exists public.store_settings (
  id text primary key default 'default' check (id = 'default'),
  business_name text not null default 'MOUNTAIN THRIFTS',
  slogan text not null default 'WEAR THE CULTURE.',
  owner_reseller text not null default 'KelOnSocials969',
  operating_base text not null default 'Bay, Laguna, Philippines',
  messenger_url text not null default '',
  instagram_url text not null default '',
  contact_email text not null default '',
  contact_phone text not null default '',
  about_summary text not null default '',
  about_note text not null default '',
  gcash_enabled boolean not null default false,
  gcash_account_name text not null default '',
  gcash_account_number text not null default '',
  gcash_qr_image text not null default 'assets/images/payment/gcash-qr-placeholder.svg',
  gcash_instructions text not null default '',
  meetup_config jsonb not null default '{}'::jsonb,
  delivery_config jsonb not null default '{}'::jsonb,
  catalog_config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.store_settings is
  'Public storefront configuration only. Never store passwords, secret keys, or private home addresses here.';

drop trigger if exists trg_store_settings_updated_at on public.store_settings;
create trigger trg_store_settings_updated_at
  before update on public.store_settings
  for each row
  execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. EXPLICIT TABLE GRANTS (LEAST PRIVILEGE)
-- ----------------------------------------------------------------------------
-- Revoke overly broad defaults first, then grant only what RLS should govern.
revoke all on table public.admin_users from anon, authenticated;
revoke all on table public.products from anon, authenticated;
revoke all on table public.store_settings from anon, authenticated;

-- admin_users: authenticated users can only query their own row (via RLS).
-- Inserting/updating/deleting admin_users is done ONLY in the Supabase Dashboard SQL Editor (postgres/service role).
grant select on table public.admin_users to authenticated;

-- products: public/anon can SELECT only; authenticated can attempt CRUD governed by is_admin() RLS policies.
grant select on table public.products to anon;
grant select, insert, update, delete on table public.products to authenticated;

-- store_settings: public/anon can SELECT only; authenticated can UPDATE/INSERT governed by is_admin() RLS policies.
grant select on table public.store_settings to anon;
grant select, insert, update on table public.store_settings to authenticated;

-- ----------------------------------------------------------------------------
-- 7. ENABLE ROW LEVEL SECURITY ON EVERY EXPOSED TABLE
-- ----------------------------------------------------------------------------
alter table public.admin_users enable row level security;
alter table public.products enable row level security;
alter table public.store_settings enable row level security;

-- ----------------------------------------------------------------------------
-- 8. RLS POLICIES: public.admin_users
-- ----------------------------------------------------------------------------
drop policy if exists "admin_users_select_own" on public.admin_users;
create policy "admin_users_select_own"
  on public.admin_users
  for select
  to authenticated
  using (user_id = (select auth.uid()));

-- No INSERT/UPDATE/DELETE policies on admin_users:
-- Nobody can self-promote to admin from the browser. Only SQL Editor / postgres can add admins.

-- ----------------------------------------------------------------------------
-- 9. RLS POLICIES: public.products
-- ----------------------------------------------------------------------------
drop policy if exists "products_select_published_public" on public.products;
create policy "products_select_published_public"
  on public.products
  for select
  to anon, authenticated
  using (is_published = true or public.is_admin());

drop policy if exists "products_insert_admin_only" on public.products;
create policy "products_insert_admin_only"
  on public.products
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "products_update_admin_only" on public.products;
create policy "products_update_admin_only"
  on public.products
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "products_delete_admin_only" on public.products;
create policy "products_delete_admin_only"
  on public.products
  for delete
  to authenticated
  using (public.is_admin());

-- ----------------------------------------------------------------------------
-- 10. RLS POLICIES: public.store_settings
-- ----------------------------------------------------------------------------
drop policy if exists "store_settings_select_public" on public.store_settings;
create policy "store_settings_select_public"
  on public.store_settings
  for select
  to anon, authenticated
  using (true);

drop policy if exists "store_settings_insert_admin_only" on public.store_settings;
create policy "store_settings_insert_admin_only"
  on public.store_settings
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "store_settings_update_admin_only" on public.store_settings;
create policy "store_settings_update_admin_only"
  on public.store_settings
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- 11. ENABLE SUPABASE REALTIME FOR LIVE CROSS-DEVICE UPDATES
-- ----------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.products;
    exception when duplicate_object then null;
    end;
    begin
      alter publication supabase_realtime add table public.store_settings;
    exception when duplicate_object then null;
    end;
  end if;
end;
$$;
