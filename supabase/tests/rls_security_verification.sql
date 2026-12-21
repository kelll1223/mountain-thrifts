
-- ============================================================================
-- MOUNTAIN THRIFTS 2.0
-- COMPLETE RLS & SECURITY VERIFICATION SUITE
-- ============================================================================
--
-- Run in Supabase Dashboard -> SQL Editor.
--
-- PURPOSE:
-- 1. Verify RLS is enabled.
-- 2. Inspect installed security policies.
-- 3. Test anonymous customer permissions.
-- 4. Test unauthorized authenticated user permissions.
-- 5. Verify Storage bucket configuration.
--
-- IMPORTANT:
-- Database write tests run inside transactions that are rolled back.
-- No test product or price change should persist.
--
-- Run as the Supabase SQL Editor postgres role.
-- ============================================================================


-- ============================================================================
-- SECTION 1: VERIFY ROW LEVEL SECURITY
-- ============================================================================

SELECT
    schemaname,
    tablename,
    rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN (
      'admin_users',
      'products',
      'store_settings'
  )
ORDER BY tablename;


-- Automatically fail if any required table is missing or RLS is disabled.

DO $$
DECLARE
    total_tables INTEGER;
    protected_tables INTEGER;
BEGIN
    SELECT
        COUNT(*),
        COUNT(*) FILTER (WHERE rowsecurity = true)
    INTO total_tables, protected_tables
    FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename IN (
          'admin_users',
          'products',
          'store_settings'
      );

    IF total_tables <> 3 THEN
        RAISE EXCEPTION
            'SECURITY FAILURE: Expected 3 public tables, found %',
            total_tables;
    END IF;

    IF protected_tables <> 3 THEN
        RAISE EXCEPTION
            'SECURITY FAILURE: Only % of 3 tables have RLS enabled',
            protected_tables;
    END IF;

    RAISE NOTICE 'PASS: RLS is enabled on all 3 public tables.';
END;
$$;


-- ============================================================================
-- SECTION 2: INSPECT ACTIVE SECURITY POLICIES
-- ============================================================================

SELECT
    schemaname,
    tablename,
    policyname,
    permissive,
    cmd,
    roles
FROM pg_policies
WHERE
    (schemaname = 'public'
     AND tablename IN (
         'admin_users',
         'products',
         'store_settings'
     ))
    OR
    (schemaname = 'storage'
     AND tablename = 'objects')
ORDER BY schemaname, tablename, cmd, policyname;


-- ============================================================================
-- SECTION 3: SIMULATE AN ANONYMOUS CUSTOMER
-- ============================================================================
--
-- Expected behavior:
-- - Can read published products.
-- - Can read public store settings.
-- - Cannot read admin records.
-- - Cannot change product prices.
-- - Cannot insert products.
-- ============================================================================

BEGIN;

SET LOCAL ROLE anon;

SET LOCAL "request.jwt.claims" = '{"role":"anon"}';


-- 3A. Public product reading must succeed.

SELECT
    COUNT(*) AS anon_visible_products
FROM public.products
WHERE is_published = true;


-- 3B. Public store settings must be readable.

SELECT
    id,
    business_name,
    owner_reseller
FROM public.store_settings;


-- 3C. Anonymous visitors must not read admin records.

DO $$
BEGIN
    PERFORM 1
    FROM public.admin_users
    LIMIT 1;

    RAISE EXCEPTION
        'SECURITY FAILURE: Anonymous user accessed admin_users!';

EXCEPTION
    WHEN insufficient_privilege THEN
        RAISE NOTICE
            'PASS: Anonymous user cannot access admin_users.';
END;
$$;


-- 3D. Anonymous visitors must not insert products.

DO $$
BEGIN
    INSERT INTO public.products (
        id,
        name,
        category,
        price
    )
    VALUES (
        '__rls_test_anon__',
        'Unauthorized Test Product',
        'shirts',
        1
    );

    RAISE EXCEPTION
        'SECURITY FAILURE: Anonymous user inserted a product!';

EXCEPTION
    WHEN insufficient_privilege THEN
        RAISE NOTICE
            'PASS: Anonymous user cannot insert products.';
END;
$$;


-- 3E. Anonymous visitors must not update product prices.

DO $$
DECLARE
    affected_rows INTEGER;
BEGIN
    UPDATE public.products
    SET price = 1
    WHERE id = 'shirt-001';

    GET DIAGNOSTICS affected_rows = ROW_COUNT;

    IF affected_rows > 0 THEN
        RAISE EXCEPTION
            'SECURITY FAILURE: Anonymous user changed a product price!';
    END IF;

    RAISE NOTICE
        'PASS: Anonymous user cannot update product prices.';

