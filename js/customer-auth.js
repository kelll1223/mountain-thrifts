/**
 * ============================================================================
 * MOUNTAIN THRIFTS 2.1 — CUSTOMER AUTHENTICATION (SIGN IN / SIGN UP)
 * ============================================================================
 * Customer-only auth flow before checkout. Zero admin links, zero admin login,
 * zero public role selection. Preserves shopping cart across sign-in/sign-up.
 */

window.CustomerAuth = (function () {
  const RETURN_TO_KEY = "mt_post_auth_return";
  const RETURN_TO_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
  let currentSession = null;
  let currentUser = null;
  let currentProfile = null;

  let uiMode = "signin"; // "signin" | "signup" | "verify" | "forgot" | "reset"
  let pendingEmail = "";
  let authMessage = { type: "", text: "" }; // type: "error" | "success" | "info"
  let isBusy = false;
  let lastSubmitAt = 0;
  let resendCooldownUntil = 0;

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function isSignedIn() {
    return Boolean(currentSession && currentUser);
  }

  function isVerified() {
    return Boolean(window.SupabaseAuth?.isEmailVerified(currentUser));
  }

  function getRedirectUrl() {
    return `${window.location.origin}${window.location.pathname}`;
  }

  function setReturnTo(viewName) {
    try {
      if (viewName) {
        localStorage.setItem(
          RETURN_TO_KEY,
          JSON.stringify({ view: viewName, ts: Date.now() })
        );
      } else {
        localStorage.removeItem(RETURN_TO_KEY);
      }
    } catch {}
  }

  function consumeReturnTo() {
    try {
      const raw = localStorage.getItem(RETURN_TO_KEY);
      localStorage.removeItem(RETURN_TO_KEY);
      if (!raw) return "";
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.view !== "string") return "";
      if (Date.now() - (Number(parsed.ts) || 0) > RETURN_TO_TTL_MS) return "";
      return parsed.view;
    } catch {
      try { localStorage.removeItem(RETURN_TO_KEY); } catch {}
      return "";
    }
  }

  function getCustomerDisplayName() {
    const first =
      currentProfile?.first_name ||
      currentUser?.user_metadata?.first_name ||
      "";
    const last =
      currentProfile?.last_name ||
      currentUser?.user_metadata?.last_name ||
      "";
    const combined = `${first} ${last}`.trim();
    if (combined) return combined;
    if (currentUser?.email) return currentUser.email.split("@")[0];
    return "Account";
  }

  function renderHeaderCustomerArea() {
    const desktopEl = document.getElementById("header-customer-area");
    const mobileEl = document.getElementById("mobile-customer-area");

    if (desktopEl) {
      if (isSignedIn()) {
        const label = escapeHtml(
          currentProfile?.first_name ||
            currentUser?.user_metadata?.first_name ||
            currentUser?.email?.split("@")[0] ||
            "Account"
        );
        desktopEl.innerHTML = `
          <div class="header-account-group">
            <span class="header-account-chip" title="${escapeHtml(currentUser?.email || "")}">
              ${label}${isVerified() ? "" : " (Unverified)"}
            </span>
            <button type="button" class="header-account-signout" id="header-cust-signout-btn">Sign Out</button>
          </div>
        `;
        document.getElementById("header-cust-signout-btn")?.addEventListener("click", signOut);
      } else {
        desktopEl.innerHTML = `
          <button type="button" class="header-account-btn" id="header-cust-signin-btn">Sign In</button>
        `;
        document.getElementById("header-cust-signin-btn")?.addEventListener("click", () => {
          openAuth("signin", "");
        });
      }
    }

    if (mobileEl) {
      if (isSignedIn()) {
        mobileEl.innerHTML = `
          <div style="padding:0.75rem 1rem; border-top:1px solid var(--border-dark); margin-top:0.5rem;">
            <div style="font-size:0.8rem; color:var(--sage); margin-bottom:0.5rem;">
              Signed in as <strong style="color:var(--white);">${escapeHtml(currentUser?.email || "")}</strong>
            </div>
            <button type="button" class="btn btn--outline-light btn--sm btn--full" id="mobile-cust-signout-btn">Sign Out</button>
          </div>
        `;
        document.getElementById("mobile-cust-signout-btn")?.addEventListener("click", signOut);
      } else {
        mobileEl.innerHTML = `
          <button type="button" class="nav-link" id="mobile-cust-signin-btn">Sign In / Create Account</button>
        `;
        document.getElementById("mobile-cust-signin-btn")?.addEventListener("click", () => {
          openAuth("signin", "");
        });
      }
    }
  }

  async function hydrateSession(session) {
    currentSession = session || null;
    currentUser = session?.user || null;
    currentProfile = null;
    if (currentUser && window.SupabaseClient?.isConfigured()) {
      currentProfile = await window.SupabaseAuth.getCustomerProfile().catch(() => null);
    }
    renderHeaderCustomerArea();
  }

  function validatePasswordStrength(password) {
    const pw = String(password || "");
    const checks = {
      length: pw.length >= 8,
      letter: /[A-Za-z]/.test(pw),
      number: /\d/.test(pw)
    };
    return {
      ...checks,
      valid: checks.length && checks.letter && checks.number
    };
  }

  function mapAuthError(rawMsg) {
    const msg = String(rawMsg || "");
    if (/invalid login credentials/i.test(msg)) {
      return "Incorrect email or password. Please check your details and try again.";
    }
    if (/email not confirmed/i.test(msg)) {
      return "Your email address is not verified yet. Please check your inbox and click the confirmation link.";
    }
    if (/already registered|user already exists/i.test(msg)) {
      return "An account with this email is already registered. Please sign in or use Forgot Password.";
    }
    if (/rate limit|too many requests/i.test(msg)) {
      return "Too many attempts. Please wait a minute and try again.";
    }
    if (/fetch|network/i.test(msg)) {
      return "Network error. Please check your internet connection and try again.";
    }
    return msg || "Authentication failed. Please try again.";
  }

  function openAuth(mode = "signin", returnTo = "") {
    if (returnTo) setReturnTo(returnTo);
    authMessage = { type: "", text: "" };
    uiMode = isSignedIn() && !isVerified() ? "verify" : mode;
    if (isSignedIn() && currentUser?.email) pendingEmail = currentUser.email;
    window.UI?.navigateTo("auth");
  }

  function requireVerifiedForCheckout() {
    if (!window.SupabaseClient?.isConfigured()) {
      setReturnTo("checkout");
      authMessage = {
        type: "error",
        text: "Customer authentication is temporarily unavailable. Please try again shortly."
      };
      uiMode = "signin";
      window.UI?.navigateTo("auth");
      return false;
    }

    if (!isSignedIn()) {
      setReturnTo("checkout");
      authMessage = {
        type: "info",
        text: "Please sign in or create an account to continue to checkout. Your cart items are safely saved."
      };
      uiMode = "signin";
      window.UI?.navigateTo("auth");
      return false;
    }

    if (!isVerified()) {
      setReturnTo("checkout");
      pendingEmail = currentUser?.email || pendingEmail;
      authMessage = {
        type: "info",
        text: "Please verify your email address before completing checkout."
      };
      uiMode = "verify";
      window.UI?.navigateTo("auth");
      return false;
    }

    return true;
  }

  async function signOut() {
    await window.SupabaseAuth?.signOut();
    currentSession = null;
    currentUser = null;
    currentProfile = null;
    setReturnTo("");
    renderHeaderCustomerArea();
    window.UI?.showToast("You have been signed out.");
    window.UI?.navigateTo("home");
  }

  function renderMessageBox() {
    if (!authMessage.text) return "";
    const cls =
      authMessage.type === "error"
        ? "notice-box notice-box--danger"
        : authMessage.type === "success"
        ? "notice-box auth-notice--success"
        : "notice-box";
    return `<div class="${cls}" role="alert" style="margin-bottom:1rem;">${escapeHtml(authMessage.text)}</div>`;
  }

  function renderPasswordField(id, label, placeholder, autocomplete, required = true) {
    return `
      <div class="form-field">
        <label class="form-label" for="${id}">${label}</label>
        <div class="password-wrap">
          <input
            id="${id}"
            type="password"
            class="input"
            placeholder="${escapeHtml(placeholder)}"
            autocomplete="${autocomplete}"
            ${required ? "required" : ""}
          />
          <button
            type="button"
            class="password-toggle-btn"
            data-toggle-pw="${id}"
            aria-label="Show password"
            aria-pressed="false"
          >Show</button>
        </div>
      </div>
    `;
  }

  function renderAuthView() {
    const root = document.getElementById("customer-auth-root");
    if (!root) return;

    const cartCount = window.Cart?.getTotalCount() || 0;
    const cartNote =
      cartCount > 0
        ? `<div class="auth-cart-pill">Cart preserved: <strong>${cartCount} ${cartCount === 1 ? "item" : "items"}</strong></div>`
        : "";

    let innerHtml = "";

    if (uiMode === "verify") {
      const targetEmail = pendingEmail || currentUser?.email || "your email";
      const remainingSec = Math.max(0, Math.ceil((resendCooldownUntil - Date.now()) / 1000));
      innerHtml = `
        <span class="eyebrow">Email Verification Required</span>
        <h1 class="auth-title">Verify Your Email</h1>
        <p class="auth-subtitle">
          We sent a verification link to <strong>${escapeHtml(targetEmail)}</strong>. Click the link in your inbox (check spam/junk if needed), then return here to continue checkout.
        </p>
        ${renderMessageBox()}
        <div style="display:flex; flex-direction:column; gap:0.7rem;">
          <button type="button" class="btn btn--primary btn--full" id="auth-check-verified-btn" ${isBusy ? "disabled" : ""}>
            ${isBusy ? "Checking..." : "I've Verified — Continue"}
          </button>
          <button type="button" class="btn btn--outline btn--full btn--sm" id="auth-resend-btn" ${remainingSec > 0 || isBusy ? "disabled" : ""}>
            ${remainingSec > 0 ? `Resend Email (${remainingSec}s)` : "Resend Verification Email"}
          </button>
          <button type="button" class="btn btn--silver btn--full btn--sm" id="auth-switch-signin-btn">
            Back to Sign In
          </button>
        </div>
        <p class="auth-privacy-note">
          Your email is used only for account verification and order confirmation. It does not prove legal identity.
        </p>
      `;
    } else if (uiMode === "forgot") {
      innerHtml = `
        <span class="eyebrow">Password Recovery</span>
        <h1 class="auth-title">Reset Password</h1>
        <p class="auth-subtitle">
          Enter your registered email address and we'll send you a secure password reset link.
        </p>
        ${renderMessageBox()}
        <form id="auth-forgot-form" class="auth-form">
          <div class="form-field">
            <label class="form-label" for="auth-forgot-email">Email Address</label>
            <input id="auth-forgot-email" type="email" class="input" placeholder="you@example.com" value="${escapeHtml(pendingEmail)}" autocomplete="email" required />
          </div>
          <button type="submit" class="btn btn--primary btn--full" ${isBusy ? "disabled" : ""}>
            ${isBusy ? "Sending..." : "Send Reset Link"}
          </button>
          <button type="button" class="btn btn--outline btn--full btn--sm" id="auth-back-signin-btn">
            &larr; Back to Sign In
          </button>
        </form>
      `;
    } else if (uiMode === "reset") {
      innerHtml = `
        <span class="eyebrow">New Password</span>
        <h1 class="auth-title">Choose a New Password</h1>
        <p class="auth-subtitle">Enter a strong new password (at least 8 characters with letters and numbers).</p>
        ${renderMessageBox()}
        <form id="auth-reset-form" class="auth-form">
          ${renderPasswordField("auth-reset-pw", "New Password", "At least 8 characters", "new-password")}
          ${renderPasswordField("auth-reset-pw2", "Confirm New Password", "Re-enter new password", "new-password")}
          <button type="submit" class="btn btn--primary btn--full" ${isBusy ? "disabled" : ""}>
            ${isBusy ? "Updating..." : "Update Password"}
          </button>
        </form>
      `;
    } else if (uiMode === "signup") {
      innerHtml = `
        <span class="eyebrow">Customer Account</span>
        <h1 class="auth-title">Create Account</h1>
        <p class="auth-subtitle">
          Create your Mountain Thrifts account to verify your email and complete checkout.
        </p>
        <div class="auth-tabs" role="tablist">
          <button type="button" class="auth-tab" data-auth-tab="signin" role="tab" aria-selected="false">Sign In</button>
          <button type="button" class="auth-tab is-active" data-auth-tab="signup" role="tab" aria-selected="true">Create Account</button>
        </div>
        ${renderMessageBox()}
        <form id="auth-signup-form" class="auth-form">
          <div class="form-grid">
            <div class="form-field">
              <label class="form-label" for="auth-first-name">First Name *</label>
              <input id="auth-first-name" type="text" class="input" placeholder="Juan" autocomplete="given-name" required />
            </div>
            <div class="form-field">
              <label class="form-label" for="auth-last-name">Last Name *</label>
              <input id="auth-last-name" type="text" class="input" placeholder="Dela Cruz" autocomplete="family-name" required />
            </div>
          </div>
          <div class="form-field">
            <label class="form-label" for="auth-signup-email">Email Address *</label>
            <input id="auth-signup-email" type="email" class="input" placeholder="you@example.com" autocomplete="email" required />
          </div>
          ${renderPasswordField("auth-signup-pw", "Password *", "Min. 8 chars (letters & numbers)", "new-password")}
          <div id="auth-pw-strength" class="password-strength" aria-live="polite"></div>
          ${renderPasswordField("auth-signup-pw2", "Confirm Password *", "Re-enter password", "new-password")}
          <button type="submit" class="btn btn--primary btn--full" ${isBusy ? "disabled" : ""}>
            ${isBusy ? "Creating Account..." : "Create Account"}
          </button>
        </form>
        <p class="auth-privacy-note">
          <strong>Privacy Notice:</strong> We collect only your name, email, and checkout contact/delivery details to process and confirm your Mountain Thrifts orders. We never sell your personal information.
        </p>
      `;
    } else {
      innerHtml = `
        <span class="eyebrow">Checkout Access</span>
        <h1 class="auth-title">Sign In to Continue</h1>
        <p class="auth-subtitle">
          Sign in with your customer account or create one to complete your Mountain Thrifts order.
        </p>
        <div class="auth-tabs" role="tablist">
          <button type="button" class="auth-tab is-active" data-auth-tab="signin" role="tab" aria-selected="true">Sign In</button>
          <button type="button" class="auth-tab" data-auth-tab="signup" role="tab" aria-selected="false">Create Account</button>
        </div>
        ${renderMessageBox()}
        <form id="auth-signin-form" class="auth-form">
          <div class="form-field">
            <label class="form-label" for="auth-signin-email">Email Address</label>
            <input id="auth-signin-email" type="email" class="input" placeholder="you@example.com" value="${escapeHtml(pendingEmail)}" autocomplete="email" required />
          </div>
          ${renderPasswordField("auth-signin-pw", "Password", "Enter your password", "current-password")}
          <div style="display:flex; justify-content:flex-end;">
            <button type="button" class="auth-link-btn" id="auth-goto-forgot-btn">Forgot password?</button>
          </div>
          <button type="submit" class="btn btn--primary btn--full" ${isBusy ? "disabled" : ""}>
            ${isBusy ? "Signing In..." : "Sign In"}
          </button>
        </form>
        <p class="auth-privacy-note">
          Shopping stays public — you can browse products and build your cart anytime without an account.
        </p>
      `;
    }

    root.innerHTML = `
      <div class="auth-shell">
        <div class="auth-card">
          ${cartNote}
          ${innerHtml}
          <div style="margin-top:1.15rem; text-align:center;">
            <button type="button" class="auth-link-btn" id="auth-return-shop-btn">&larr; Continue Browsing Shop</button>
          </div>
        </div>
      </div>
    `;

    bindAuthEvents(root);
  }

  function bindAuthEvents(root) {
    root.querySelectorAll("[data-toggle-pw]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const input = document.getElementById(btn.getAttribute("data-toggle-pw"));
        if (!input) return;
        const showing = input.type === "text";
        input.type = showing ? "password" : "text";
        btn.textContent = showing ? "Show" : "Hide";
        btn.setAttribute("aria-pressed", String(!showing));
        btn.setAttribute("aria-label", showing ? "Show password" : "Hide password");
      });
    });

    root.querySelectorAll("[data-auth-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        uiMode = btn.getAttribute("data-auth-tab");
        authMessage = { type: "", text: "" };
        renderAuthView();
      });
    });

    document.getElementById("auth-return-shop-btn")?.addEventListener("click", () => {
      window.UI?.navigateTo("shop");
    });

    document.getElementById("auth-goto-forgot-btn")?.addEventListener("click", () => {
      pendingEmail = document.getElementById("auth-signin-email")?.value.trim() || pendingEmail;
      uiMode = "forgot";
      authMessage = { type: "", text: "" };
      renderAuthView();
    });

    document.getElementById("auth-back-signin-btn")?.addEventListener("click", () => {
      uiMode = "signin";
      authMessage = { type: "", text: "" };
      renderAuthView();
    });

    document.getElementById("auth-switch-signin-btn")?.addEventListener("click", () => {
      uiMode = "signin";
      authMessage = { type: "", text: "" };
      renderAuthView();
    });

    // Live password strength indicator on signup
    document.getElementById("auth-signup-pw")?.addEventListener("input", (e) => {
      const box = document.getElementById("auth-pw-strength");
      if (!box) return;
      const st = validatePasswordStrength(e.target.value);
      if (!e.target.value) {
        box.innerHTML = "";
        return;
      }
      box.innerHTML = `
        <span class="${st.length ? "is-ok" : ""}">${st.length ? "✓" : "•"} 8+ chars</span>
        <span class="${st.letter ? "is-ok" : ""}">${st.letter ? "✓" : "•"} Letter</span>
        <span class="${st.number ? "is-ok" : ""}">${st.number ? "✓" : "•"} Number</span>
      `;
    });

    // SIGN IN
    document.getElementById("auth-signin-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (isBusy || Date.now() - lastSubmitAt < 800) return;
      lastSubmitAt = Date.now();

      const email = document.getElementById("auth-signin-email")?.value.trim() || "";
      const password = document.getElementById("auth-signin-pw")?.value || "";
      pendingEmail = email;

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        authMessage = { type: "error", text: "Please enter a valid email address." };
        renderAuthView();
        return;
      }

      isBusy = true;
      authMessage = { type: "", text: "" };
      renderAuthView();

      const res = await window.SupabaseAuth.signIn(email, password);
      isBusy = false;

      if (res.error) {
        if (/email not confirmed/i.test(res.error)) {
          uiMode = "verify";
          authMessage = {
            type: "info",
            text: "Please verify your email address before signing in and completing checkout."
          };
        } else {
          authMessage = { type: "error", text: mapAuthError(res.error) };
        }
        renderAuthView();
        return;
      }

      await hydrateSession(res.session);

      if (!isVerified()) {
        uiMode = "verify";
        authMessage = {
          type: "info",
          text: "Your email is not verified yet. Please confirm the link sent to your inbox."
        };
        renderAuthView();
        return;
      }

      window.UI?.showToast(`Welcome back, ${getCustomerDisplayName()}!`);
      const returnTo = consumeReturnTo();
      if (returnTo === "checkout" && window.Cart?.getDetailedItems().length > 0) {
        window.Checkout.start();
      } else {
        window.UI?.navigateTo("shop");
      }
    });

    // SIGN UP
    document.getElementById("auth-signup-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (isBusy || Date.now() - lastSubmitAt < 1000) return;
      lastSubmitAt = Date.now();

      const firstName = document.getElementById("auth-first-name")?.value.trim() || "";
      const lastName = document.getElementById("auth-last-name")?.value.trim() || "";
      const email = document.getElementById("auth-signup-email")?.value.trim().toLowerCase() || "";
      const password = document.getElementById("auth-signup-pw")?.value || "";
      const confirmPw = document.getElementById("auth-signup-pw2")?.value || "";
      pendingEmail = email;

      if (firstName.length < 1 || lastName.length < 1) {
        authMessage = { type: "error", text: "Please enter both your first and last name." };
        renderAuthView();
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        authMessage = { type: "error", text: "Please enter a valid email address." };
        renderAuthView();
        return;
      }
      const strength = validatePasswordStrength(password);
      if (!strength.valid) {
        authMessage = {
          type: "error",
          text: "Password must be at least 8 characters and include both a letter and a number."
        };
        renderAuthView();
        return;
      }
      if (password !== confirmPw) {
        authMessage = { type: "error", text: "Passwords do not match. Please re-enter them." };
        renderAuthView();
        return;
      }

      isBusy = true;
      authMessage = { type: "", text: "" };
      renderAuthView();

      const res = await window.SupabaseAuth.signUpCustomer({
        firstName,
        lastName,
        email,
        password,
        redirectTo: getRedirectUrl()
      });
      isBusy = false;

      if (res.error) {
        authMessage = { type: "error", text: mapAuthError(res.error) };
        if (res.alreadyExists) {
          uiMode = "signin";
        }
        renderAuthView();
        return;
      }

      if (res.session && window.SupabaseAuth.isEmailVerified(res.user)) {
        await hydrateSession(res.session);
        await window.SupabaseAuth.upsertCustomerProfile({ firstName, lastName, phone: "" }).catch(() => {});
        const returnTo = consumeReturnTo();
        window.UI?.showToast("Account created!");
        if (returnTo === "checkout" && window.Cart?.getDetailedItems().length > 0) {
          window.Checkout.start();
        } else {
          window.UI?.navigateTo("shop");
        }
        return;
      }

      resendCooldownUntil = Date.now() + 45000;
      uiMode = "verify";
      authMessage = {
        type: "success",
        text: "Account created! Please check your email inbox and click the verification link before proceeding to checkout."
      };
      renderAuthView();
    });

    // VERIFY EMAIL RECHECK
    document.getElementById("auth-check-verified-btn")?.addEventListener("click", async () => {
      isBusy = true;
      renderAuthView();
      const user = await window.SupabaseAuth.refreshUser();
      const session = await window.SupabaseAuth.getSession();
      isBusy = false;

      if (session && user && window.SupabaseAuth.isEmailVerified(user)) {
        await hydrateSession({ ...session, user });
        const meta = user.user_metadata || {};
        if (meta.first_name || meta.last_name) {
          await window.SupabaseAuth.upsertCustomerProfile({
            firstName: meta.first_name || "",
            lastName: meta.last_name || "",
            phone: currentProfile?.phone || ""
          }).catch(() => {});
        }
        window.UI?.showToast("Email verified! Continuing to checkout.");
        const returnTo = consumeReturnTo();
        if (returnTo === "checkout" && window.Cart?.getDetailedItems().length > 0) {
          window.Checkout.start();
        } else {
          window.UI?.navigateTo("shop");
        }
        return;
      }

      uiMode = "signin";
      authMessage = {
        type: "info",
        text: "If you clicked the verification link in your email, sign in below to continue to checkout."
      };
      renderAuthView();
    });

    // RESEND VERIFICATION
    document.getElementById("auth-resend-btn")?.addEventListener("click", async () => {
      if (Date.now() < resendCooldownUntil) return;
      const email = pendingEmail || currentUser?.email;
      if (!email) return;
      isBusy = true;
      renderAuthView();
      const { error } = await window.SupabaseAuth.resendVerificationEmail(email, getRedirectUrl());
      isBusy = false;
      if (error) {
        authMessage = { type: "error", text: mapAuthError(error) };
      } else {
        resendCooldownUntil = Date.now() + 60000;
        authMessage = { type: "success", text: `Verification email resent to ${email}.` };
      }
      renderAuthView();
    });

    // FORGOT PASSWORD
    document.getElementById("auth-forgot-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("auth-forgot-email")?.value.trim() || "";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        authMessage = { type: "error", text: "Please enter a valid email address." };
        renderAuthView();
        return;
      }
      isBusy = true;
      renderAuthView();
      const { error } = await window.SupabaseAuth.sendPasswordReset(email, getRedirectUrl());
      isBusy = false;
      authMessage = error
        ? { type: "error", text: mapAuthError(error) }
        : {
            type: "success",
            text: "If an account exists for that email, a password reset link has been sent."
          };
      renderAuthView();
    });

    // RESET PASSWORD
    document.getElementById("auth-reset-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const pw = document.getElementById("auth-reset-pw")?.value || "";
      const pw2 = document.getElementById("auth-reset-pw2")?.value || "";
      const st = validatePasswordStrength(pw);
      if (!st.valid) {
        authMessage = {
          type: "error",
          text: "Password must be at least 8 characters and include both a letter and a number."
        };
        renderAuthView();
        return;
      }
      if (pw !== pw2) {
        authMessage = { type: "error", text: "Passwords do not match." };
        renderAuthView();
        return;
      }
      isBusy = true;
      renderAuthView();
      const { error } = await window.SupabaseAuth.updatePassword(pw);
      isBusy = false;
      if (error) {
        authMessage = { type: "error", text: mapAuthError(error) };
        renderAuthView();
        return;
      }
      window.UI?.showToast("Password updated successfully!");
      const returnTo = consumeReturnTo();
      if (returnTo === "checkout" && isVerified() && window.Cart?.getDetailedItems().length > 0) {
        window.Checkout.start();
      } else {
        window.UI?.navigateTo("home");
      }
    });
  }

  async function init() {
    renderHeaderCustomerArea();
    if (!window.SupabaseClient?.isConfigured() || !window.SupabaseAuth) return;

    const hash = window.location.hash || "";
    const session = await window.SupabaseAuth.getSession().catch(() => null);
    await hydrateSession(session);

    if (/type=recovery/i.test(hash)) {
      uiMode = "reset";
      authMessage = { type: "info", text: "Set a new password for your account below." };
      window.UI?.navigateTo("auth");
    } else if (/error_description=/i.test(hash)) {
      const m = hash.match(/error_description=([^&]+)/i);
      const decoded = m ? decodeURIComponent(m[1].replace(/\+/g, " ")) : "Verification link is invalid or expired.";
      uiMode = "signin";
      authMessage = { type: "error", text: decoded };
      window.UI?.navigateTo("auth");
    } else if (/type=signup|access_token=/i.test(hash) && isSignedIn() && isVerified()) {
      const returnTo = consumeReturnTo();
      window.UI?.showToast("Email verified! You can now proceed to checkout.");
      if (returnTo === "checkout" && window.Cart?.getDetailedItems().length > 0) {
        window.Checkout.start();
      }
    }

    window.SupabaseAuth.onAuthStateChange(async (event, nextSession) => {
      if (event === "PASSWORD_RECOVERY") {
        await hydrateSession(nextSession);
        uiMode = "reset";
        authMessage = { type: "info", text: "Enter your new password below." };
        window.UI?.navigateTo("auth");
        return;
      }
      await hydrateSession(nextSession);
    });
  }

  return {
    init,
    getSession: () => currentSession,
    getUser: () => currentUser,
    getProfile: () => currentProfile,
    getCustomerDisplayName,
    isSignedIn,
    isEmailVerified: isVerified,
    openAuth,
    requireVerifiedForCheckout,
    signOut,
    renderAuthView
  };
})();
