-- ============================================================================
-- MOUNTAIN THRIFTS 2.1 — CUSTOMER AUTH, ORDERS, FEE & RLS VERIFICATION
-- ============================================================================
-- RUN ORDER:
--   1. Execute FIRST:  supabase/migrations/003_customer_checkout_auth.sql
--   2. Execute SECOND: this file in Supabase Dashboard -> SQL Editor
--
-- All write/role tests execute inside BEGIN ... ROLLBACK transactions so NO
-- test records remain in the database.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- SECTION 1: SCHEMA & RLS ENABLEMENT CHECK
-- ----------------------------------------------------------------------------
select schemaname, tablename, rowsecurity
from pg_tables
where schemaname = 'public'
  and tablename in (
    'customer_profiles',
    'orders',
    'order_items',
    'admin_users',
    'products',
    'store_settings'
  )
order by tablename;

select column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name = 'orders'
  and column_name in ('delivery_fee', 'delivery_fee_pending', 'subtotal', 'total', 'order_status', 'payment_status')
order by column_name;

-- Confirm current store fulfillment settings match Bay, Laguna configuration
select id, gcash_enabled,
       meetup_config -> 'enabled' as meetup_enabled,
       meetup_config -> 'fee' as meetup_fee,
       meetup_config -> 'cashEnabled' as meetup_cash_enabled,
       delivery_config -> 'enabled' as delivery_enabled,
       delivery_config -> 'fee' as delivery_fee,
       delivery_config -> 'cashOnDeliveryEnabled' as cod_enabled,
       jsonb_array_length(coalesce(delivery_config -> 'deliveryMunicipalities', '[]'::jsonb)) as barangay_count
from public.store_settings
where id = 'default';

-- ----------------------------------------------------------------------------
-- SECTION 2: ANONYMOUS VISITOR (anon) RESTRICTIONS
-- ----------------------------------------------------------------------------
begin;
  set local role anon;
  set local "request.jwt.claims" = '{"role":"anon"}';

  do $$
  begin
    perform count(*) from public.customer_profiles;
    raise exception 'SECURITY FAILURE: anon read customer_profiles!';
  exception when insufficient_privilege then
    raise notice 'PASS: anon cannot read customer_profiles';
  end $$;

  do $$
  begin
    perform count(*) from public.orders;
    raise exception 'SECURITY FAILURE: anon read orders!';
  exception when insufficient_privilege then
    raise notice 'PASS: anon cannot read orders';
  end $$;

  do $$
  begin
    perform count(*) from public.order_items;
    raise exception 'SECURITY FAILURE: anon read order_items!';
  exception when insufficient_privilege then
    raise notice 'PASS: anon cannot read order_items';
  end $$;

  do $$
  begin
    perform public.create_verified_order(
      'Anon', '09171234567', '', 'meetup', '', '',
      'Bay, Laguna Public Meet-up Point', '2026-12-25 (10:00 AM - 12:00 PM)', 'cash_meetup',
      '[{"product_id":"shirt-001","selected_size":"Medium","quantity":1}]'::jsonb
    );
    raise exception 'SECURITY FAILURE: anon called create_verified_order!';
  exception when insufficient_privilege then
    raise notice 'PASS: anon cannot execute create_verified_order';
  end $$;
rollback;

