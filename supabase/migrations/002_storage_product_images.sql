-- ============================================================================
-- MOUNTAIN THRIFTS 2.0 — SUPABASE STORAGE BUCKET & POLICIES (product-images)
-- ============================================================================
-- Run this migration SECOND in Supabase Dashboard → SQL Editor.
-- Allows public READ of product images, and restricts INSERT/UPDATE/DELETE
-- strictly to authorized administrators (public.is_admin()).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  true,
  5242880, -- 5 MB limit per photo
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Public read access for customer storefront browsing (no login required)
drop policy if exists "product_images_public_select" on storage.objects;
create policy "product_images_public_select"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'product-images');

-- Admin-only upload
drop policy if exists "product_images_admin_insert" on storage.objects;
create policy "product_images_admin_insert"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'product-images' and public.is_admin());

-- Admin-only replace/update
drop policy if exists "product_images_admin_update" on storage.objects;
create policy "product_images_admin_update"
  on storage.objects
  for update
  to authenticated
  using (bucket_id = 'product-images' and public.is_admin())
  with check (bucket_id = 'product-images' and public.is_admin());

-- Admin-only delete
drop policy if exists "product_images_admin_delete" on storage.objects;
create policy "product_images_admin_delete"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'product-images' and public.is_admin());
