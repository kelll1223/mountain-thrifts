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

  function isEmailVerified(user) {
    return Boolean(user && user.email_confirmed_at);
  }

  async function signUpCustomer({ firstName, lastName, email, password, redirectTo }) {
    const client = getClientOrThrow();
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanFirst = String(firstName || "").trim();
    const cleanLast = String(lastName || "").trim();

    const { data, error } = await client.auth.signUp({
      email: cleanEmail,
      password: String(password || ""),
      options: {
        emailRedirectTo: redirectTo || window.location.origin + window.location.pathname,
        data: {
          first_name: cleanFirst,
          last_name: cleanLast
        }
      }
    });

    if (error) {
      return { user: null, session: null, alreadyExists: false, error: error.message || "Sign-up failed." };
    }

    // Supabase returns an empty identities array when email confirmation is ON and the email already exists
    const identities = data?.user?.identities;
    if (Array.isArray(identities) && identities.length === 0) {
      return {
        user: null,
        session: null,
        alreadyExists: true,
        error: "An account with this email is already registered. Please sign in or reset your password."
      };
    }

    return {
      user: data?.user || null,
      session: data?.session || null,
      alreadyExists: false,
      error: null
    };
  }

  async function resendVerificationEmail(email, redirectTo) {
    const client = getClientOrThrow();
    const { error } = await client.auth.resend({
      type: "signup",
      email: String(email || "").trim().toLowerCase(),
      options: {
        emailRedirectTo: redirectTo || window.location.origin + window.location.pathname
      }
    });
    return { error: error ? error.message : null };
  }

  async function sendPasswordReset(email, redirectTo) {
    const client = getClientOrThrow();
    const { error } = await client.auth.resetPasswordForEmail(
      String(email || "").trim().toLowerCase(),
      {
        redirectTo: redirectTo || window.location.origin + window.location.pathname
      }
    );
    return { error: error ? error.message : null };
  }

  async function updatePassword(newPassword) {
    const client = getClientOrThrow();
    const { data, error } = await client.auth.updateUser({
      password: String(newPassword || "")
    });
    return { user: data?.user || null, error: error ? error.message : null };
  }

  async function refreshUser() {
    const client = window.SupabaseClient?.getClient();
    if (!client) return null;
    try {
      await client.auth.refreshSession();
    } catch {}
    const { data, error } = await client.auth.getUser();
    if (error) return null;
    return data?.user || null;
  }

  async function getCustomerProfile() {
    const client = window.SupabaseClient?.getClient();
    if (!client) return null;
    const user = await getUser();
    if (!user) return null;
    const { data, error } = await client
      .from("customer_profiles")
      .select("id, first_name, last_name, phone, created_at, updated_at")
      .eq("id", user.id)
      .maybeSingle();
    if (error) return null;
    return data || null;
  }

  async function upsertCustomerProfile({ firstName, lastName, phone }) {
    const client = getClientOrThrow();
    const user = await getUser();
    if (!user) throw new Error("Not signed in.");
    const { data, error } = await client
      .from("customer_profiles")
      .upsert(
        {
          id: user.id,
          first_name: String(firstName || "").trim(),
          last_name: String(lastName || "").trim(),
          phone: String(phone || "").trim()
        },
        { onConflict: "id" }
      )
      .select()
      .single();
    if (error) throw new Error(error.message || "Unable to save profile.");
    return data;
  }

  async function createVerifiedOrder(payload) {
    const client = getClientOrThrow();
    const { data, error } = await client.rpc("create_verified_order", {
      p_customer_name: payload.customerName,
      p_customer_phone: payload.customerPhone,
      p_customer_notes: payload.customerNotes || "",
      p_fulfillment_method: payload.fulfillmentMethod,
      p_delivery_barangay: payload.deliveryBarangay || "",
      p_delivery_address: payload.deliveryAddress || "",
      p_meetup_location: payload.meetupLocation || "",
      p_meetup_schedule: payload.meetupSchedule || "",
      p_payment_method: payload.paymentMethod,
      p_items: payload.items
    });
    if (error) {
      throw new Error(error.message || "Order could not be placed. Please try again.");
    }
    return data;
  }

  return {
    signIn,
    signOut,
    getSession,
    getUser,
    refreshUser,
    isEmailVerified,
    signUpCustomer,
    resendVerificationEmail,
    sendPasswordReset,
    updatePassword,
    getCustomerProfile,
    upsertCustomerProfile,
    createVerifiedOrder,
    verifyAdminAccess,
    onAuthStateChange
  };
})();