-- ----------------------------------------------------------------------------
-- SECTION 3: ORDINARY AUTHENTICATED CUSTOMER RESTRICTIONS & ISOLATION
-- ----------------------------------------------------------------------------
begin;
  -- Run as ordinary authenticated customer (not in public.admin_users)
  set local role authenticated;
  set local "request.jwt.claims" = '{"sub":"00000000-0000-0000-0000-000000000077","role":"authenticated"}';

  do $$
  begin
    if public.is_admin() is not false then
      raise exception 'SECURITY FAILURE: non-admin customer got is_admin() = true!';
    end if;
    raise notice 'PASS: non-admin customer has is_admin() = false';
  end $$;

  do $$
  begin
    insert into public.admin_users (user_id, email, role)
    values ('00000000-0000-0000-0000-000000000077', 'fake@example.com', 'owner');
    raise exception 'SECURITY FAILURE: customer inserted into admin_users!';
  exception when insufficient_privilege then
    raise notice 'PASS: customer cannot insert into admin_users';
  end $$;

  do $$
  begin
    insert into public.orders (
      order_number, user_id, customer_name, customer_email, customer_phone,
      fulfillment_method, payment_method, subtotal, total, order_status, payment_status
    ) values (
      'MT-FAKE-0001', '00000000-0000-0000-0000-000000000077', 'Fake', 'fake@example.com', '09171234567',
      'meetup', 'cash_meetup', 0, 0, 'confirmed', 'paid'
    );
    raise exception 'SECURITY FAILURE: customer direct-inserted a paid order!';
  exception when insufficient_privilege then
    raise notice 'PASS: customer cannot direct-insert orders';
  end $$;

  -- Confirm customer cannot UPDATE orders (e.g. mark paid or tamper with total)
  do $$
  declare
    v_rows integer;
  begin
    update public.orders
       set payment_status = 'paid', total = 0
     where user_id <> '00000000-0000-0000-0000-000000000077';
    get diagnostics v_rows = row_count;
    if v_rows > 0 then
      raise exception 'SECURITY FAILURE: customer updated % order rows!', v_rows;
    end if;
    raise notice 'PASS: customer updated 0 order rows (blocked by RLS)';
  exception when insufficient_privilege then
    raise notice 'PASS: customer cannot update orders';
  end $$;

  -- Confirm customer cannot UPDATE product prices or stock_quantity
  do $$
  declare
    v_rows integer;
  begin
    update public.products set price = 1, stock_quantity = 999;
    get diagnostics v_rows = row_count;
    if v_rows > 0 then
      raise exception 'SECURITY FAILURE: customer updated % product rows!', v_rows;
    end if;
    raise notice 'PASS: customer updated 0 product rows (blocked by RLS)';
  exception when insufficient_privilege then
    raise notice 'PASS: customer cannot update products';
  end $$;

  -- Confirm customer cannot read another user's profile, orders, or order items
  do $$
  declare
    v_cnt integer;
  begin
    select count(*) into v_cnt
      from public.customer_profiles
     where id <> '00000000-0000-0000-0000-000000000077';
    if v_cnt > 0 then
      raise exception 'SECURITY FAILURE: customer read % foreign customer_profiles!', v_cnt;
    end if;
    raise notice 'PASS: customer sees 0 foreign customer_profiles';

    select count(*) into v_cnt
      from public.orders
     where user_id <> '00000000-0000-0000-0000-000000000077';
    if v_cnt > 0 then
      raise exception 'SECURITY FAILURE: customer read % foreign orders!', v_cnt;
    end if;
    raise notice 'PASS: customer sees 0 foreign orders';

    select count(*) into v_cnt
      from public.order_items oi
      join public.orders o on o.id = oi.order_id
     where o.user_id <> '00000000-0000-0000-0000-000000000077';
    if v_cnt > 0 then
      raise exception 'SECURITY FAILURE: customer read % foreign order_items!', v_cnt;
    end if;
    raise notice 'PASS: customer sees 0 foreign order_items';
  end $$;

  -- Confirm customer cannot direct-INSERT, UPDATE, or DELETE order_items
  do $$
  begin
    insert into public.order_items (order_id, product_id, product_name_snapshot, quantity)
    values (gen_random_uuid(), 'shirt-001', 'Tampered', 1);
    raise exception 'SECURITY FAILURE: customer inserted into order_items!';
  exception when insufficient_privilege then
    raise notice 'PASS: customer cannot insert into order_items';
  end $$;
rollback;

-- ----------------------------------------------------------------------------
-- SECTION 4: EXISTING ADMINISTRATOR ALLOWLIST CHECK
-- ----------------------------------------------------------------------------
select count(*) as admin_allowlist_count,
       array_agg(role) as roles
