/**
 * ============================================================================
 * MOUNTAIN THRIFTS 2.0 — SUPABASE CLIENT INITIALIZER
 * ============================================================================
 * Reads Project URL and Publishable Key from window.__SUPABASE_ENV__ (optional
 * runtime override) or window.STORE_CONFIG.supabase.
 *
 * SECURITY GUARDRAIL:
 * - Only a public publishable key (`sb_publishable_...` or legacy `anon` JWT)
 *   is allowed in browser code.
 * - Any `service_role` JWT or `sb_secret_` key is explicitly rejected.
 */

window.SupabaseClient = (function () {
  let cachedClient = null;
  let lastError = null;

  function decodeJwtRole(token) {
    try {
      const parts = String(token || "").split(".");
      if (parts.length !== 3) return null;
      const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
      const json = atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, "="));
      const payload = JSON.parse(json);
      return payload?.role || null;
    } catch {
      return null;
    }
  }

  function getRawConfig() {
    const env = window.__SUPABASE_ENV__ || {};
    const cfg = window.STORE_CONFIG?.supabase || {};
    return {
      url: String(env.url || cfg.url || "").trim(),
      publishableKey: String(env.publishableKey || cfg.publishableKey || "").trim(),
      storageBucket: String(env.storageBucket || cfg.storageBucket || "product-images").trim()
    };
  }

  function getConfigStatus() {
    const { url, publishableKey, storageBucket } = getRawConfig();

    if (!url || !publishableKey) {
      return {
        configured: false,
        reason: "Supabase Project URL or Publishable Key is not set in js/config.js yet.",
        url,
        storageBucket
      };
    }

    if (
      /YOUR_SUPABASE/i.test(url) ||
      /YOUR_SUPABASE/i.test(publishableKey)
    ) {
      return {
        configured: false,
        reason: "Replace placeholder Supabase values in js/config.js with your real Project URL and Publishable Key.",
        url,
        storageBucket
      };
    }

    if (!/^https:\/\/[a-z0-9.-]+/i.test(url)) {
      return {
        configured: false,
        reason: "Supabase Project URL must start with https://",
        url,
        storageBucket
      };
    }

    // Refuse privileged keys in the browser under all circumstances
    if (/^sb_secret_/i.test(publishableKey) || decodeJwtRole(publishableKey) === "service_role") {
      return {
        configured: false,
        reason: "SECURITY BLOCK: A secret/service_role key was detected in browser config. Use only the public publishable (anon) key.",
        url,
        storageBucket
      };
    }

    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      return {
        configured: false,
        reason: "Supabase JavaScript SDK (supabase-js v2) failed to load.",
        url,
        storageBucket
      };
    }

    return {
      configured: true,
      reason: "ok",
      url,
      publishableKey,
      storageBucket
    };
  }

  function isConfigured() {
    return getConfigStatus().configured;
  }

  function getBucketName() {
    return getRawConfig().storageBucket || "product-images";
  }

  function getClient() {
    if (cachedClient) return cachedClient;
    const status = getConfigStatus();
    if (!status.configured) {
      lastError = status.reason;
      return null;
    }

    cachedClient = window.supabase.createClient(status.url, status.publishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: "mountain_thrifts_supabase_auth"
      }
    });
    lastError = null;
    return cachedClient;
  }

  function getLastError() {
    return lastError;
  }

  return {
    isConfigured,
    getConfigStatus,
    getClient,
    getBucketName,
    getLastError
  };
})();
