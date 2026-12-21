/**
 * ============================================================================
 * MOUNTAIN THRIFTS 2.0 — SUPABASE AUTHENTICATION & ADMIN AUTHORIZATION
 * ============================================================================
 * Authentication alone does NOT grant admin access. Every admin session is
 * independently verified against public.admin_users and public.is_admin().
 */

window.SupabaseAuth = (function () {
  function getClientOrThrow() {
    const client = window.SupabaseClient?.getClient();
    if (!client) {
      throw new Error(
        window.SupabaseClient?.getConfigStatus().reason ||
          "Supabase is not configured yet."
      );
    }
    return client;
  }

  async function signIn(email, password) {
    const client = getClientOrThrow();
    const { data, error } = await client.auth.signInWithPassword({
      email: String(email || "").trim(),
      password: String(password || "")
    });
    if (error) {
      return { user: null, session: null, error: error.message || "Sign-in failed." };
    }
    return { user: data.user, session: data.session, error: null };
  }

  async function signOut() {
    const client = window.SupabaseClient?.getClient();
    if (!client) return { error: null };
    const { error } = await client.auth.signOut();
    return { error: error ? error.message : null };
  }

  async function getSession() {
    const client = window.SupabaseClient?.getClient();
    if (!client) return null;
    const { data, error } = await client.auth.getSession();
    if (error) return null;
    return data?.session || null;
  }

  async function getUser() {
    const client = window.SupabaseClient?.getClient();
    if (!client) return null;
    const { data, error } = await client.auth.getUser();
    if (error) return null;
    return data?.user || null;
  }

  async function verifyAdminAccess() {
    const client = window.SupabaseClient?.getClient();
    if (!client) {
      return {
        authorized: false,
        user: null,
        role: null,
        reason: "Supabase is not configured."
      };
    }

    const session = await getSession();
    if (!session || !session.user) {
      return {
        authorized: false,
        user: null,
        role: null,
        reason: "No active session."
      };
    }

    const user = session.user;

    // 1. Check RPC public.is_admin()
    let rpcAllowed = false;
    try {
      const { data: isAdm, error: rpcErr } = await client.rpc("is_admin");
      if (!rpcErr && isAdm === true) {
        rpcAllowed = true;
      }
    } catch {}

    // 2. Fetch own admin_users row for role display
    let role = null;
    let rowFound = false;
    try {
      const { data: row, error: rowErr } = await client
        .from("admin_users")
        .select("user_id, email, role")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!rowErr && row && row.user_id === user.id) {
        rowFound = true;
        role = row.role || "admin";
      }
    } catch {}

    if (!rpcAllowed && !rowFound) {
      return {
        authorized: false,
        user,
        role: null,
        reason: "This account is signed in, but is not authorized in public.admin_users."
      };
    }

    return {
      authorized: true,
      user,
      role: role || "admin",
      reason: "ok"
    };
  }

  function onAuthStateChange(callback) {
    const client = window.SupabaseClient?.getClient();
    if (!client || typeof callback !== "function") {
      return { unsubscribe: () => {} };
    }
    const { data } = client.auth.onAuthStateChange((event, session) => {
      callback(event, session);
    });
    return {
      unsubscribe: () => data?.subscription?.unsubscribe()
    };
  }

  return {
    signIn,
    signOut,
    getSession,
    getUser,
    verifyAdminAccess,
    onAuthStateChange
  };
})();
