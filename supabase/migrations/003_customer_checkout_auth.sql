
-- ============================================================================
-- MOUNTAIN THRIFTS 2.1
-- CUSTOMER PROFILES, VERIFIED ORDERS, DELIVERY FEE HANDLING & RLS POLICIES
-- ============================================================================
--
-- Run AFTER:
--   001_initial_schema_and_rls.sql
--   002_storage_product_images.sql
--
-- Preserves existing:
--   public.products
--   public.store_settings
--   public.admin_users
--   public.is_admin()
--
-- BUSINESS RULES:
--   1. Customers require an authenticated, email-verified account.
--   2. Orders are created only through create_verified_order().
--   3. Prices are always retrieved from the trusted products table.
--   4. Products without a selling price cannot be ordered.
--   5. Delivery fees may be pending confirmation through Messenger.
--   6. Pending delivery totals are provisional, not final payable amounts.
--   7. Disabled fulfillment methods cannot be selected.
--   8. New orders always start pending_confirmation and unpaid.
--   9. Stock is checked but not deducted by this migration.
-- ============================================================================


-- ============================================================================
-- 1. CUSTOMER PROFILES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.customer_profiles (
    id UUID PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
    first_name TEXT NOT NULL DEFAULT '',
    last_name TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.customer_profiles IS
    'Minimal customer information linked to auth.users. Never stores passwords, government IDs, or administrator roles.';

DROP TRIGGER IF EXISTS trg_customer_profiles_updated_at
    ON public.customer_profiles;

CREATE TRIGGER trg_customer_profiles_updated_at
    BEFORE UPDATE ON public.customer_profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();


-- ============================================================================
-- 2. ORDERS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    order_number TEXT NOT NULL UNIQUE,

    user_id UUID NOT NULL
        REFERENCES auth.users (id) ON DELETE RESTRICT,

    customer_name TEXT NOT NULL,
    customer_email TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    customer_notes TEXT NOT NULL DEFAULT '',

    fulfillment_method TEXT NOT NULL
        CHECK (
            fulfillment_method IN (
                'meetup',
                'delivery',
                'pickup'
            )
        ),

    delivery_barangay TEXT NOT NULL DEFAULT '',
    delivery_address TEXT NOT NULL DEFAULT '',

    meetup_location TEXT NOT NULL DEFAULT '',
    meetup_schedule TEXT NOT NULL DEFAULT '',

    payment_method TEXT NOT NULL
        CHECK (
            payment_method IN (
                'gcash',
                'cash_meetup',
                'cash_delivery',
                'cash_pickup'
            )
        ),

    subtotal NUMERIC(10, 2) NOT NULL DEFAULT 0
        CHECK (subtotal >= 0),

    delivery_fee NUMERIC(10, 2)
        CHECK (
            delivery_fee IS NULL
            OR delivery_fee >= 0
        ),

    -- TRUE means the exact delivery fee is still pending seller confirmation.
    delivery_fee_pending BOOLEAN NOT NULL DEFAULT FALSE,

    -- When delivery_fee_pending = TRUE, total contains only the currently
    -- known subtotal. It is NOT the final payable amount.
    total NUMERIC(10, 2) NOT NULL DEFAULT 0
        CHECK (total >= 0),

    has_unpriced_items BOOLEAN NOT NULL DEFAULT FALSE,

    order_status TEXT NOT NULL DEFAULT 'pending_confirmation'
        CHECK (
            order_status IN (
                'pending_confirmation',
                'confirmed',
                'completed',
                'cancelled'
            )
        ),

    payment_status TEXT NOT NULL DEFAULT 'unpaid'
        CHECK (
            payment_status IN (
                'unpaid',
                'awaiting_verification',
                'paid',
                'refunded'
            )
        ),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Compatibility if the orders table was created by an earlier draft.
ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS delivery_fee_pending
    BOOLEAN NOT NULL DEFAULT FALSE;

COMMENT ON COLUMN public.orders.delivery_fee_pending IS
    'TRUE when the exact delivery fee will be confirmed by Mountain Thrifts through Messenger.';

-- Preserve the correct pending-fee state for existing delivery orders.
UPDATE public.orders
SET delivery_fee_pending = TRUE
WHERE fulfillment_method = 'delivery'
  AND delivery_fee IS NULL
  AND delivery_fee_pending = FALSE;

CREATE INDEX IF NOT EXISTS idx_orders_user_id_created
    ON public.orders (user_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_orders_updated_at
    ON public.orders;

CREATE TRIGGER trg_orders_updated_at
    BEFORE UPDATE ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();


-- ============================================================================
-- 3. ORDER ITEMS — IMMUTABLE SNAPSHOTS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    order_id UUID NOT NULL
        REFERENCES public.orders (id) ON DELETE CASCADE,

    product_id TEXT NOT NULL
        REFERENCES public.products (id) ON DELETE RESTRICT,

    product_name_snapshot TEXT NOT NULL,
    product_image_snapshot TEXT NOT NULL DEFAULT '',
    product_category_snapshot TEXT NOT NULL DEFAULT '',
    selected_size TEXT NOT NULL DEFAULT '',

    quantity INTEGER NOT NULL
        CHECK (quantity > 0 AND quantity <= 50),

    unit_price NUMERIC(10, 2)
        CHECK (unit_price IS NULL OR unit_price >= 0),

    line_total NUMERIC(10, 2)
        CHECK (line_total IS NULL OR line_total >= 0),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_order_items_order_id
    ON public.order_items (order_id);


-- ============================================================================
-- 4. EXPLICIT TABLE GRANTS
-- ============================================================================

REVOKE ALL ON TABLE public.customer_profiles
    FROM anon, authenticated;

REVOKE ALL ON TABLE public.orders
    FROM anon, authenticated;

REVOKE ALL ON TABLE public.order_items
    FROM anon, authenticated;

GRANT SELECT, INSERT, UPDATE
    ON TABLE public.customer_profiles
    TO authenticated;

GRANT SELECT, UPDATE
    ON TABLE public.orders
    TO authenticated;

GRANT SELECT
    ON TABLE public.order_items
    TO authenticated;


-- ============================================================================
-- 5. ENABLE RLS
-- ============================================================================

ALTER TABLE public.customer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;


-- ============================================================================
-- 6. CUSTOMER PROFILE POLICIES
-- ============================================================================

DROP POLICY IF EXISTS "customer_profiles_select_own_or_admin"
    ON public.customer_profiles;

CREATE POLICY "customer_profiles_select_own_or_admin"
    ON public.customer_profiles
    FOR SELECT
    TO authenticated
    USING (
        id = (SELECT auth.uid())
        OR public.is_admin()
    );

DROP POLICY IF EXISTS "customer_profiles_insert_own"
    ON public.customer_profiles;

CREATE POLICY "customer_profiles_insert_own"
    ON public.customer_profiles
    FOR INSERT
    TO authenticated
    WITH CHECK (
        id = (SELECT auth.uid())
    );

DROP POLICY IF EXISTS "customer_profiles_update_own"
    ON public.customer_profiles;

CREATE POLICY "customer_profiles_update_own"
    ON public.customer_profiles
    FOR UPDATE
    TO authenticated
    USING (
        id = (SELECT auth.uid())
    )
    WITH CHECK (
        id = (SELECT auth.uid())
    );


-- ============================================================================
-- 7. ORDERS POLICIES
-- ============================================================================

DROP POLICY IF EXISTS "orders_select_own_or_admin"
    ON public.orders;

CREATE POLICY "orders_select_own_or_admin"
    ON public.orders
    FOR SELECT
    TO authenticated
    USING (
        user_id = (SELECT auth.uid())
        OR public.is_admin()
    );

DROP POLICY IF EXISTS "orders_update_admin_only"
    ON public.orders;

CREATE POLICY "orders_update_admin_only"
    ON public.orders
    FOR UPDATE
    TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

-- No direct client INSERT or DELETE.
-- Orders are created exclusively through the secure RPC.


-- ============================================================================
-- 8. ORDER ITEMS POLICIES
-- ============================================================================

DROP POLICY IF EXISTS "order_items_select_own_or_admin"
    ON public.order_items;

CREATE POLICY "order_items_select_own_or_admin"
    ON public.order_items
    FOR SELECT
    TO authenticated
    USING (
        public.is_admin()
        OR EXISTS (
            SELECT 1
            FROM public.orders AS o
            WHERE o.id = order_id
              AND o.user_id = (SELECT auth.uid())
        )
    );

-- No direct customer INSERT, UPDATE, or DELETE policies.


-- ============================================================================
-- 9. TRUSTED ORDER CREATION FUNCTION
-- ============================================================================

CREATE OR REPLACE FUNCTION public.create_verified_order(
    p_customer_name TEXT,
    p_customer_phone TEXT,
    p_customer_notes TEXT,
    p_fulfillment_method TEXT,
    p_delivery_barangay TEXT,
    p_delivery_address TEXT,
    p_meetup_location TEXT,
    p_meetup_schedule TEXT,
    p_payment_method TEXT,
    p_items JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_user_id UUID := (SELECT auth.uid());

    v_auth_email TEXT;
    v_email_confirmed_at TIMESTAMPTZ;

    v_clean_name TEXT :=
        pg_catalog.btrim(COALESCE(p_customer_name, ''));

    v_clean_phone TEXT :=
        pg_catalog.regexp_replace(
            COALESCE(p_customer_phone, ''),
            '[\s-]',
            '',
            'g'
        );

    v_clean_notes TEXT :=
        pg_catalog.btrim(COALESCE(p_customer_notes, ''));

    v_method TEXT :=
        pg_catalog.lower(
            pg_catalog.btrim(COALESCE(p_fulfillment_method, ''))
        );

    v_pay_method TEXT :=
        pg_catalog.lower(
            pg_catalog.btrim(COALESCE(p_payment_method, ''))
        );

    v_delivery_brgy TEXT :=
        pg_catalog.btrim(COALESCE(p_delivery_barangay, ''));

    v_delivery_addr TEXT :=
        pg_catalog.btrim(COALESCE(p_delivery_address, ''));

    v_meetup_loc TEXT :=
        pg_catalog.btrim(COALESCE(p_meetup_location, ''));

    v_meetup_sched TEXT :=
        pg_catalog.btrim(COALESCE(p_meetup_schedule, ''));

    v_order_id UUID;
    v_order_number TEXT;

    v_subtotal NUMERIC(10, 2) := 0;
    v_delivery_fee NUMERIC(10, 2) := NULL;
    v_delivery_fee_pending BOOLEAN := FALSE;
    v_total NUMERIC(10, 2) := 0;

    v_item JSONB;
    v_product public.products%ROWTYPE;

    v_product_id TEXT;
    v_selected_size TEXT;
    v_quantity_text TEXT;
    v_qty INTEGER;

    v_unit_price NUMERIC(10, 2);
    v_line_total NUMERIC(10, 2);
    v_first_image TEXT;

    v_items_out JSONB := '[]'::JSONB;

    v_gcash_enabled BOOLEAN := FALSE;
    v_settings_delivery JSONB;
    v_settings_meetup JSONB;

    v_fee_json JSONB;
    v_fee_type TEXT;
    v_fee_text TEXT;
    v_location_valid BOOLEAN := FALSE;

    v_first_name TEXT;
    v_last_name TEXT;

    v_seen_qty JSONB := '{}'::JSONB;
    v_running_qty INTEGER;

    v_now TIMESTAMPTZ := pg_catalog.now();
    v_attempts INTEGER := 0;

BEGIN

    -- ------------------------------------------------------------------------
    -- 9.1 AUTHENTICATION AND VERIFIED EMAIL
    -- ------------------------------------------------------------------------

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION
            'Authentication required before placing an order.'
            USING ERRCODE = '42501';
    END IF;

    SELECT
        u.email,
        u.email_confirmed_at
    INTO
        v_auth_email,
        v_email_confirmed_at
    FROM auth.users AS u
    WHERE u.id = v_user_id;

    IF v_auth_email IS NULL THEN
        RAISE EXCEPTION 'Authenticated account not found.'
            USING ERRCODE = '42501';
    END IF;

    IF v_email_confirmed_at IS NULL THEN
        RAISE EXCEPTION
            'Please verify your email address before submitting an order.'
            USING ERRCODE = '42501';
    END IF;


    -- ------------------------------------------------------------------------
    -- 9.2 CUSTOMER DETAILS
    -- ------------------------------------------------------------------------

    IF pg_catalog.length(v_clean_name) < 2 THEN
        RAISE EXCEPTION 'Please provide a valid full name.';
    END IF;

    IF v_clean_phone !~ '^(09|\+?639)\d{9}$' THEN
        RAISE EXCEPTION
            'Please provide a valid Philippine mobile number (e.g. 09171234567).';
    END IF;

    IF v_method NOT IN ('meetup', 'delivery', 'pickup') THEN
        RAISE EXCEPTION 'Invalid fulfillment method.';
    END IF;

    IF v_method = 'delivery' THEN

        IF pg_catalog.length(v_delivery_brgy) < 2
           OR pg_catalog.length(v_delivery_addr) < 8 THEN

            RAISE EXCEPTION
                'Complete Bay, Laguna barangay and delivery address are required.';

        END IF;

    ELSIF v_method = 'meetup' THEN

        IF pg_catalog.length(v_meetup_loc) < 2 THEN
            RAISE EXCEPTION
                'Please select a meetup location.';
        END IF;

    END IF;

    IF v_pay_method NOT IN (
        'gcash',
        'cash_meetup',
        'cash_delivery',
        'cash_pickup'
    ) THEN
        RAISE EXCEPTION 'Invalid payment method.';
    END IF;


    -- ------------------------------------------------------------------------
    -- 9.3 CART VALIDATION
    -- ------------------------------------------------------------------------

    IF p_items IS NULL THEN
        RAISE EXCEPTION 'Your cart is empty.';
    END IF;

    IF pg_catalog.jsonb_typeof(p_items) <> 'array' THEN
        RAISE EXCEPTION 'Invalid cart format.';
    END IF;

    IF pg_catalog.jsonb_array_length(p_items) = 0 THEN
        RAISE EXCEPTION 'Your cart is empty.';
    END IF;

    IF pg_catalog.jsonb_array_length(p_items) > 30 THEN
        RAISE EXCEPTION 'Too many line items in a single order.';
    END IF;


    -- ------------------------------------------------------------------------
    -- 9.4 TRUSTED STORE FULFILLMENT SETTINGS
    -- ------------------------------------------------------------------------

    SELECT
        s.gcash_enabled,
        s.delivery_config,
        s.meetup_config
    INTO
        v_gcash_enabled,
        v_settings_delivery,
        v_settings_meetup
    FROM public.store_settings AS s
    WHERE s.id = 'default';

    IF NOT FOUND THEN
        RAISE EXCEPTION
            'Store settings are not configured. Please contact the store.';
    END IF;


    -- Validate GCash availability against public.store_settings.

    IF v_pay_method = 'gcash'
       AND COALESCE(v_gcash_enabled, FALSE) IS DISTINCT FROM TRUE THEN

        RAISE EXCEPTION
            'GCash checkout is currently arranged via Messenger only.';

    END IF;


    -- DELIVERY:
    -- Requires enabled=true, valid payment method, and configured barangay.
    -- A JSON null or missing fee means confirmation through Messenger.
    -- A non-null fee must be a valid non-negative numeric amount.

    IF v_method = 'delivery' THEN

        IF COALESCE(
            v_settings_delivery -> 'enabled',
            'false'::JSONB
        ) IS DISTINCT FROM 'true'::JSONB THEN

            RAISE EXCEPTION 'Delivery is currently unavailable.';

        END IF;

        IF v_pay_method NOT IN ('cash_delivery', 'gcash') THEN
            RAISE EXCEPTION
                'Selected payment method is not valid for local delivery.';
        END IF;

        IF v_pay_method = 'cash_delivery'
           AND COALESCE(
               v_settings_delivery -> 'cashOnDeliveryEnabled',
               'false'::JSONB
           ) IS DISTINCT FROM 'true'::JSONB THEN

            RAISE EXCEPTION 'Cash on Delivery is currently unavailable.';

        END IF;

        IF pg_catalog.jsonb_typeof(
               v_settings_delivery -> 'deliveryMunicipalities'
           ) = 'array'
           AND pg_catalog.jsonb_array_length(
               v_settings_delivery -> 'deliveryMunicipalities'
           ) > 0 THEN

            SELECT EXISTS (
                SELECT 1
                FROM pg_catalog.jsonb_array_elements_text(
                    v_settings_delivery -> 'deliveryMunicipalities'
                ) AS brgy(val)
                WHERE pg_catalog.lower(pg_catalog.btrim(brgy.val))
                      = pg_catalog.lower(v_delivery_brgy)
            )
            INTO v_location_valid;

            IF NOT v_location_valid THEN
                RAISE EXCEPTION
                    'Selected barangay is outside our Bay, Laguna delivery area.';
            END IF;

        END IF;

        v_fee_json := v_settings_delivery -> 'fee';
        v_fee_type := pg_catalog.jsonb_typeof(v_fee_json);

        IF v_fee_json IS NULL
           OR v_fee_type = 'null' THEN

            v_delivery_fee := NULL;
            v_delivery_fee_pending := TRUE;

        ELSIF v_fee_type IN ('number', 'string') THEN

            v_fee_text := pg_catalog.btrim(v_settings_delivery ->> 'fee');

            IF v_fee_text !~ '^\d+(\.\d{1,2})?$' THEN

                RAISE EXCEPTION
                    'Invalid configured delivery fee.';

            END IF;

            v_delivery_fee :=
                v_fee_text::NUMERIC(10, 2);

            v_delivery_fee_pending := FALSE;

        ELSE

            RAISE EXCEPTION
                'Invalid configured delivery fee.';

        END IF;


    -- MEETUP:
    -- Requires enabled=true, valid payment method, and configured location.
    -- The configured fee is used. If omitted or null, the default is zero.

    ELSIF v_method = 'meetup' THEN

        IF COALESCE(
            v_settings_meetup -> 'enabled',
            'false'::JSONB
        ) IS DISTINCT FROM 'true'::JSONB THEN

            RAISE EXCEPTION 'Meetup is currently unavailable.';

        END IF;

        IF v_pay_method NOT IN ('cash_meetup', 'gcash') THEN
            RAISE EXCEPTION
                'Selected payment method is not valid for local meetup.';
        END IF;

        IF v_pay_method = 'cash_meetup'
           AND COALESCE(
               v_settings_meetup -> 'cashEnabled',
               'false'::JSONB
           ) IS DISTINCT FROM 'true'::JSONB THEN

            RAISE EXCEPTION 'Cash upon Meet-up is currently unavailable.';

        END IF;

        IF pg_catalog.jsonb_typeof(
               v_settings_meetup -> 'municipalities'
           ) = 'array'
           AND pg_catalog.jsonb_array_length(
               v_settings_meetup -> 'municipalities'
           ) > 0 THEN

            SELECT EXISTS (
                SELECT 1
                FROM pg_catalog.jsonb_array_elements(
                    v_settings_meetup -> 'municipalities'
                ) AS mun(obj),
                pg_catalog.jsonb_array_elements(
                    CASE
                        WHEN pg_catalog.jsonb_typeof(mun.obj -> 'locations') = 'array'
                            THEN mun.obj -> 'locations'
                        ELSE '[]'::JSONB
                    END
                ) AS loc(obj)
                WHERE COALESCE(mun.obj -> 'enabled', 'false'::JSONB) = 'true'::JSONB
                  AND COALESCE(loc.obj -> 'available', 'false'::JSONB) = 'true'::JSONB
                  AND pg_catalog.btrim(COALESCE(loc.obj ->> 'name', '')) <> ''
                  AND pg_catalog.strpos(
    pg_catalog.lower(v_meetup_loc),
    pg_catalog.lower(pg_catalog.btrim(loc.obj ->> 'name'))
) > 0
            )
            INTO v_location_valid;

            IF NOT v_location_valid THEN
                RAISE EXCEPTION
                    'Selected meetup location is currently unavailable.';
            END IF;

        END IF;

        v_fee_json := v_settings_meetup -> 'fee';
        v_fee_type := pg_catalog.jsonb_typeof(v_fee_json);

        IF v_fee_json IS NULL
           OR v_fee_type = 'null' THEN

            v_delivery_fee := 0;

        ELSIF v_fee_type IN ('number', 'string') THEN

            v_fee_text := pg_catalog.btrim(v_settings_meetup ->> 'fee');

            IF v_fee_text !~ '^\d+(\.\d{1,2})?$' THEN

                RAISE EXCEPTION
                    'Invalid configured meetup fee.';

            END IF;

            v_delivery_fee :=
                v_fee_text::NUMERIC(10, 2);

        ELSE

            RAISE EXCEPTION
                'Invalid configured meetup fee.';

        END IF;

        v_delivery_fee_pending := FALSE;


    ELSE

        -- Pickup is disabled in the current Bay, Laguna store configuration.
        RAISE EXCEPTION 'Pickup fulfillment is currently unavailable.';

    END IF;


    -- ------------------------------------------------------------------------
    -- 9.5 TRUSTED PRODUCT AND STOCK VALIDATION
    -- ------------------------------------------------------------------------

    FOR v_item IN
        SELECT value
        FROM pg_catalog.jsonb_array_elements(p_items) AS item(value)
    LOOP

        IF pg_catalog.jsonb_typeof(v_item) <> 'object' THEN
            RAISE EXCEPTION 'Invalid item in cart.';
        END IF;

        v_product_id :=
            pg_catalog.btrim(
                COALESCE(v_item ->> 'product_id', '')
            );

        v_selected_size :=
            pg_catalog.btrim(
                COALESCE(v_item ->> 'selected_size', '')
            );

        v_quantity_text :=
            COALESCE(v_item ->> 'quantity', '');

        IF v_product_id = '' THEN
            RAISE EXCEPTION 'Invalid product in cart.';
        END IF;

        IF v_quantity_text !~ '^\d+$' THEN
            RAISE EXCEPTION
                'Invalid quantity for product %.',
                v_product_id;
        END IF;

        v_qty := v_quantity_text::INTEGER;

        IF v_qty < 1 OR v_qty > 20 THEN
            RAISE EXCEPTION
                'Quantity must be between 1 and 20 per item.';
        END IF;


        SELECT pr.*
        INTO v_product
        FROM public.products AS pr
        WHERE pr.id = v_product_id
          AND pr.is_published = TRUE;

        IF NOT FOUND THEN
            RAISE EXCEPTION
                'Product % is no longer available.',
                v_product_id;
        END IF;

        IF v_product.availability <> 'available' THEN
            RAISE EXCEPTION
                'Product "%" is currently unavailable or sold out.',
                v_product.name;
        END IF;


        -- Validate total requested quantity for duplicate product entries.

        v_running_qty :=
            COALESCE(
                (v_seen_qty ->> v_product_id)::INTEGER,
                0
            ) + v_qty;

        IF v_product.stock_quantity IS NOT NULL
           AND v_running_qty > v_product.stock_quantity THEN

            RAISE EXCEPTION
                'Insufficient stock for "%". Available: %.',
                v_product.name,
                v_product.stock_quantity;

        END IF;

        v_seen_qty := pg_catalog.jsonb_set(
            v_seen_qty,
            ARRAY[v_product_id],
            pg_catalog.to_jsonb(v_running_qty),
            TRUE
        );


        -- Validate selected size.

        IF pg_catalog.array_length(v_product.available_sizes, 1) > 0 THEN

            IF v_selected_size = ''
               OR NOT (
                   v_selected_size = ANY(v_product.available_sizes)
               ) THEN

                RAISE EXCEPTION
                    'Selected size "%" is not available for "%".',
                    v_selected_size,
                    v_product.name;

            END IF;

        ELSIF v_selected_size = '' THEN

            v_selected_size := 'Confirm via Messenger';

        END IF;


        -- Every ordered product must have an actual selling price.

        v_unit_price := v_product.price;

        IF v_unit_price IS NULL THEN
            RAISE EXCEPTION
                'Product "%" does not have a selling price yet.',
                v_product.name;
        END IF;

        v_line_total :=
            (v_unit_price * v_qty)::NUMERIC(10, 2);

        v_subtotal :=
            v_subtotal + v_line_total;

        v_first_image :=
            COALESCE(v_product.images[1], '');


        v_items_out :=
            v_items_out || pg_catalog.jsonb_build_array(
                pg_catalog.jsonb_build_object(
                    'product_id', v_product.id,
                    'product_name_snapshot', v_product.name,
                    'product_image_snapshot', v_first_image,
                    'product_category_snapshot', v_product.category,
                    'selected_size', v_selected_size,
                    'quantity', v_qty,
                    'unit_price', v_unit_price,
                    'line_total', v_line_total
                )
            );

    END LOOP;


    -- ------------------------------------------------------------------------
    -- 9.6 TOTAL CALCULATION
    -- ------------------------------------------------------------------------

    -- If delivery fee is pending, total is only a provisional subtotal.
    -- The receipt must NOT call it the final payable amount.

    v_total :=
        v_subtotal + COALESCE(v_delivery_fee, 0);


    -- ------------------------------------------------------------------------
    -- 9.7 UNIQUE ORDER REFERENCE
    -- ------------------------------------------------------------------------

    LOOP

        v_attempts := v_attempts + 1;

        v_order_number :=
            'MT-'
            || pg_catalog.to_char(
                v_now AT TIME ZONE 'Asia/Manila',
                'YYYYMMDD'
            )
            || '-'
            || pg_catalog.upper(
                pg_catalog.substr(
                    pg_catalog.replace(
                        pg_catalog.gen_random_uuid()::TEXT,
                        '-',
                        ''
                    ),
                    1,
                    6
                )
            );

        EXIT WHEN NOT EXISTS (
            SELECT 1
            FROM public.orders AS existing_order
            WHERE existing_order.order_number = v_order_number
        );

        IF v_attempts > 10 THEN
            RAISE EXCEPTION
                'Unable to generate a unique order number. Please try again.';
        END IF;

    END LOOP;


    -- ------------------------------------------------------------------------
    -- 9.8 INSERT ORDER
    -- ------------------------------------------------------------------------

    -- Initial statuses are fixed by the database, not the customer browser.

    INSERT INTO public.orders (
        order_number,
        user_id,
        customer_name,
        customer_email,
        customer_phone,
        customer_notes,
        fulfillment_method,
        delivery_barangay,
        delivery_address,
        meetup_location,
        meetup_schedule,
        payment_method,
        subtotal,
        delivery_fee,
        delivery_fee_pending,
        total,
        has_unpriced_items,
        order_status,
        payment_status
    )
    VALUES (
        v_order_number,
        v_user_id,
        v_clean_name,
        v_auth_email,
        v_clean_phone,
        v_clean_notes,
        v_method,

        CASE
            WHEN v_method = 'delivery'
            THEN v_delivery_brgy
            ELSE ''
        END,

        CASE
            WHEN v_method = 'delivery'
            THEN v_delivery_addr
            ELSE ''
        END,

        CASE
            WHEN v_method = 'meetup'
            THEN v_meetup_loc
            ELSE ''
        END,

        CASE
            WHEN v_method = 'meetup'
            THEN v_meetup_sched
            ELSE ''
        END,

        v_pay_method,
        v_subtotal,
        v_delivery_fee,
        v_delivery_fee_pending,
        v_total,
        FALSE,
        'pending_confirmation',
        'unpaid'
    )
    RETURNING id INTO v_order_id;


    -- ------------------------------------------------------------------------
    -- 9.9 INSERT IMMUTABLE ORDER ITEM SNAPSHOTS
    -- ------------------------------------------------------------------------

    INSERT INTO public.order_items (
        order_id,
        product_id,
        product_name_snapshot,
        product_image_snapshot,
        product_category_snapshot,
        selected_size,
        quantity,
        unit_price,
        line_total
    )
    SELECT
        v_order_id,
        item_snapshot.product_id,
        item_snapshot.product_name_snapshot,
        item_snapshot.product_image_snapshot,
        item_snapshot.product_category_snapshot,
        item_snapshot.selected_size,
        item_snapshot.quantity,
        item_snapshot.unit_price,
        item_snapshot.line_total
    FROM pg_catalog.jsonb_to_recordset(v_items_out)
    AS item_snapshot(
        product_id TEXT,
        product_name_snapshot TEXT,
        product_image_snapshot TEXT,
        product_category_snapshot TEXT,
        selected_size TEXT,
        quantity INTEGER,
        unit_price NUMERIC(10, 2),
        line_total NUMERIC(10, 2)
    );


    -- ------------------------------------------------------------------------
    -- 9.10 UPDATE MINIMAL CUSTOMER PROFILE
    -- ------------------------------------------------------------------------

    v_first_name :=
        pg_catalog.split_part(v_clean_name, ' ', 1);

    v_last_name :=
        pg_catalog.btrim(
            pg_catalog.substr(
                v_clean_name,
                pg_catalog.length(v_first_name) + 1
            )
        );

    INSERT INTO public.customer_profiles (
        id,
        first_name,
        last_name,
        phone
    )
    VALUES (
        v_user_id,
        v_first_name,
        v_last_name,
        v_clean_phone
    )
    ON CONFLICT (id) DO UPDATE
    SET
        phone = EXCLUDED.phone,

        first_name = CASE
            WHEN public.customer_profiles.first_name = ''
            THEN EXCLUDED.first_name
            ELSE public.customer_profiles.first_name
        END,

        last_name = CASE
            WHEN public.customer_profiles.last_name = ''
            THEN EXCLUDED.last_name
            ELSE public.customer_profiles.last_name
        END;


    -- ------------------------------------------------------------------------
    -- 9.11 RETURN TRUSTED RECEIPT DATA
    -- ------------------------------------------------------------------------

    RETURN pg_catalog.jsonb_build_object(
        'id', v_order_id,
        'order_number', v_order_number,
        'user_id', v_user_id,

        'customer_name', v_clean_name,
        'customer_email', v_auth_email,
        'customer_phone', v_clean_phone,
        'customer_notes', v_clean_notes,

        'fulfillment_method', v_method,

        'delivery_barangay',
            CASE
                WHEN v_method = 'delivery'
                THEN v_delivery_brgy
                ELSE ''
            END,

        'delivery_address',
            CASE
                WHEN v_method = 'delivery'
                THEN v_delivery_addr
                ELSE ''
            END,

        'meetup_location',
            CASE
                WHEN v_method = 'meetup'
                THEN v_meetup_loc
                ELSE ''
            END,

        'meetup_schedule',
            CASE
                WHEN v_method = 'meetup'
                THEN v_meetup_sched
                ELSE ''
            END,

        'payment_method', v_pay_method,

        'subtotal', v_subtotal,
        'delivery_fee', v_delivery_fee,
        'delivery_fee_pending', v_delivery_fee_pending,

        'total', v_total,
        'total_is_provisional', v_delivery_fee_pending,

        'has_unpriced_items', FALSE,

        'order_status', 'pending_confirmation',
        'payment_status', 'unpaid',

        'created_at', v_now,
        'items', v_items_out
    );

END;
$$;


-- ============================================================================
-- 10. RESTRICT ORDER RPC EXECUTION
-- ============================================================================

REVOKE ALL ON FUNCTION public.create_verified_order(
    TEXT,
    TEXT,
    TEXT,
    TEXT,
    TEXT,
    TEXT,
    TEXT,
    TEXT,
    TEXT,
    JSONB
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_verified_order(
    TEXT,
    TEXT,
    TEXT,
    TEXT,
    TEXT,
    TEXT,
    TEXT,
    TEXT,
    TEXT,
    JSONB
) TO authenticated;


-- ============================================================================
-- END OF MOUNTAIN THRIFTS 2.1 MIGRATION 003
-- ============================================================================
