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
