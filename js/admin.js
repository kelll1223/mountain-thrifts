/**
 * ============================================================================
 * MOUNTAIN THRIFTS 2.0 — PRIVATE OWNER ADMIN DASHBOARD (admin.html)
 * ============================================================================
 * Powered by Supabase Auth + Row Level Security + Supabase Storage + Realtime.
 * Zero hardcoded credentials, zero public registration, zero secret keys.
 */

(function () {
  const PRESET_SIZES = [
    "S",
    "M",
    "L",
    "XL",
    "Small",
    "Medium",
    "Large",
    "Freesize (24-36 Waistline)",
    "One Size"
  ];

  const LEGACY_KEYS = {
    productsV2: "mountain_thrifts_admin_products_v2",
    productsV1: "mountain_thrifts_admin_products_v1",
    configV1: "mountain_thrifts_admin_config_v1"
  };

  const state = {
    authChecked: false,
    authorized: false,
    user: null,
    role: null,
    authError: "",
    section: "overview", // overview | orders | inventory | add | edit | categories | photos | settings | slots | account
    sidebarOpen: false,
    products: [],
    orders: [],
    orderSearch: "",
    orderStatusFilter: "all",
    selectedOrderId: null,
    settingsRow: null,
    invSearch: "",
    invCategory: "all",
    invStatus: "all",
    slotsCategory: "shirts",
    editingProductId: null,
    prefillSlot: null,
    loadingData: false,
    busyMessage: "",
    pendingFiles: { front: null, back: null },
    previewUrls: { front: "", back: "" }
  };

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(message, isError = false) {
    const region = document.getElementById("admin-toast-region");
    if (!region) return;
    const t = document.createElement("div");
    t.className = `toast ${isError ? "toast--error" : ""}`;
    t.textContent = message;
    region.appendChild(t);
    setTimeout(() => t.remove(), 3800);
  }

  function formatDate(iso) {
    if (!iso) return "—";
    try {
      return new Date(iso).toLocaleString("en-PH", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });
    } catch {
      return "—";
    }
  }

  function detectLocalOverrides() {
    const result = {
      productsKey: null,
      localProducts: [],
      localConfig: null
    };
    try {
      const p2 = localStorage.getItem(LEGACY_KEYS.productsV2);
      const p1 = localStorage.getItem(LEGACY_KEYS.productsV1);
      if (p2) {
        const parsed = JSON.parse(p2);
        if (Array.isArray(parsed) && parsed.length > 0) {
          result.productsKey = LEGACY_KEYS.productsV2;
          result.localProducts = parsed;
        }
      } else if (p1) {
        const parsed = JSON.parse(p1);
        if (Array.isArray(parsed) && parsed.length > 0) {
          result.productsKey = LEGACY_KEYS.productsV1;
          result.localProducts = parsed;
        }
      }
      const c1 = localStorage.getItem(LEGACY_KEYS.configV1);
      if (c1) {
        const parsed = JSON.parse(c1);
        if (parsed && typeof parsed === "object") {
          result.localConfig = parsed;
        }
      }
    } catch (err) {
      console.warn("Unable to inspect localStorage overrides:", err);
    }
    return result;
  }

  function buildMigrationPlan() {
    const local = detectLocalOverrides();
    const dbById = new Map((state.products || []).map((p) => [p.id, p]));
    const toInsert = [];
    const toUpdate = [];
    const conflicts = [];

    local.localProducts.forEach((lp) => {
      if (!lp || !lp.id) return;
      const existing = dbById.get(lp.id);
      if (!existing) {
        toInsert.push(lp);
      } else if (existing.updatedAt) {
        conflicts.push({ id: lp.id, name: lp.name || existing.name, dbUpdatedAt: existing.updatedAt, local: lp, existing });
      } else {
        toUpdate.push(lp);
      }
    });

    return {
      ...local,
      toInsert,
      toUpdate,
      conflicts,
      configCount: local.localConfig ? Object.keys(local.localConfig).length : 0
    };
  }

  function clearPendingPreviews() {
    if (state.previewUrls.front) URL.revokeObjectURL(state.previewUrls.front);
    if (state.previewUrls.back) URL.revokeObjectURL(state.previewUrls.back);
    state.pendingFiles = { front: null, back: null };
    state.previewUrls = { front: "", back: "" };
  }

  async function refreshDashboardData() {
    state.loadingData = true;
    render();
    try {
      const [products, settings, orders] = await Promise.all([
        window.SupabaseProducts.fetchAllProductsAdmin(),
        window.SupabaseProducts.fetchStoreSettings(),
        window.SupabaseProducts.fetchAllOrdersAdmin().catch(() => [])
      ]);
      state.products = products;
      state.orders = Array.isArray(orders) ? orders : [];
      state.settingsRow = settings;
      if (settings) {
        window.SupabaseProducts.applyStoreSettingsToConfig(settings);
      }
    } catch (err) {
      showToast(err?.message || "Failed to fetch inventory from Supabase.", true);
    } finally {
      state.loadingData = false;
      render();
    }
  }

  function renderSetupRequired(root, reason) {
    root.innerHTML = `
      <div class="admin-auth-screen">
        <div class="admin-auth-card">
          <div class="admin-auth-brand">
            <span class="brand-mark" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 44 44" fill="none">
                <path d="M7 33 L18 14 L24 23 L29 16 L37 33 Z" fill="#121613" stroke="#F4F1EA" stroke-width="2.4" stroke-linejoin="round"/>
              </svg>
            </span>
            <div>
              <div class="brand-name" style="color:var(--black);">MOUNTAIN THRIFTS</div>
              <div class="brand-slogan" style="color:var(--moss);">PRIVATE OWNER ADMIN 2.0</div>
            </div>
          </div>

          <h1 style="font-size:1.5rem;">Supabase Setup Required</h1>
          <p style="color:var(--text-muted); font-size:0.92rem; margin:0.5rem 0 1rem;">
            ${escapeHtml(reason)}
          </p>

          <div class="notice-box" style="font-size:0.86rem; display:flex; flex-direction:column; gap:0.45rem;">
            <strong>Quick Setup Steps:</strong>
            <span>1. Run <code>supabase/migrations/001_initial_schema_and_rls.sql</code> and <code>002_storage_product_images.sql</code> in Supabase SQL Editor.</span>
            <span>2. Run <code>supabase/seed/001_seed_initial_catalog.sql</code> to import your 26 existing items.</span>
            <span>3. Create your admin user in Supabase Auth (with public signups OFF) and insert its UUID into <code>public.admin_users</code>.</span>
            <span>4. Paste your Project URL and Publishable Key into <code>js/config.js</code>.</span>
          </div>

          <div style="margin-top:1.25rem; display:flex; gap:0.75rem; flex-wrap:wrap;">
            <a href="index.html" class="btn btn--outline btn--sm">&larr; Back to Storefront</a>
            <button type="button" class="btn btn--primary btn--sm" id="admin-recheck-btn">Recheck Connection</button>
          </div>
        </div>
      </div>
    `;

    document.getElementById("admin-recheck-btn")?.addEventListener("click", () => {
      window.location.reload();
    });
  }

  function renderLoginScreen(root) {
    root.innerHTML = `
      <div class="admin-auth-screen">
        <div class="admin-auth-card">
          <div class="admin-auth-brand">
            <span class="brand-mark" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 44 44" fill="none">
                <path d="M7 33 L18 14 L24 23 L29 16 L37 33 Z" fill="#121613" stroke="#F4F1EA" stroke-width="2.4" stroke-linejoin="round"/>
              </svg>
            </span>
            <div>
              <div class="brand-name" style="color:var(--black);">MOUNTAIN THRIFTS</div>
              <div class="brand-slogan" style="color:var(--moss);">PRIVATE OWNER ADMIN</div>
            </div>
          </div>

          <h1 style="font-size:1.5rem;">Owner Sign In</h1>
          <p style="color:var(--text-muted); font-size:0.9rem; margin:0.4rem 0 1.25rem;">
            Authorized administrators only. Public registration is disabled.
          </p>

          <form id="admin-supabase-login-form" style="display:flex; flex-direction:column; gap:0.95rem;">
            <div class="form-field">
              <label class="form-label" for="adm-email">Admin Email</label>
              <input id="adm-email" type="email" class="input" autocomplete="email" placeholder="you@example.com" required />
            </div>
            <div class="form-field">
              <label class="form-label" for="adm-password">Password</label>
              <input id="adm-password" type="password" class="input" autocomplete="current-password" placeholder="Enter your password" required />
            </div>

            ${
              state.authError
                ? `<div class="notice-box notice-box--danger" role="alert">${escapeHtml(state.authError)}</div>`
                : ""
            }

            <button type="submit" class="btn btn--primary btn--full" id="adm-login-submit">
              Sign In with Supabase Auth
            </button>
          </form>

          <div style="margin-top:1.25rem; text-align:center;">
            <a href="index.html" style="font-size:0.84rem; color:var(--moss); font-weight:600;">
              &larr; Return to Customer Storefront
            </a>
          </div>
        </div>
      </div>
    `;

    document.getElementById("admin-supabase-login-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("adm-email")?.value.trim();
      const password = document.getElementById("adm-password")?.value || "";
      const submitBtn = document.getElementById("adm-login-submit");

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Verifying...";
      }

      const { error } = await window.SupabaseAuth.signIn(email, password);
      if (error) {
        state.authError = error;
        render();
        return;
      }

      const check = await window.SupabaseAuth.verifyAdminAccess();
      if (!check.authorized) {
        await window.SupabaseAuth.signOut();
        state.authError = check.reason || "Your account is not authorized to access this dashboard.";
        render();
        return;
      }

      state.authorized = true;
      state.user = check.user;
      state.role = check.role;
      state.authError = "";
      showToast("Signed in to Mountain Thrifts Admin.");
      await refreshDashboardData();
      window.SupabaseProducts.subscribeToRealtime({
        onProductsChange: () => refreshDashboardData(),
        onSettingsChange: () => refreshDashboardData()
      });
    });
  }

  function getStats() {
    const categories = window.getCatalogCategories();
    const totalSlots = categories.reduce((sum, c) => sum + window.getSlotsPerCategory(c.id), 0);
    const published = state.products.filter((p) => p.isPublished !== false).length;
    const unpublished = state.products.filter((p) => p.isPublished === false).length;
    const available = state.products.filter((p) => p.availability === "available" && p.isPublished !== false).length;
    const sold = state.products.filter((p) => p.availability === "sold").length;
    const activeOccupied = state.products.filter((p) => p.isPublished !== false).length;
    const soonSlots = Math.max(0, totalSlots - activeOccupied);
    return { totalSlots, published, unpublished, available, sold, soonSlots };
  }

  function renderOverview() {
    const st = getStats();
    const mig = buildMigrationPlan();
    const hasLocal = mig.localProducts.length > 0 || mig.configCount > 0;

    return `
      <div class="admin-kpi-grid">
        <div class="admin-kpi-card">
          <span class="spec-item__label">Published Products</span>
          <span class="admin-kpi-value">${st.published}</span>
          <small style="color:var(--text-muted);">${st.unpublished} unpublished draft(s)</small>
        </div>
        <div class="admin-kpi-card">
          <span class="spec-item__label">Available Now</span>
          <span class="admin-kpi-value" style="color:var(--forest);">${st.available}</span>
          <small style="color:var(--text-muted);">${st.sold} marked sold out</small>
        </div>
        <div class="admin-kpi-card">
          <span class="spec-item__label">Soon to Stock Slots</span>
          <span class="admin-kpi-value">${st.soonSlots}</span>
          <small style="color:var(--text-muted);">Across ${st.totalSlots} total slots</small>
        </div>
        <div class="admin-kpi-card">
          <span class="spec-item__label">Orders Pending</span>
          <span class="admin-kpi-value" style="color:var(--rust);">${state.orders.filter((o) => o.order_status === "pending_confirmation").length}</span>
          <small style="color:var(--text-muted);">${state.orders.length} total order(s) saved</small>
        </div>
      </div>

      ${
        hasLocal
          ? `<div class="notice-box" style="display:flex; justify-content:space-between; align-items:center; gap:1rem; flex-wrap:wrap;">
              <div>
                <strong>Legacy Browser Data Detected:</strong> Found ${mig.localProducts.length} product override(s) and ${mig.configCount} setting override(s) in this browser's localStorage.
              </div>
              <button type="button" class="btn btn--primary btn--sm" data-goto-section="account">Review Migration</button>
            </div>`
          : ""
      }

      <div class="info-panel">
        <span class="eyebrow">Quick Actions</span>
        <h2 style="margin:0.25rem 0 0.9rem;">Manage Storefront</h2>
        <div style="display:flex; gap:0.65rem; flex-wrap:wrap;">
          <button type="button" class="btn btn--primary btn--sm" data-goto-section="orders">Manage Orders (${state.orders.length})</button>
          <button type="button" class="btn btn--outline btn--sm" data-goto-section="add">+ Add Product</button>
          <button type="button" class="btn btn--outline btn--sm" data-goto-section="inventory">View Inventory (${state.products.length})</button>
          <button type="button" class="btn btn--outline btn--sm" data-goto-section="slots">20-Slot Board</button>
          <button type="button" class="btn btn--outline btn--sm" data-goto-section="photos">Product Photos</button>
          <button type="button" class="btn btn--outline btn--sm" data-goto-section="settings">Store Settings</button>
        </div>
      </div>
    `;
  }

  function renderInventory() {
    const q = state.invSearch.trim().toLowerCase();
    const list = state.products.filter((p) => {
      if (state.invCategory !== "all" && p.category !== state.invCategory) return false;
      if (state.invStatus !== "all") {
        if (state.invStatus === "draft" && p.isPublished !== false) return false;
        if (state.invStatus !== "draft" && p.availability !== state.invStatus) return false;
      }
      if (q) {
        return [p.id, p.name, p.category, p.brand, (p.availableSizes || []).join(" ")]
          .join(" ")
          .toLowerCase()
          .includes(q);
      }
      return true;
    });

    const categories = window.getCatalogCategories();
    return `
      <div class="shop-toolbar" style="margin-bottom:0;">
        <div class="shop-controls-row">
          <input id="adm-inv-search" type="search" class="input" placeholder="Search by ID, name, size..." value="${escapeHtml(state.invSearch)}" />
          <select id="adm-inv-cat" class="select">
            <option value="all" ${state.invCategory === "all" ? "selected" : ""}>All Categories</option>
            ${categories
              .map(
                (c) =>
                  `<option value="${escapeHtml(c.id)}" ${
                    state.invCategory === c.id ? "selected" : ""
                  }>${escapeHtml(c.name)}</option>`
              )
              .join("")}
          </select>
          <select id="adm-inv-status" class="select">
            <option value="all" ${state.invStatus === "all" ? "selected" : ""}>All Statuses</option>
            <option value="available" ${state.invStatus === "available" ? "selected" : ""}>Available</option>
            <option value="sold" ${state.invStatus === "sold" ? "selected" : ""}>Sold Out</option>
            <option value="soon_to_stock" ${state.invStatus === "soon_to_stock" ? "selected" : ""}>Soon to Stock</option>
            <option value="draft" ${state.invStatus === "draft" ? "selected" : ""}>Unpublished Drafts</option>
          </select>
        </div>
      </div>

      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Photo</th>
              <th>Product</th>
              <th>Category / Slot</th>
              <th>Price</th>
              <th>Stock</th>
              <th>Sizes</th>
              <th>Status</th>
              <th>Updated</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${
              list.length === 0
                ? `<tr><td colspan="9" style="text-align:center; padding:2rem; color:var(--text-muted);">No matching products found.</td></tr>`
                : list
                    .map(
                      (p) => `
                  <tr>
                    <td>
                      <img src="${escapeHtml(p.images?.[0] || "")}" alt="${escapeHtml(p.name)}" class="admin-table-img" />
                    </td>
                    <td>
                      <strong>${escapeHtml(p.name)}</strong><br />
                      <small style="font-family:var(--font-mono); color:var(--text-muted);">${escapeHtml(p.id)}</small>
                    </td>
                    <td>
                      ${escapeHtml(window.getCategoryLabel(p.category))}<br />
                      <small style="font-family:var(--font-mono);">Slot ${String(p.slotNumber || "—").padStart(2, "0")}</small>
                    </td>
                    <td style="font-family:var(--font-mono); font-weight:700;">
                      ${escapeHtml(window.formatProductPrice(p.price))}
                    </td>
                    <td style="font-family:var(--font-mono);">
                      ${typeof p.stockQuantity === "number" ? p.stockQuantity : "TBD"}
                    </td>
                    <td style="max-width:150px;">
                      <small>${escapeHtml((p.availableSizes || []).join(", ") || "—")}</small>
                    </td>
                    <td>
                      <span class="badge ${
                        p.availability === "available"
                          ? "badge--available"
                          : p.availability === "sold"
                          ? "badge--sold"
                          : "badge--soon"
                      }">${escapeHtml(p.availability.replace(/_/g, " "))}</span><br />
                      <span class="${p.isPublished !== false ? "admin-badge-live" : "admin-badge-draft"}" style="margin-top:0.25rem;">
                        ${p.isPublished !== false ? "Published" : "Draft"}
                      </span>
                    </td>
                    <td><small style="color:var(--text-muted);">${escapeHtml(formatDate(p.updatedAt))}</small></td>
                    <td>
                      <div style="display:flex; gap:0.35rem; flex-wrap:wrap;">
                        <button type="button" class="btn btn--outline btn--sm" data-adm-edit="${escapeHtml(p.id)}">Edit</button>
                        <button type="button" class="btn btn--silver btn--sm" data-adm-toggle-pub="${escapeHtml(p.id)}">
                          ${p.isPublished !== false ? "Unpublish" : "Publish"}
                        </button>
                        <button type="button" class="link-danger" data-adm-delete="${escapeHtml(p.id)}">Delete</button>
                      </div>
                    </td>
                  </tr>
                `
                    )
                    .join("")
            }
          </tbody>
        </table>
      </div>
    `;
  }

  function renderProductForm(isEdit) {
    const categories = window.getCatalogCategories();
    const existing = isEdit
      ? state.products.find((p) => p.id === state.editingProductId)
      : null;

    if (isEdit && !existing) {
      return `<div class="info-panel"><p>Select a product from Inventory to edit.</p></div>`;
    }

    const item = existing || {
      id: "",
      name: "",
      category: state.prefillSlot?.category || "hoodies",
      slotNumber: state.prefillSlot?.slotNumber || 1,
      price: null,
      stockQuantity: null,
      availability: "available",
      availableSizes: ["Small", "Medium", "Large"],
      brand: "Print Shown — Confirm via Messenger",
      condition: "Confirm via Messenger",
      description: "",
      images: [],
      imageAlts: [],
      featured: true,
      newArrival: true,
      isPublished: true
    };

    const frontPreview = state.previewUrls.front || item.images?.[0] || "";
    const backPreview = state.previewUrls.back || item.images?.[1] || "";

    return `
      <div class="info-panel">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:1rem; flex-wrap:wrap; margin-bottom:1.15rem;">
          <div>
            <span class="eyebrow">${isEdit ? "Update Database Record" : "New Inventory Item"}</span>
            <h2 style="margin-top:0.2rem;">${isEdit ? escapeHtml(item.name) : "Add Product"}</h2>
          </div>
          <button type="button" class="btn btn--outline btn--sm" data-goto-section="inventory">Cancel</button>
        </div>

        <form id="adm-product-form" class="form-grid" data-mode="${isEdit ? "edit" : "add"}">
          <div class="form-field">
            <label class="form-label" for="pf-id">Product ID *</label>
            <input id="pf-id" type="text" class="input" value="${escapeHtml(item.id)}" ${
      isEdit ? "readonly" : 'placeholder="e.g. hoodie-001"'
    } required />
          </div>
          <div class="form-field">
            <label class="form-label" for="pf-category">Category *</label>
            <select id="pf-category" class="select">
              ${categories
                .map(
                  (c) =>
                    `<option value="${escapeHtml(c.id)}" ${
                      c.id === item.category ? "selected" : ""
                    }>${escapeHtml(c.name)}</option>`
                )
                .join("")}
            </select>
          </div>

          <div class="form-field form-field--full">
            <label class="form-label" for="pf-name">Product Name *</label>
            <input id="pf-name" type="text" class="input" value="${escapeHtml(item.name)}" required />
          </div>

          <div class="form-field">
            <label class="form-label" for="pf-price">Selling Price (₱) — blank for TBD</label>
            <input id="pf-price" type="number" min="0" step="0.01" class="input" value="${
              item.price !== null && item.price !== undefined ? item.price : ""
            }" placeholder="e.g. 450" />
          </div>
          <div class="form-field">
            <label class="form-label" for="pf-stock">Physical Stock Qty — blank for TBD</label>
            <input id="pf-stock" type="number" min="0" step="1" class="input" value="${
              item.stockQuantity !== null && item.stockQuantity !== undefined
                ? item.stockQuantity
                : ""
            }" placeholder="e.g. 3" />
          </div>

          <div class="form-field">
            <label class="form-label" for="pf-slot">Catalog Slot (1–${window.getSlotsPerCategory()})</label>
            <input id="pf-slot" type="number" min="1" max="${window.getSlotsPerCategory()}" class="input" value="${
      item.slotNumber || 1
    }" />
          </div>
          <div class="form-field">
            <label class="form-label" for="pf-availability">Availability *</label>
            <select id="pf-availability" class="select">
              <option value="available" ${item.availability === "available" ? "selected" : ""}>Available</option>
              <option value="sold" ${item.availability === "sold" ? "selected" : ""}>Sold Out</option>
              <option value="soon_to_stock" ${item.availability === "soon_to_stock" ? "selected" : ""}>Soon to Stock</option>
            </select>
          </div>

          <div class="form-field form-field--full">
            <span class="form-label">Available Sizes</span>
            <div class="admin-size-checks">
              ${PRESET_SIZES.map(
                (sz) => `
                <label class="admin-check-pill">
                  <input type="checkbox" name="pf-sizes" value="${escapeHtml(sz)}" ${
                  (item.availableSizes || []).includes(sz) ? "checked" : ""
                } />
                  <span>${escapeHtml(sz)}</span>
                </label>
              `
              ).join("")}
            </div>
            <input id="pf-custom-sizes" type="text" class="input" placeholder="Extra custom sizes (comma-separated)" value="${escapeHtml(
              (item.availableSizes || []).filter((s) => !PRESET_SIZES.includes(s)).join(", ")
            )}" style="margin-top:0.45rem;" />
          </div>

          <div class="form-field form-field--full">
            <span class="form-label">Product Photos (Supabase Storage: <code>product-images</code>)</span>
            <div class="admin-upload-grid">
              <div class="admin-upload-box">
                <strong>Front Photo</strong>
                ${frontPreview ? `<img src="${escapeHtml(frontPreview)}" alt="Front preview" class="admin-upload-preview" />` : `<small style="color:var(--text-muted);">No image selected</small>`}
                <input type="file" id="pf-file-front" accept="image/jpeg,image/png,image/webp,image/avif" class="input" />
                <input type="text" id="pf-url-front" class="input" value="${escapeHtml(item.images?.[0] || "")}" placeholder="Or existing image URL / path" />
                ${item.images?.[0] ? `<button type="button" class="link-danger" id="pf-remove-front-btn" style="text-align:left;">Remove Front Image</button>` : ""}
              </div>

              <div class="admin-upload-box">
                <strong>Back Photo (Optional)</strong>
                ${backPreview ? `<img src="${escapeHtml(backPreview)}" alt="Back preview" class="admin-upload-preview" />` : `<small style="color:var(--text-muted);">No back photo</small>`}
                <input type="file" id="pf-file-back" accept="image/jpeg,image/png,image/webp,image/avif" class="input" />
                <input type="text" id="pf-url-back" class="input" value="${escapeHtml(item.images?.[1] || "")}" placeholder="Optional back image URL / path" />
                ${item.images?.[1] ? `<button type="button" class="link-danger" id="pf-remove-back-btn" style="text-align:left;">Remove Back Image</button>` : ""}
              </div>
            </div>
          </div>

          <div class="form-field">
            <label class="form-label" for="pf-brand">Brand / Label</label>
            <input id="pf-brand" type="text" class="input" value="${escapeHtml(item.brand || "")}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="pf-condition">Condition</label>
            <input id="pf-condition" type="text" class="input" value="${escapeHtml(item.condition || "")}" />
          </div>

          <div class="form-field form-field--full">
            <label class="form-label" for="pf-desc">Description</label>
            <textarea id="pf-desc" class="textarea">${escapeHtml(item.description || "")}</textarea>
          </div>

          <div class="form-field form-field--full" style="flex-direction:row; flex-wrap:wrap; gap:1rem;">
            <label class="admin-check-pill"><input id="pf-published" type="checkbox" ${item.isPublished !== false ? "checked" : ""} /> <span>Published on Storefront</span></label>
            <label class="admin-check-pill"><input id="pf-featured" type="checkbox" ${item.featured ? "checked" : ""} /> <span>Featured</span></label>
            <label class="admin-check-pill"><input id="pf-new" type="checkbox" ${item.newArrival ? "checked" : ""} /> <span>New Arrival</span></label>
          </div>

          <div class="form-field form-field--full" style="flex-direction:row; gap:0.75rem; flex-wrap:wrap;">
            <button type="submit" class="btn btn--primary" id="pf-save-btn">
              ${isEdit ? "Save Changes to Supabase" : "Create Product in Supabase"}
            </button>
            <button type="button" class="btn btn--outline" data-goto-section="inventory">Cancel</button>
          </div>
        </form>
      </div>
    `;
  }

  function renderCategories() {
    const categories = window.getCatalogCategories();
    return `
      <div class="admin-kpi-grid">
        ${categories
          .map((cat) => {
            const totalSlots = window.getSlotsPerCategory(cat.id);
            const items = state.products.filter((p) => p.category === cat.id);
            const avail = items.filter((p) => p.availability === "available" && p.isPublished !== false).length;
            const soon = Math.max(0, totalSlots - items.filter((p) => p.isPublished !== false).length);
            return `
              <div class="admin-kpi-card">
                <span class="eyebrow">${escapeHtml(cat.id)}</span>
                <strong style="font-size:1.3rem;">${escapeHtml(cat.name)}</strong>
                <div style="font-size:0.86rem; color:var(--text-muted);">
                  ${avail} Available &bull; ${soon} Soon to Stock<br />${totalSlots} configured slots
                </div>
                <div style="display:flex; gap:0.45rem; flex-wrap:wrap; margin-top:0.5rem;">
                  <button type="button" class="btn btn--outline btn--sm" data-filter-inv-cat="${escapeHtml(cat.id)}">Inventory</button>
                  <button type="button" class="btn btn--primary btn--sm" data-open-slots-cat="${escapeHtml(cat.id)}">Slot Board</button>
                </div>
              </div>
            `;
          })
          .join("")}
      </div>
    `;
  }

  function renderPhotos() {
    return `
      <div class="info-panel">
        <span class="eyebrow">Supabase Storage</span>
        <h2 style="margin:0.25rem 0 0.45rem;">Product Photos Gallery</h2>
        <p style="margin:0 0 1rem; font-size:0.9rem; color:var(--text-muted);">
          Publicly readable from bucket <code>${escapeHtml(window.SupabaseClient.getBucketName())}</code>. Uploads and deletions require admin authorization.
        </p>
        <div class="admin-photo-grid">
          ${state.products
            .map(
              (p) => `
            <div class="admin-photo-card">
              <img src="${escapeHtml(p.images?.[0] || "")}" alt="${escapeHtml(p.name)}" loading="lazy" />
              <strong style="font-size:0.86rem;">${escapeHtml(p.name)}</strong>
              <small style="font-family:var(--font-mono); color:var(--text-muted);">
                ${escapeHtml(p.id)} &bull; ${(p.images || []).length} photo(s)
              </small>
              <button type="button" class="btn btn--outline btn--sm" data-adm-edit="${escapeHtml(p.id)}">Manage Photos</button>
            </div>
          `
            )
            .join("")}
        </div>
      </div>
    `;
  }

  function renderSettings() {
    const cfg = window.STORE_CONFIG;
    return `
      <div class="info-panel">
        <span class="eyebrow">Public Store Settings</span>
        <h2 style="margin:0.25rem 0 0.9rem;">Edit <code>public.store_settings</code></h2>
        <form id="adm-settings-form" class="form-grid">
          <div class="form-field">
            <label class="form-label" for="st-business">Business Name</label>
            <input id="st-business" class="input" type="text" value="${escapeHtml(cfg.businessName)}" required />
          </div>
          <div class="form-field">
            <label class="form-label" for="st-owner">Store Owner Name (Plain Text)</label>
            <input id="st-owner" class="input" type="text" value="${escapeHtml(cfg.storeOwnerName || cfg.ownerReseller || "")}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="st-slots">Display Slots Per Category</label>
            <input id="st-slots" class="input" type="number" min="1" max="100" value="${window.getSlotsPerCategory()}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="st-email">Contact Email</label>
            <input id="st-email" class="input" type="email" value="${escapeHtml(cfg.contactEmail || "")}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="st-phone">Contact Phone</label>
            <input id="st-phone" class="input" type="text" value="${escapeHtml(cfg.contactPhone || "")}" />
          </div>
          <div class="form-field form-field--full">
            <label class="form-label" for="st-about">About Summary</label>
            <textarea id="st-about" class="textarea">${escapeHtml(cfg.aboutSummary || "")}</textarea>
          </div>
          <div class="form-field form-field--full">
            <label class="form-label" for="st-note">Store Announcement (Optional)</label>
            <input id="st-note" class="input" type="text" value="${escapeHtml(cfg.aboutNote || "")}" placeholder="Optional banner note on About page" />
          </div>
          <div class="form-field">
            <label class="form-label" for="st-gcash-name">GCash Account Name (optional)</label>
            <input id="st-gcash-name" class="input" type="text" value="${escapeHtml(cfg.gcash?.accountName || "")}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="st-gcash-number">GCash Account Number (optional)</label>
            <input id="st-gcash-number" class="input" type="text" value="${escapeHtml(cfg.gcash?.accountNumber || "")}" />
          </div>
          <div class="form-field form-field--full">
            <label class="admin-check-pill">
              <input id="st-gcash-enabled" type="checkbox" ${cfg.gcash?.enabled ? "checked" : ""} />
              <span>Enable on-site GCash option at checkout (requires official account details)</span>
            </label>
          </div>
          <div class="form-field form-field--full">
            <button type="submit" class="btn btn--primary">Save Settings to Supabase</button>
          </div>
        </form>
      </div>
    `;
  }

  function renderSlots() {
    const categories = window.getCatalogCategories();
    const totalSlots = window.getSlotsPerCategory(state.slotsCategory);
    const catProducts = state.products.filter((p) => p.category === state.slotsCategory);
    const bySlot = new Map();
    catProducts.forEach((p) => {
      if (p.slotNumber) bySlot.set(p.slotNumber, p);
    });

    const tiles = [];
    for (let s = 1; s <= totalSlots; s++) {
      const p = bySlot.get(s);
      if (p) {
        tiles.push(`
          <div class="admin-slot-tile">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <strong style="font-family:var(--font-mono);">SLOT ${String(s).padStart(2, "0")}</strong>
              <span class="badge ${p.availability === "available" ? "badge--available" : "badge--sold"}">${escapeHtml(p.availability === "available" ? "Live" : p.availability)}</span>
            </div>
            <img src="${escapeHtml(p.images?.[0] || "")}" alt="${escapeHtml(p.name)}" style="width:100%; aspect-ratio:4/5; object-fit:contain; background:#fff; border-radius:4px;" />
            <strong style="font-size:0.78rem;">${escapeHtml(p.name)}</strong>
            <button type="button" class="btn btn--outline btn--sm" data-adm-edit="${escapeHtml(p.id)}">Edit</button>
          </div>
        `);
      } else {
        tiles.push(`
          <div class="admin-slot-tile admin-slot-tile--empty">
            <strong style="font-family:var(--font-mono);">SLOT ${String(s).padStart(2, "0")}</strong>
            <span class="badge badge--soon" style="width:fit-content;">Soon to Stock</span>
            <small>Open slot</small>
            <button type="button" class="btn btn--primary btn--sm" data-add-slot-cat="${escapeHtml(state.slotsCategory)}" data-add-slot-num="${s}">+ Fill Slot</button>
          </div>
        `);
      }
    }

    return `
      <div class="filter-pills">
        ${categories
          .map(
            (c) =>
              `<button type="button" class="filter-pill ${
                state.slotsCategory === c.id ? "is-active" : ""
              }" data-slots-tab="${escapeHtml(c.id)}">${escapeHtml(c.name)}</button>`
          )
          .join("")}
      </div>
      <div class="admin-slots-grid">${tiles.join("")}</div>
    `;
  }

  function renderAccount() {
    const mig = buildMigrationPlan();
    return `
      <div class="two-col-grid">
        <div class="info-panel">
          <span class="eyebrow">Authenticated Administrator</span>
          <h2 style="margin:0.25rem 0 0.85rem;">Account &amp; Session</h2>
          <div class="spec-list" style="grid-template-columns:1fr; gap:0.65rem;">
            <div><span class="spec-item__label">Email</span><span class="spec-item__value">${escapeHtml(state.user?.email || "")}</span></div>
            <div><span class="spec-item__label">Role (from admin_users)</span><span class="spec-item__value">${escapeHtml(state.role || "admin")}</span></div>
            <div><span class="spec-item__label">Auth User UUID</span><span class="spec-item__value" style="font-family:var(--font-mono); font-size:0.78rem; word-break:break-all;">${escapeHtml(state.user?.id || "")}</span></div>
          </div>
          <div style="display:flex; gap:0.65rem; flex-wrap:wrap; margin-top:1rem;">
            <button type="button" class="btn btn--dark btn--sm" id="adm-signout-btn">Sign Out</button>
            <button type="button" class="btn btn--outline btn--sm" id="adm-seed-defaults-btn">Seed Missing Default Catalog (${(window.DEFAULT_PRODUCTS || []).length} items)</button>
          </div>
        </div>

        <div class="info-panel">
          <span class="eyebrow">Phase 9 / One-Time Migration</span>
          <h2 style="margin:0.25rem 0 0.65rem;">Import Existing LocalStorage Overrides</h2>
          <p style="font-size:0.88rem; color:var(--text-muted); margin-top:0;">
            Scans this browser for legacy <code>mountain_thrifts_admin_products_v2</code> and <code>mountain_thrifts_admin_config_v1</code> data. Existing Supabase records with newer timestamps are <strong>skipped by default</strong> unless you choose otherwise.
          </p>

          <div class="spec-list" style="margin-bottom:0.9rem;">
            <div><span class="spec-item__label">Local Products Found</span><span class="spec-item__value">${mig.localProducts.length}</span></div>
            <div><span class="spec-item__label">Config Fields Found</span><span class="spec-item__value">${mig.configCount}</span></div>
            <div><span class="spec-item__label">New Inserts</span><span class="spec-item__value">${mig.toInsert.length}</span></div>
            <div><span class="spec-item__label">Potential Conflicts</span><span class="spec-item__value">${mig.conflicts.length}</span></div>
          </div>

          <div style="display:flex; flex-direction:column; gap:0.65rem;">
            <label class="admin-check-pill">
              <input type="checkbox" id="mig-confirm-cb" />
              <span>I confirm importing new local records into Supabase</span>
            </label>
            <label class="admin-check-pill">
              <input type="checkbox" id="mig-overwrite-cb" />
              <span>Overwrite conflicting database records (unchecked = keep DB records)</span>
            </label>
            <div style="display:flex; gap:0.55rem; flex-wrap:wrap;">
              <button type="button" class="btn btn--outline btn--sm" id="mig-backup-btn">Download Local Backup JSON</button>
              <button type="button" class="btn btn--primary btn--sm" id="mig-run-btn" ${
                mig.localProducts.length === 0 && mig.configCount === 0 ? "disabled" : ""
              }>Run Migration</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderOrders() {
    const q = state.orderSearch.trim().toLowerCase();
    const list = (state.orders || []).filter((o) => {
      if (state.orderStatusFilter !== "all" && o.order_status !== state.orderStatusFilter) {
        return false;
      }
      if (q) {
        return [
          o.order_number,
          o.customer_name,
          o.customer_email,
          o.customer_phone,
          o.delivery_barangay,
          o.meetup_location
        ]
          .join(" ")
          .toLowerCase()
          .includes(q);
      }
      return true;
    });

    const selected = state.selectedOrderId
      ? state.orders.find((o) => o.id === state.selectedOrderId)
      : null;

    const detailHtml = selected ? renderOrderDetail(selected) : "";

    return `
      <div class="shop-toolbar" style="margin-bottom:0;">
        <div class="shop-controls-row">
          <input id="adm-order-search" type="search" class="input" placeholder="Search ref, name, email, phone..." value="${escapeHtml(state.orderSearch)}" />
          <select id="adm-order-status-filter" class="select">
            <option value="all" ${state.orderStatusFilter === "all" ? "selected" : ""}>All Order Statuses</option>
            <option value="pending_confirmation" ${state.orderStatusFilter === "pending_confirmation" ? "selected" : ""}>Pending Confirmation</option>
            <option value="confirmed" ${state.orderStatusFilter === "confirmed" ? "selected" : ""}>Confirmed</option>
            <option value="completed" ${state.orderStatusFilter === "completed" ? "selected" : ""}>Completed</option>
            <option value="cancelled" ${state.orderStatusFilter === "cancelled" ? "selected" : ""}>Cancelled</option>
          </select>
        </div>
      </div>

      ${detailHtml}

      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Order Ref</th>
              <th>Customer</th>
              <th>Fulfillment</th>
              <th>Subtotal</th>
              <th>Delivery Fee</th>
              <th>Total</th>
              <th>Order / Payment</th>
              <th>Date</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${
              list.length === 0
                ? `<tr><td colspan="9" style="text-align:center; padding:2rem; color:var(--text-muted);">No matching orders found yet.</td></tr>`
                : list
                    .map((o) => {
                      const feeHtml = o.delivery_fee_pending
                        ? `<span class="admin-order-status admin-order-status--fee-pending">Pending Confirmation</span>`
                        : o.delivery_fee === null || Number(o.delivery_fee) === 0
                        ? `₱0.00`
                        : window.formatPHP(Number(o.delivery_fee));
                      const totalHtml = o.delivery_fee_pending
                        ? `<span>${window.formatPHP(Number(o.subtotal) || 0)}</span><br /><small style="color:var(--rust);">Provisional</small>`
                        : `<strong>${window.formatPHP(Number(o.total) || 0)}</strong>`;
                      const fulLabel =
                        o.fulfillment_method === "delivery"
                          ? `Delivery<br /><small style="color:var(--text-muted);">${escapeHtml(o.delivery_barangay || "Bay, Laguna")}</small>`
                          : `Meet-up<br /><small style="color:var(--text-muted);">${escapeHtml(o.meetup_location || "Bay, Laguna")}</small>`;
                      return `
                        <tr>
                          <td style="font-family:var(--font-mono); font-weight:700;">${escapeHtml(o.order_number)}</td>
                          <td>
                            <strong>${escapeHtml(o.customer_name)}</strong><br />
                            <small style="color:var(--text-muted);">${escapeHtml(o.customer_phone)}</small>
                          </td>
                          <td>${fulLabel}</td>
                          <td style="font-family:var(--font-mono);">${window.formatPHP(Number(o.subtotal) || 0)}</td>
                          <td>${feeHtml}</td>
                          <td style="font-family:var(--font-mono);">${totalHtml}</td>
                          <td>
                            <span class="admin-order-status admin-order-status--${escapeHtml(o.order_status)}">${escapeHtml(String(o.order_status).replace(/_/g, " "))}</span><br />
                            <span class="admin-order-status admin-order-status--${escapeHtml(o.payment_status)}" style="margin-top:0.25rem;">${escapeHtml(String(o.payment_status).replace(/_/g, " "))}</span>
                          </td>
                          <td style="font-size:0.78rem; color:var(--text-muted);">${formatDate(o.created_at)}</td>
                          <td>
                            <button type="button" class="btn btn--outline btn--sm" data-adm-open-order="${escapeHtml(o.id)}">Manage</button>
                          </td>
                        </tr>
                      `;
                    })
                    .join("")
            }
          </tbody>
        </table>
      </div>
    `;
  }

  function renderOrderDetail(order) {
    const items = Array.isArray(order.order_items) ? order.order_items : [];
    return `
      <div class="admin-order-detail">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:1rem; flex-wrap:wrap;">
          <div>
            <span class="eyebrow">Order Detail</span>
            <h2 style="font-size:1.3rem; margin-top:0.2rem; font-family:var(--font-mono);">${escapeHtml(order.order_number)}</h2>
            <small style="color:var(--text-muted);">Submitted ${formatDate(order.created_at)} &bull; Payment: ${escapeHtml(String(order.payment_method || "").replace(/_/g, " ").toUpperCase())}</small>
          </div>
          <button type="button" class="btn btn--outline btn--sm" id="adm-close-order-btn">Close Detail</button>
        </div>

        <div class="spec-list">
          <div>
            <span class="spec-item__label">Customer</span>
            <span class="spec-item__value">${escapeHtml(order.customer_name)}<br /><small>${escapeHtml(order.customer_email)} &bull; ${escapeHtml(order.customer_phone)}</small></span>
          </div>
          <div>
            <span class="spec-item__label">Fulfillment (${escapeHtml(order.fulfillment_method)})</span>
            <span class="spec-item__value">
              ${
                order.fulfillment_method === "delivery"
                  ? `${escapeHtml(order.delivery_barangay)}<br /><small>${escapeHtml(order.delivery_address)}</small>`
                  : `${escapeHtml(order.meetup_location)}<br /><small>${escapeHtml(order.meetup_schedule || "Schedule via Messenger")}</small>`
              }
            </span>
          </div>
        </div>

        ${order.customer_notes ? `<div class="notice-box" style="font-size:0.84rem;"><strong>Customer Notes:</strong> ${escapeHtml(order.customer_notes)}</div>` : ""}

        <div class="admin-order-items">
          ${items
            .map(
              (it) => `
            <div class="admin-order-item-row">
              <img src="${escapeHtml(it.product_image_snapshot || "")}" alt="${escapeHtml(it.product_name_snapshot)}" />
              <div>
                <strong>${escapeHtml(it.product_name_snapshot)}</strong><br />
                <small style="color:var(--text-muted);">Size: ${escapeHtml(it.selected_size || "N/A")} &bull; Qty: ${it.quantity} &times; ${window.formatPHP(Number(it.unit_price) || 0)}</small>
              </div>
              <strong style="font-family:var(--font-mono);">${window.formatPHP(Number(it.line_total) || 0)}</strong>
            </div>
          `
            )
            .join("")}
        </div>

        <form id="adm-order-update-form" data-order-id="${escapeHtml(order.id)}" class="form-grid" style="border-top:1px dashed var(--border-light); padding-top:1rem;">
          <div class="form-field">
            <label class="form-label" for="ord-status">Order Status</label>
            <select id="ord-status" class="select">
              <option value="pending_confirmation" ${order.order_status === "pending_confirmation" ? "selected" : ""}>Pending Confirmation</option>
              <option value="confirmed" ${order.order_status === "confirmed" ? "selected" : ""}>Confirmed</option>
              <option value="completed" ${order.order_status === "completed" ? "selected" : ""}>Completed</option>
              <option value="cancelled" ${order.order_status === "cancelled" ? "selected" : ""}>Cancelled</option>
            </select>
          </div>
          <div class="form-field">
            <label class="form-label" for="ord-pay-status">Payment Status</label>
            <select id="ord-pay-status" class="select">
              <option value="unpaid" ${order.payment_status === "unpaid" ? "selected" : ""}>Unpaid</option>
              <option value="awaiting_verification" ${order.payment_status === "awaiting_verification" ? "selected" : ""}>Awaiting Verification</option>
              <option value="paid" ${order.payment_status === "paid" ? "selected" : ""}>Paid</option>
              <option value="refunded" ${order.payment_status === "refunded" ? "selected" : ""}>Refunded</option>
            </select>
          </div>
          <div class="form-field">
            <label class="form-label" for="ord-delivery-fee">Confirmed Delivery / Meet-up Fee (₱)</label>
            <input id="ord-delivery-fee" type="number" min="0" step="0.01" class="input" placeholder="Leave blank if pending" value="${
              order.delivery_fee === null || order.delivery_fee === undefined ? "" : escapeHtml(order.delivery_fee)
            }" />
          </div>
          <div class="form-field" style="justify-content:flex-end;">
            <button type="submit" class="btn btn--primary" id="adm-order-save-btn">Save Order Update to Supabase</button>
          </div>
        </form>
      </div>
    `;
  }

  function renderDashboard(root) {
    const pendingOrdersCount = (state.orders || []).filter(
      (o) => o.order_status === "pending_confirmation"
    ).length;
    const navItems = [
      { id: "overview", label: "Overview" },
      { id: "orders", label: "Orders", badge: pendingOrdersCount > 0 ? pendingOrdersCount : null },
      { id: "inventory", label: `Inventory (${state.products.length})` },
      { id: "add", label: "+ Add Product" },
      { id: "edit", label: "Edit Product" },
      { id: "categories", label: "Categories" },
      { id: "photos", label: "Product Photos" },
      { id: "settings", label: "Store Settings" },
      { id: "slots", label: "Catalog Slots (20)" },
      { id: "account", label: "Account & Migration" }
    ];

    const sectionTitle = navItems.find((n) => n.id === state.section)?.label || "Overview";
    let bodyHtml = "";
    if (state.section === "overview") bodyHtml = renderOverview();
    else if (state.section === "orders") bodyHtml = renderOrders();
    else if (state.section === "inventory") bodyHtml = renderInventory();
    else if (state.section === "add") bodyHtml = renderProductForm(false);
    else if (state.section === "edit") bodyHtml = renderProductForm(true);
    else if (state.section === "categories") bodyHtml = renderCategories();
    else if (state.section === "photos") bodyHtml = renderPhotos();
    else if (state.section === "settings") bodyHtml = renderSettings();
    else if (state.section === "slots") bodyHtml = renderSlots();
    else bodyHtml = renderAccount();

    root.innerHTML = `
      <div class="admin-layout">
        <aside class="admin-sidebar ${state.sidebarOpen ? "is-open" : ""}" id="admin-sidebar">
          <div class="admin-sidebar-brand">
            <span class="brand-mark" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 44 44" fill="none">
                <path d="M7 33 L18 14 L24 23 L29 16 L37 33 Z" fill="#121613" stroke="#F4F1EA" stroke-width="2.4" stroke-linejoin="round"/>
              </svg>
            </span>
            <div>
              <div class="brand-name" style="font-size:0.88rem;">MOUNTAIN THRIFTS</div>
              <div class="brand-slogan" style="font-size:0.6rem;">PRIVATE ADMIN 2.1</div>
            </div>
          </div>

          <nav class="admin-nav-list" aria-label="Admin Navigation">
            ${navItems
              .map(
                (n) => `
              <button type="button" class="admin-nav-btn ${state.section === n.id ? "is-active" : ""}" data-goto-section="${n.id}">
                <span>${escapeHtml(n.label)}</span>
                ${n.badge ? `<span class="admin-nav-count">${n.badge}</span>` : ""}
              </button>
            `
              )
              .join("")}
          </nav>

          <div class="admin-sidebar-footer">
            <a href="index.html" target="_blank" rel="noopener noreferrer" class="btn btn--outline-light btn--sm btn--full">Open Storefront ↗</a>
            <button type="button" class="btn btn--primary btn--sm btn--full" id="sidebar-signout-btn">Sign Out</button>
          </div>
        </aside>

        <div class="admin-main">
          <header class="admin-topbar">
            <div style="display:flex; align-items:center; gap:0.75rem;">
              <button type="button" class="admin-mobile-menu-btn" id="adm-mobile-menu-btn">Menu</button>
              <strong style="font-family:var(--font-display); font-size:1.1rem;">${escapeHtml(sectionTitle)}</strong>
            </div>
            <div style="display:flex; align-items:center; gap:0.65rem;">
              <span class="admin-badge-live">${state.loadingData ? "Syncing..." : "Supabase Connected"}</span>
              <button type="button" class="btn btn--outline btn--sm" id="adm-refresh-btn">Refresh</button>
            </div>
          </header>

          <div class="admin-content">
            ${bodyHtml}
          </div>
        </div>
      </div>
    `;

    bindDashboardEvents(root);
  }

  function bindDashboardEvents(root) {
    document.getElementById("adm-mobile-menu-btn")?.addEventListener("click", () => {
      state.sidebarOpen = !state.sidebarOpen;
      render();
    });

    document.getElementById("adm-refresh-btn")?.addEventListener("click", () => {
      refreshDashboardData();
    });

    const handleLogout = async () => {
      window.SupabaseProducts.unsubscribeRealtime();
      await window.SupabaseAuth.signOut();
      state.authorized = false;
      state.user = null;
      state.role = null;
      state.products = [];
      clearPendingPreviews();
      showToast("Signed out safely.");
      render();
    };
    document.getElementById("sidebar-signout-btn")?.addEventListener("click", handleLogout);
    document.getElementById("adm-signout-btn")?.addEventListener("click", handleLogout);

    root.querySelectorAll("[data-goto-section]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = btn.getAttribute("data-goto-section");
        if (next === "add") {
          state.prefillSlot = null;
          clearPendingPreviews();
        }
        state.section = next || "overview";
        state.sidebarOpen = false;
        render();
      });
    });

    root.querySelectorAll("[data-adm-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        clearPendingPreviews();
        state.editingProductId = btn.getAttribute("data-adm-edit");
        state.section = "edit";
        render();
      });
    });

    root.querySelectorAll("[data-adm-toggle-pub]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-adm-toggle-pub");
        const target = state.products.find((p) => p.id === id);
        if (!target) return;
        try {
          await window.SupabaseProducts.upsertProduct({
            ...target,
            isPublished: !(target.isPublished !== false)
          });
          showToast(`Updated visibility for "${target.name}".`);
          await refreshDashboardData();
        } catch (err) {
          showToast(err.message, true);
        }
      });
    });

    root.querySelectorAll("[data-adm-delete]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-adm-delete");
        const target = state.products.find((p) => p.id === id);
        if (!target) return;
        if (!window.confirm(`Delete "${target.name}" (${target.id}) permanently?`)) return;
        try {
          for (const url of target.images || []) {
            await window.SupabaseStorage.deleteProductImageByUrl(url).catch(() => {});
          }
          await window.SupabaseProducts.deleteProduct(id);
          showToast(`Deleted "${target.name}".`);
          await refreshDashboardData();
        } catch (err) {
          showToast(err.message, true);
        }
      });
    });

    document.getElementById("adm-inv-search")?.addEventListener("input", (e) => {
      state.invSearch = e.target.value;
      render();
    });
    document.getElementById("adm-inv-cat")?.addEventListener("change", (e) => {
      state.invCategory = e.target.value;
      render();
    });
    document.getElementById("adm-inv-status")?.addEventListener("change", (e) => {
      state.invStatus = e.target.value;
      render();
    });

    root.querySelectorAll("[data-filter-inv-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.invCategory = btn.getAttribute("data-filter-inv-cat");
        state.section = "inventory";
        render();
      });
    });

    root.querySelectorAll("[data-open-slots-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.slotsCategory = btn.getAttribute("data-open-slots-cat");
        state.section = "slots";
        render();
      });
    });

    root.querySelectorAll("[data-slots-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.slotsCategory = btn.getAttribute("data-slots-tab");
        render();
      });
    });

    root.querySelectorAll("[data-add-slot-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        clearPendingPreviews();
        state.prefillSlot = {
          category: btn.getAttribute("data-add-slot-cat"),
          slotNumber: parseInt(btn.getAttribute("data-add-slot-num") || "1", 10)
        };
        state.section = "add";
        render();
      });
    });

    // File pickers with live preview
    const bindFilePreview = (inputId, slotKey) => {
      document.getElementById(inputId)?.addEventListener("change", (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          window.SupabaseStorage.validateImageFile(file);
        } catch (err) {
          showToast(err.message, true);
          e.target.value = "";
          return;
        }
        if (state.previewUrls[slotKey]) URL.revokeObjectURL(state.previewUrls[slotKey]);
        state.pendingFiles[slotKey] = file;
        state.previewUrls[slotKey] = URL.createObjectURL(file);
        render();
      });
    };
    bindFilePreview("pf-file-front", "front");
    bindFilePreview("pf-file-back", "back");

    document.getElementById("pf-remove-front-btn")?.addEventListener("click", async () => {
      const url = document.getElementById("pf-url-front")?.value || "";
      if (url) await window.SupabaseStorage.deleteProductImageByUrl(url).catch(() => {});
      const inp = document.getElementById("pf-url-front");
      if (inp) inp.value = "";
      state.pendingFiles.front = null;
      showToast("Front image removed — click Save Changes to update the product.");
    });

    document.getElementById("pf-remove-back-btn")?.addEventListener("click", async () => {
      const url = document.getElementById("pf-url-back")?.value || "";
      if (url) await window.SupabaseStorage.deleteProductImageByUrl(url).catch(() => {});
      const inp = document.getElementById("pf-url-back");
      if (inp) inp.value = "";
      state.pendingFiles.back = null;
      showToast("Back image removed — click Save Changes to update the product.");
    });

    // Product form submit
    document.getElementById("adm-product-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const saveBtn = document.getElementById("pf-save-btn");
      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.textContent = "Saving...";
      }

      try {
        const id = document.getElementById("pf-id")?.value.trim();
        const category = document.getElementById("pf-category")?.value;
        const name = document.getElementById("pf-name")?.value.trim();
        const rawPrice = document.getElementById("pf-price")?.value.trim();
        const rawStock = document.getElementById("pf-stock")?.value.trim();
        const slotNumber = Math.max(1, parseInt(document.getElementById("pf-slot")?.value || "1", 10));
        const availability = document.getElementById("pf-availability")?.value || "available";
        const brand = document.getElementById("pf-brand")?.value.trim() || "";
        const condition = document.getElementById("pf-condition")?.value.trim() || "";
        const description = document.getElementById("pf-desc")?.value.trim() || "";
        const isPublished = Boolean(document.getElementById("pf-published")?.checked);
        const featured = Boolean(document.getElementById("pf-featured")?.checked);
        const newArrival = Boolean(document.getElementById("pf-new")?.checked);

        const checkedSizes = Array.from(root.querySelectorAll('input[name="pf-sizes"]:checked')).map((c) => c.value);
        const customSizes = (document.getElementById("pf-custom-sizes")?.value || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        const availableSizes = [...new Set([...checkedSizes, ...customSizes])];

        let frontUrl = document.getElementById("pf-url-front")?.value.trim() || "";
        let backUrl = document.getElementById("pf-url-back")?.value.trim() || "";

        if (state.pendingFiles.front) {
          const uploaded = await window.SupabaseStorage.uploadProductImage(state.pendingFiles.front, category, id, "front");
          frontUrl = uploaded.publicUrl;
        }
        if (state.pendingFiles.back) {
          const uploaded = await window.SupabaseStorage.uploadProductImage(state.pendingFiles.back, category, id, "back");
          backUrl = uploaded.publicUrl;
        }

        const images = [frontUrl, backUrl].filter(Boolean);
        await window.SupabaseProducts.upsertProduct({
          id,
          name,
          category,
          brand,
          price: rawPrice === "" ? null : Number(rawPrice),
          stockQuantity: rawStock === "" ? null : Math.floor(Number(rawStock)),
          slotNumber,
          availability,
          availableSizes,
          condition,
          description,
          images,
          imageAlts: images.map((_, i) => `${name}${images.length > 1 ? ` — ${i === 0 ? "front" : "back"} view` : ""}`),
          isPublished,
          featured,
          newArrival
        });

        clearPendingPreviews();
        state.section = "inventory";
        showToast(`Saved "${name}" to Supabase.`);
        await refreshDashboardData();
      } catch (err) {
        showToast(err.message || "Failed to save product.", true);
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.textContent = "Save Changes";
        }
      }
    });

    // Order filters & detail actions
    document.getElementById("adm-order-search")?.addEventListener("input", (e) => {
      state.orderSearch = e.target.value;
      render();
    });
    document.getElementById("adm-order-status-filter")?.addEventListener("change", (e) => {
      state.orderStatusFilter = e.target.value;
      render();
    });
    root.querySelectorAll("[data-adm-open-order]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedOrderId = btn.getAttribute("data-adm-open-order");
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });
    document.getElementById("adm-close-order-btn")?.addEventListener("click", () => {
      state.selectedOrderId = null;
      render();
    });
    document.getElementById("adm-order-update-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const orderId = e.currentTarget.getAttribute("data-order-id");
      const order = state.orders.find((o) => o.id === orderId);
      if (!order) return;
      const saveBtn = document.getElementById("adm-order-save-btn");
      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.textContent = "Saving...";
      }
      try {
        const rawFee = document.getElementById("ord-delivery-fee")?.value.trim();
        const subtotal = Number(order.subtotal) || 0;
        const hasNumericFee = rawFee !== "" && Number.isFinite(Number(rawFee)) && Number(rawFee) >= 0;
        const feeVal = hasNumericFee ? Number(Number(rawFee).toFixed(2)) : null;
        const feePending = order.fulfillment_method === "delivery" && feeVal === null;
        const nextTotal = subtotal + (feeVal || 0);

        await window.SupabaseProducts.updateOrderAdmin(orderId, {
          order_status: document.getElementById("ord-status")?.value,
          payment_status: document.getElementById("ord-pay-status")?.value,
          delivery_fee: feeVal,
          delivery_fee_pending: feePending,
          total: Number(nextTotal.toFixed(2))
        });
        showToast(`Updated order ${order.order_number} in Supabase.`);
        await refreshDashboardData();
      } catch (err) {
        showToast(err.message || "Failed to update order.", true);
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.textContent = "Save Order Update to Supabase";
        }
      }
    });

    // Store settings submit
    document.getElementById("adm-settings-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const nextSlots = Math.max(1, parseInt(document.getElementById("st-slots")?.value || "20", 10));
        await window.SupabaseProducts.saveStoreSettings({
          business_name: document.getElementById("st-business")?.value.trim(),
          owner_reseller: document.getElementById("st-owner")?.value.trim(),
          messenger_url: "",
          instagram_url: "",
          contact_email: document.getElementById("st-email")?.value.trim(),
          contact_phone: document.getElementById("st-phone")?.value.trim(),
          about_summary: document.getElementById("st-about")?.value.trim(),
          about_note: document.getElementById("st-note")?.value.trim(),
          gcash_enabled: Boolean(document.getElementById("st-gcash-enabled")?.checked),
          gcash_account_name: document.getElementById("st-gcash-name")?.value.trim(),
          gcash_account_number: document.getElementById("st-gcash-number")?.value.trim(),
          catalog_config: {
            ...window.STORE_CONFIG.catalog,
            slotsPerCategory: nextSlots
          }
        });
        showToast("Store settings saved to Supabase.");
        await refreshDashboardData();
      } catch (err) {
        showToast(err.message || "Failed to save settings.", true);
      }
    });

    // Seed defaults
    document.getElementById("adm-seed-defaults-btn")?.addEventListener("click", async () => {
      if (!window.confirm("Insert any missing default catalog products into Supabase without overwriting existing records?")) return;
      try {
        await window.SupabaseProducts.upsertProductsBatch(window.DEFAULT_PRODUCTS || [], {
          ignoreDuplicates: true
        });
        showToast("Default catalog seed completed (duplicates skipped).");
        await refreshDashboardData();
      } catch (err) {
        showToast(err.message, true);
      }
    });

    // Backup localStorage JSON
    document.getElementById("mig-backup-btn")?.addEventListener("click", () => {
      const data = detectLocalOverrides();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `mountain-thrifts-local-backup-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("Downloaded local backup JSON.");
    });

    // One-time migration execution
    document.getElementById("mig-run-btn")?.addEventListener("click", async () => {
      const confirmed = Boolean(document.getElementById("mig-confirm-cb")?.checked);
      const overwrite = Boolean(document.getElementById("mig-overwrite-cb")?.checked);
      if (!confirmed) {
        showToast("Please check the confirmation box before migrating.", true);
        return;
      }

      const plan = buildMigrationPlan();
      try {
        const batch = overwrite
          ? [...plan.toInsert, ...plan.toUpdate, ...plan.conflicts.map((c) => c.local)]
          : [...plan.toInsert, ...plan.toUpdate];

        if (batch.length > 0) {
          await window.SupabaseProducts.upsertProductsBatch(batch, {
            ignoreDuplicates: !overwrite
          });
        }

        if (plan.localConfig) {
          await window.SupabaseProducts.saveStoreSettings({
            messenger_url: plan.localConfig.messengerUrl ?? window.STORE_CONFIG.messengerUrl,
            instagram_url: plan.localConfig.instagramUrl ?? window.STORE_CONFIG.instagramUrl,
            contact_email: plan.localConfig.contactEmail ?? window.STORE_CONFIG.contactEmail,
            contact_phone: plan.localConfig.contactPhone ?? window.STORE_CONFIG.contactPhone,
            about_note: plan.localConfig.aboutNote ?? window.STORE_CONFIG.aboutNote
          });
        }

        showToast(`Migrated ${batch.length} product(s) to Supabase.`);
        await refreshDashboardData();
      } catch (err) {
        showToast(err.message || "Migration failed.", true);
      }
    });
  }

  function render() {
    const root = document.getElementById("admin-app");
    if (!root) return;

    const status = window.SupabaseClient.getConfigStatus();
    if (!status.configured) {
      renderSetupRequired(root, status.reason);
      return;
    }

    if (!state.authorized) {
      renderLoginScreen(root);
      return;
    }

    renderDashboard(root);
  }

  async function init() {
    const status = window.SupabaseClient.getConfigStatus();
    if (!status.configured) {
      render();
      return;
    }

    const check = await window.SupabaseAuth.verifyAdminAccess();
    state.authChecked = true;
    if (check.authorized) {
      state.authorized = true;
      state.user = check.user;
      state.role = check.role;
      await refreshDashboardData();
      window.SupabaseProducts.subscribeToRealtime({
        onProductsChange: () => refreshDashboardData(),
        onSettingsChange: () => refreshDashboardData()
      });
    } else if (check.user) {
      await window.SupabaseAuth.signOut();
      state.authError = check.reason;
      render();
    } else {
      render();
    }

    window.SupabaseAuth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        state.authorized = false;
        state.user = null;
        state.role = null;
        render();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