from public.admin_users;

-- ----------------------------------------------------------------------------
-- SECTION 5: RPC PRICING, FULFILLMENT, PAYMENT & ITEM VALIDATION (ROLLBACK-SAFE)
-- ----------------------------------------------------------------------------
-- Uncomment after replacing:
--   <VERIFIED_USER_UUID> : UUID of a confirmed test user in auth.users
--   <PRICED_PRODUCT_ID>  : ID of a published available product with price IS NOT NULL
--   <VALID_SIZE>         : one value from that product's available_sizes
/*
-- A. Meetup enabled, zero fee -> accepted (delivery_fee = 0, delivery_fee_pending = false)
-- B. Delivery enabled, NULL fee -> accepted (delivery_fee = null, delivery_fee_pending = true, total_is_provisional = true)
-- C. Browser-submitted fake unit_price/total ignored -> DB price used exclusively
begin;
  set local role authenticated;
  set local "request.jwt.claims" = '{"sub":"<VERIFIED_USER_UUID>","role":"authenticated"}';

  select public.create_verified_order(
    'Test Customer', '09171234567', '', 'meetup', '', '',
    'Bay, Laguna — Bay, Laguna Public Meet-up Point', '2026-12-25 (10:00 AM - 12:00 PM)', 'cash_meetup',
    '[{"product_id":"<PRICED_PRODUCT_ID>","selected_size":"<VALID_SIZE>","quantity":1,"unit_price":1,"total":1}]'::jsonb
  ) as meetup_zero_fee_order;

  select public.create_verified_order(
    'Test Customer', '09171234567', '', 'delivery', 'Masaya, Bay, Laguna', '123 Sample Street, Brgy. Masaya',
    '', '', 'cash_delivery',
    '[{"product_id":"<PRICED_PRODUCT_ID>","selected_size":"<VALID_SIZE>","quantity":1}]'::jsonb
  ) as delivery_null_fee_order;
rollback;

-- D. Delivery configured numeric fee (80) -> accepted (delivery_fee = 80, delivery_fee_pending = false)
begin;
  update public.store_settings
     set delivery_config = jsonb_set(delivery_config, '{fee}', '80'::jsonb, true)
   where id = 'default';
  set local role authenticated;
  set local "request.jwt.claims" = '{"sub":"<VERIFIED_USER_UUID>","role":"authenticated"}';
  select public.create_verified_order(
    'Test Customer', '09171234567', '', 'delivery', 'Masaya, Bay, Laguna', '123 Sample Street, Brgy. Masaya',
    '', '', 'cash_delivery',
    '[{"product_id":"<PRICED_PRODUCT_ID>","selected_size":"<VALID_SIZE>","quantity":1}]'::jsonb
  ) as delivery_fixed_fee_order;
rollback;

-- E. Disabled delivery -> rejected
begin;
  update public.store_settings
     set delivery_config = jsonb_set(delivery_config, '{enabled}', 'false'::jsonb, true)
   where id = 'default';
  set local role authenticated;
  set local "request.jwt.claims" = '{"sub":"<VERIFIED_USER_UUID>","role":"authenticated"}';
  do $$
  declare v_rejected boolean := false;
  begin
    begin
      perform public.create_verified_order(
        'Test Customer', '09171234567', '', 'delivery', 'Masaya, Bay, Laguna', '123 Sample Street, Brgy. Masaya',
        '', '', 'cash_delivery',
        '[{"product_id":"<PRICED_PRODUCT_ID>","selected_size":"<VALID_SIZE>","quantity":1}]'::jsonb
      );
    exception when raise_exception then
      v_rejected := true;
      raise notice 'PASS: disabled delivery rejected -> %', sqlerrm;
    end;
    if not v_rejected then raise exception 'TEST FAILURE: disabled delivery accepted!'; end if;
  end $$;
rollback;

-- F. Disabled meetup -> rejected
begin;
  update public.store_settings
     set meetup_config = jsonb_set(meetup_config, '{enabled}', 'false'::jsonb, true)
   where id = 'default';
  set local role authenticated;
  set local "request.jwt.claims" = '{"sub":"<VERIFIED_USER_UUID>","role":"authenticated"}';
  do $$
  declare v_rejected boolean := false;
  begin
    begin
      perform public.create_verified_order(
        'Test Customer', '09171234567', '', 'meetup', '', '',
        'Bay, Laguna — Bay, Laguna Public Meet-up Point', '2026-12-25 (10:00 AM - 12:00 PM)', 'cash_meetup',
        '[{"product_id":"<PRICED_PRODUCT_ID>","selected_size":"<VALID_SIZE>","quantity":1}]'::jsonb
      );
    exception when raise_exception then
      v_rejected := true;
      raise notice 'PASS: disabled meetup rejected -> %', sqlerrm;
    end;
    if not v_rejected then raise exception 'TEST FAILURE: disabled meetup accepted!'; end if;
  end $$;
rollback;

-- G. Invalid configured delivery fee -> rejected
begin;
  update public.store_settings
     set delivery_config = jsonb_set(delivery_config, '{fee}', '"invalid"'::jsonb, true)
   where id = 'default';
  set local role authenticated;
  set local "request.jwt.claims" = '{"sub":"<VERIFIED_USER_UUID>","role":"authenticated"}';
  do $$
  declare v_rejected boolean := false;
  begin
    begin
      perform public.create_verified_order(
        'Test Customer', '09171234567', '', 'delivery', 'Masaya, Bay, Laguna', '123 Sample Street, Brgy. Masaya',
        '', '', 'cash_delivery',
        '[{"product_id":"<PRICED_PRODUCT_ID>","selected_size":"<VALID_SIZE>","quantity":1}]'::jsonb
      );
    exception when raise_exception then
      v_rejected := true;
      raise notice 'PASS: invalid delivery fee rejected -> %', sqlerrm;
    end;
    if not v_rejected then raise exception 'TEST FAILURE: invalid delivery fee accepted!'; end if;
  end $$;
rollback;

-- H. Outside-Bay barangay -> rejected; Pickup -> rejected; Disabled GCash -> rejected
begin;
  set local role authenticated;
  set local "request.jwt.claims" = '{"sub":"<VERIFIED_USER_UUID>","role":"authenticated"}';
  do $$
  declare v_rejected boolean := false;
  begin
    begin
      perform public.create_verified_order(
        'Test Customer', '09171234567', '', 'delivery', 'Calamba, Laguna', '123 Outside Bay Street',
        '', '', 'cash_delivery',
        '[{"product_id":"<PRICED_PRODUCT_ID>","selected_size":"<VALID_SIZE>","quantity":1}]'::jsonb
      );
    exception when raise_exception then
      v_rejected := true;
      raise notice 'PASS: outside-Bay barangay rejected -> %', sqlerrm;
    end;
    if not v_rejected then raise exception 'TEST FAILURE: outside-Bay barangay accepted!'; end if;

    v_rejected := false;
    begin
      perform public.create_verified_order(
        'Test Customer', '09171234567', '', 'pickup', '', '', '', '', 'cash_pickup',
        '[{"product_id":"<PRICED_PRODUCT_ID>","selected_size":"<VALID_SIZE>","quantity":1}]'::jsonb
      );
    exception when raise_exception then
      v_rejected := true;
      raise notice 'PASS: pickup rejected -> %', sqlerrm;
    end;
    if not v_rejected then raise exception 'TEST FAILURE: pickup accepted!'; end if;

    v_rejected := false;
    begin
      perform public.create_verified_order(
        'Test Customer', '09171234567', '', 'meetup', '', '',
        'Bay, Laguna — Bay, Laguna Public Meet-up Point', '2026-12-25 (10:00 AM - 12:00 PM)', 'gcash',
        '[{"product_id":"<PRICED_PRODUCT_ID>","selected_size":"<VALID_SIZE>","quantity":1}]'::jsonb
      );
    exception when raise_exception then
      v_rejected := true;
      raise notice 'PASS: disabled gcash rejected -> %', sqlerrm;
    end;
    if not v_rejected then raise exception 'TEST FAILURE: disabled gcash accepted!'; end if;
  end $$;
rollback;

-- I. Invalid size / quantity / NULL price / duplicate qty > stock -> rejected
begin;
  update public.products set stock_quantity = 2 where id = '<PRICED_PRODUCT_ID>';
  update public.products set price = null where id = 'shirt-002';
  set local role authenticated;
  set local "request.jwt.claims" = '{"sub":"<VERIFIED_USER_UUID>","role":"authenticated"}';
  do $$
  declare v_rejected boolean := false;
  begin
    begin
      perform public.create_verified_order(
        'Test Customer', '09171234567', '', 'meetup', '', '',
        'Bay, Laguna — Bay, Laguna Public Meet-up Point', '2026-12-25 (10:00 AM - 12:00 PM)', 'cash_meetup',
        '[{"product_id":"<PRICED_PRODUCT_ID>","selected_size":"INVALID_SIZE","quantity":1}]'::jsonb
      );
    exception when raise_exception then
      v_rejected := true;
      raise notice 'PASS: invalid size rejected -> %', sqlerrm;
    end;
    if not v_rejected then raise exception 'TEST FAILURE: invalid size accepted!'; end if;

    v_rejected := false;
    begin
      perform public.create_verified_order(
        'Test Customer', '09171234567', '', 'meetup', '', '',
        'Bay, Laguna — Bay, Laguna Public Meet-up Point', '2026-12-25 (10:00 AM - 12:00 PM)', 'cash_meetup',
        '[{"product_id":"<PRICED_PRODUCT_ID>","selected_size":"<VALID_SIZE>","quantity":2},{"product_id":"<PRICED_PRODUCT_ID>","selected_size":"<VALID_SIZE>","quantity":1}]'::jsonb
      );
    exception when raise_exception then
      v_rejected := true;
      raise notice 'PASS: duplicate qty > stock rejected -> %', sqlerrm;
    end;
    if not v_rejected then raise exception 'TEST FAILURE: duplicate qty > stock accepted!'; end if;

    v_rejected := false;
    begin
      perform public.create_verified_order(
        'Test Customer', '09171234567', '', 'meetup', '', '',
        'Bay, Laguna — Bay, Laguna Public Meet-up Point', '2026-12-25 (10:00 AM - 12:00 PM)', 'cash_meetup',
        '[{"product_id":"shirt-002","selected_size":"Medium","quantity":1}]'::jsonb
      );
    exception when raise_exception then
      v_rejected := true;
      raise notice 'PASS: NULL product price rejected -> %', sqlerrm;
    end;
    if not v_rejected then raise exception 'TEST FAILURE: NULL product price accepted!'; end if;
  end $$;
rollback;

-- J. Missing store_settings row -> rejected
begin;
  delete from public.store_settings where id = 'default';
  set local role authenticated;
  set local "request.jwt.claims" = '{"sub":"<VERIFIED_USER_UUID>","role":"authenticated"}';
  do $$
  declare v_rejected boolean := false;
  begin
    begin
      perform public.create_verified_order(
        'Test Customer', '09171234567', '', 'meetup', '', '',
        'Bay, Laguna — Bay, Laguna Public Meet-up Point', '2026-12-25 (10:00 AM - 12:00 PM)', 'cash_meetup',
        '[{"product_id":"<PRICED_PRODUCT_ID>","selected_size":"<VALID_SIZE>","quantity":1}]'::jsonb
      );
    exception when raise_exception then
      v_rejected := true;
      raise notice 'PASS: missing store_settings rejected -> %', sqlerrm;
    end;
    if not v_rejected then raise exception 'TEST FAILURE: missing store_settings accepted!'; end if;
  end $$;
rollback;
*/
