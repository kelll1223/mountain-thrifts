# Mountain Thrifts 2.0 — Supabase Setup Guide

This guide connects your static Mountain Thrifts storefront to **Supabase** for:
- Shared PostgreSQL product catalog (`public.products`) & public store settings (`public.store_settings`)
- Private Owner Admin authentication (**Supabase Auth** + `public.admin_users` allowlist + RLS)
- Shared product image uploads (**Supabase Storage** bucket `product-images`)
- Live cross-device storefront updates (**Supabase Realtime**)

> **Security Rule:** NEVER place a `service_role` key or `sb_secret_` key in frontend code, GitHub, or Vercel public config. Only use the **Project URL** and **Publishable (`anon` / `sb_publishable_...`) key** in the browser.

---

## Step 1 — Create Your Supabase Project
1. Sign in at [supabase.com](https://supabase.com) and click **New project**.
2. Name it `mountain-thrifts`, pick the closest region (e.g., **Singapore**), set a strong database password (store it in your password manager), and wait for provisioning.

## Step 2 — Run Database & Storage SQL Files
Open **SQL Editor** in your Supabase Dashboard and run these files **in order**:
1. `supabase/migrations/001_initial_schema_and_rls.sql`
   - Creates `public.admin_users`, `public.products`, `public.store_settings`, `public.is_admin()`, explicit `GRANT`s, RLS policies, and Realtime publication.
2. `supabase/migrations/002_storage_product_images.sql`
   - Creates the public-read `product-images` bucket (5 MB limit, JPEG/PNG/WebP/AVIF) with admin-only upload/update/delete policies.
3. `supabase/seed/001_seed_initial_catalog.sql`
   - Seeds your 26 existing products (`shirt-001`–`shirt-006`, `shorts-001`–`shorts-020`) and Bay, Laguna store settings idempotently (`ON CONFLICT DO NOTHING`).

## Step 3 — Disable Public Signups & Create Your Admin Account
1. Go to **Authentication → Sign In / Providers → Email**:
   - Ensure **Allow new users to sign up** is turned **OFF** (so nobody can register an account publicly).
2. Go to **Authentication → Users → Add user → Create new user**:
   - Enter your owner email and a strong password, check **Auto Confirm User**, and click **Create user**.
3. Copy the new user's **UUID** from the Users table.
4. Go to **SQL Editor** and add your UUID to the strict admin allowlist:
   ```sql
   insert into public.admin_users (user_id, email, role)
   values ('PASTE-YOUR-AUTH-USER-UUID-HERE', 'your-email@example.com', 'owner')
   on conflict (user_id) do nothing;
   ```

## Step 4 — Get Your Project URL & Publishable Key
1. In your Supabase Dashboard, open **Project Settings → API** (or **Connect**).
2. Copy:
   - **Project URL** (looks like `https://xxxxxxxxxxxx.supabase.co`)
   - **Publishable Key** (`sb_publishable_...` or legacy `anon` public key — **NOT** `service_role` / `sb_secret_...`)
3. Paste them into `js/config.js`:
   ```js
   supabase: {
     url: "https://xxxxxxxxxxxx.supabase.co",
     publishableKey: "YOUR_PUBLISHABLE_KEY",
     storageBucket: "product-images"
   }
   ```

## Step 5 — Verify Row Level Security (RLS)
Open **SQL Editor** and run `supabase/tests/rls_security_verification.sql`.
Confirm that:
- `rls` is enabled on `admin_users`, `products`, and `store_settings`.
- Anonymous visitors can read published products & settings, and **cannot** insert, update, delete, or read `admin_users`.
- Non-admin authenticated users get `is_admin() = false` and **cannot** write to `products` or `store_settings`.

## Step 6 — Migrate Existing Local Browser Overrides (Optional)
If you previously saved prices/stocks/settings in the old localStorage Admin (`mountain_thrifts_admin_products_v2` / `mountain_thrifts_admin_config_v1`):
1. Open `/admin.html` in the **same browser** where you made those local edits.
2. Sign in with your Supabase Admin email & password.
3. Open **Account & Migration**, download a local JSON backup, review counts/conflicts, check the confirmation box, and run the one-time import to Supabase.

## Step 7 — Vercel Notes
- Because Mountain Thrifts is a pure static HTML/CSS/JS site (no build step), Vercel serves `js/config.js` directly to browsers. Your **Project URL** and **Publishable Key** are intentionally public and protected by Supabase RLS.
- Never add `SUPABASE_SERVICE_ROLE_KEY` to `js/config.js` or any file inside the repo.
- `vercel.json` already adds `X-Robots-Tag: noindex, nofollow` on `/admin(.*)` to keep your private admin URL out of search engines.
- In Supabase **Authentication → URL Configuration**, add `https://mountain-thrifts.vercel.app` to **Site URL** and **Redirect URLs**.

---

## Mountain Thrifts 2.1 — Customer Checkout Authentication & Verified Orders

### 1. Migration Execution Order
Run SQL files in **Supabase Dashboard → SQL Editor** strictly in this order (never skip ahead):
1. `supabase/migrations/001_initial_schema_and_rls.sql` *(already applied in 2.0)*
2. `supabase/migrations/002_storage_product_images.sql` *(already applied in 2.0)*
3. `supabase/seed/001_seed_initial_catalog.sql` *(already applied in 2.0)*
4. **FIRST (2.1):** `supabase/migrations/003_customer_checkout_auth.sql`
   - Adds `public.customer_profiles`, `public.orders` (with `delivery_fee_pending BOOLEAN NOT NULL DEFAULT FALSE`), `public.order_items`, least-privilege `GRANT`s, RLS policies, and `public.create_verified_order(...)`.
   - Enforces actual Bay, Laguna `store_settings` (delivery `enabled`, `cashOnDeliveryEnabled`, 15 barangays, nullable fee → `delivery_fee_pending = TRUE`; meetup `enabled`, `cashEnabled`, `₱0.00` fee; pickup disabled; `gcash_enabled`).
   - Safe re-run guards (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, compatibility `UPDATE`) preserve any existing rows.
   - Keeps `public.admin_users`, `public.is_admin()`, `public.products`, and `public.store_settings` untouched.
5. **SECOND (2.1):** `supabase/tests/rls_customer_checkout_verification.sql`
   - Verify RLS is enabled on all 6 tables, `anon` is blocked, non-admin customers cannot escalate, update orders/products, or read foreign customer data.
   - Optionally uncomment Section 5 with a verified test user UUID and priced product ID inside `BEGIN ... ROLLBACK` to test fee/fulfillment/pricing rules without leaving test orders behind.

### 2. Enable Public Customer Signups (ONLY After Steps 4 & 5 Pass)
Go to **Authentication → Sign In / Providers → Email**:
- Turn **Allow new users to sign up** → **ON**
- Keep **Confirm email** → **ON** (required; `create_verified_order()` rejects unverified accounts)
- Keep **Secure email change** → **ON**
- Review **Authentication → Rate Limits & Bot Protection** (adjust signup/email limits; optionally configure Cloudflare Turnstile CAPTCHA).

> **Admin Isolation Check:** Confirm your owner UUID remains the sole entry in `public.admin_users`. New customers are NEVER inserted into `public.admin_users` and always get `public.is_admin() = false`.

### 3. Custom SMTP Setup (Required for Reliable Public Email Verification)
Supabase's built-in email sender is strictly rate-limited and intended only for initial development. Before opening public signups:
1. Choose a transactional email provider (e.g., **Resend**, **Brevo**, **Postmark**, or **SendGrid**) and verify your sending domain (SPF & DKIM DNS records).
2. In Supabase Dashboard, go to **Project Settings → Authentication → SMTP Settings**.
3. Enable **Custom SMTP** and enter your provider's Host, Port (typically `587` or `465`), Sender Email, Sender Name (`Mountain Thrifts`), Username, and API/SMTP Password.
4. **Never** commit SMTP credentials or paste passwords into frontend JavaScript, GitHub, or chat.

### 4. Authentication Redirect URLs
Go to **Authentication → URL Configuration**:
- **Site URL:** `https://mountain-thrifts.vercel.app`
- **Redirect URLs:** add all of:
  - `https://mountain-thrifts.vercel.app`
  - `https://mountain-thrifts.vercel.app/**`
  - `http://localhost:8080`
  - `http://localhost:8080/**`

### 5. Local Testing Server
From the project root:
```bash
python -m http.server 8080
```
Open:
- Customer storefront: `http://localhost:8080/`
- Private Owner Admin: `http://localhost:8080/admin.html`

### 6. Customer Signup & Order Receipt Testing Checklist
1. Open `/` without signing in; browse categories and add a priced, available item to cart.
2. Click **Proceed to Checkout** → verify customer Sign In / Create Account screen appears (zero admin links) and cart count is preserved.
3. Register a test customer account (8+ chars, letters + numbers) → verify email verification screen appears.
4. Click the confirmation link in the test inbox → sign in → confirm checkout resumes with cart intact.
5. Submit a **Delivery** order (Bay, Laguna barangay, `fee: null`) → confirm receipt shows `ORDER RECEIPT / ORDER CONFIRMATION`, `NOT PROOF OF PAYMENT`, `Delivery fee: To be confirmed via Messenger`, `Final payable amount: To be confirmed by Mountain Thrifts`, and the provisional notice.
6. Submit a **Meet-up** order (`Bay, Laguna Public Meet-up Point`, `fee: 0`) → confirm receipt shows `₱0.00 (Meet-up)` and calculated total.
7. Delete any real test orders created outside `ROLLBACK` before announcing launch.

### 7. Rollback & Backup Considerations
- Production `main` stays at commit **`1ec8092`** (Mountain Thrifts 2.0) until you approve merging `feature/customer-checkout-auth`.
- Pre-Supabase backup branch **`backup/pre-supabase-2.0`** stays intact at commit **`f966466`**.
- Migration `003` is **additive and non-destructive** — it does not drop, truncate, or modify `products`, `store_settings`, or `admin_users`. If you need to pause customer signups quickly, toggle **Allow new users to sign up → OFF** in Supabase Dashboard without losing any data.