EXCEPTION
    WHEN insufficient_privilege THEN
        RAISE NOTICE
            'PASS: Anonymous user has no product update permission.';
END;
$$;


-- All anonymous tests above are rolled back.
ROLLBACK;


-- ============================================================================
-- SECTION 4: SIMULATE AN ORDINARY AUTHENTICATED NON-ADMIN USER
-- ============================================================================
--
-- This uses a fake UUID that is not registered in admin_users.
--
-- Expected behavior:
-- - is_admin() returns FALSE.
-- - Cannot access other admin records.
-- - Cannot insert products.
-- - Cannot update product prices.
-- - Cannot delete products.
-- - Cannot update store settings.
-- ============================================================================

BEGIN;

SET LOCAL ROLE authenticated;

SET LOCAL "request.jwt.claims" =
    '{"sub":"00000000-0000-0000-0000-000000000099","role":"authenticated"}';


-- 4A. Ordinary user must not be an administrator.

SELECT
    public.is_admin() AS non_admin_is_admin;


-- 4B. Ordinary user must not see other administrators.

SELECT
    COUNT(*) AS non_admin_visible_admins
FROM public.admin_users;


-- 4C. Ordinary user must not insert products.

DO $$
BEGIN
    INSERT INTO public.products (
        id,
        name,
        category,
        price
    )
    VALUES (
        '__rls_test_user__',
        'Unauthorized Test Product',
        'shirts',
        1
    );

    RAISE EXCEPTION
        'SECURITY FAILURE: Non-admin inserted a product!';

EXCEPTION
    WHEN insufficient_privilege THEN
        RAISE NOTICE
            'PASS: Non-admin cannot insert products.';
END;
$$;


-- 4D. Ordinary user must not update product prices.

WITH unauthorized_update AS (
    UPDATE public.products
    SET price = 1
    WHERE id = 'shirt-001'
    RETURNING id
)
SELECT
    COUNT(*) AS non_admin_updated_rows
FROM unauthorized_update;

-- EXPECTED RESULT: 0


-- 4E. Ordinary user must not delete products.

WITH unauthorized_delete AS (
    DELETE FROM public.products
    WHERE id = 'shirt-001'
    RETURNING id
)
SELECT
    COUNT(*) AS non_admin_deleted_rows
FROM unauthorized_delete;

-- EXPECTED RESULT: 0


-- 4F. Ordinary user must not update store settings.

DO $$
DECLARE
    affected_rows INTEGER;
BEGIN
    UPDATE public.store_settings
    SET business_name = 'UNAUTHORIZED CHANGE'
    WHERE id = 'default';

    GET DIAGNOSTICS affected_rows = ROW_COUNT;

    IF affected_rows > 0 THEN
        RAISE EXCEPTION
            'SECURITY FAILURE: Non-admin modified store settings!';
    END IF;

    RAISE NOTICE
        'PASS: Non-admin cannot modify store settings.';

EXCEPTION
    WHEN insufficient_privilege THEN
        RAISE NOTICE
            'PASS: Non-admin has no store settings update permission.';
END;
$$;


-- All non-admin tests above are rolled back.
ROLLBACK;


-- ============================================================================
-- SECTION 5: VERIFY PRODUCT IMAGE STORAGE BUCKET
-- ============================================================================

SELECT
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
FROM storage.buckets
WHERE id = 'product-images';


-- Automatically fail if the expected bucket is missing or misconfigured.

DO $$
DECLARE
    bucket_record RECORD;
BEGIN
    SELECT
        id,
        public,
        file_size_limit,
        allowed_mime_types
    INTO bucket_record
    FROM storage.buckets
    WHERE id = 'product-images';

    IF NOT FOUND THEN
        RAISE EXCEPTION
            'SECURITY FAILURE: product-images bucket does not exist!';
    END IF;

    IF bucket_record.public IS DISTINCT FROM true THEN
        RAISE EXCEPTION
            'CONFIGURATION FAILURE: product-images must allow public reads.';
    END IF;

    IF bucket_record.file_size_limit <> 5242880 THEN
        RAISE WARNING
            'CHECK: Bucket file size limit differs from expected 5 MB.';
    END IF;

    RAISE NOTICE
        'PASS: product-images bucket exists and is configured for public image reads.';
END;
$$;


-- ============================================================================
-- SECTION 6: SECURITY VERIFICATION SUMMARY
-- ============================================================================

SELECT
    'Mountain Thrifts 2.0' AS project,
    'RLS verification executed' AS verification_status,
    NOW() AS verified_at;

-- ============================================================================
-- END OF VERIFICATION SUITE
-- ============================================================================
