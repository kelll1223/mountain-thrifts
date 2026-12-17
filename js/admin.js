/**
 * ============================================================================
 * MOUNTAIN THRIFTS — OWNER ADMIN ACCOUNT & INVENTORY MANAGER
 * ============================================================================
 * Provides owner sign-in, live local preview editing of products, prices,
 * sizes, stocks, availability, and store settings, plus one-click export of
 * updated `js/products.js` and `js/config.js` for GitHub/Vercel publishing.
 */

window.Admin = (function () {
  const SESSION_KEY = "mountain_thrifts_admin_session";
  const PRESET_SIZES = [
    "Small",
    "Medium",
    "Large",
    "XL",
    "Freesize (24-36 Waistline)",
    "One Size"
  ];

  let activeTab = "inventory"; // "inventory" | "settings" | "export"
  let filterCat = "all";
  let editingId = null; // null | "__new__" | product.id
  let authError = "";

  function isAuthenticated() {
    try {
      return sessionStorage.getItem(SESSION_KEY) === "authenticated";
    } catch {
      return false;
    }
  }

  function setAuthenticated(val) {
    try {
      if (val) {
        sessionStorage.setItem(SESSION_KEY, "authenticated");
      } else {
        sessionStorage.removeItem(SESSION_KEY);
      }
    } catch {}
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function hasProductOverrides() {
    try {
      return Boolean(localStorage.getItem(window.ADMIN_PRODUCTS_STORAGE_KEY));
    } catch {
      return false;
    }
  }

  function saveProductsList(list) {
    try {
      localStorage.setItem(window.ADMIN_PRODUCTS_STORAGE_KEY, JSON.stringify(list));
    } catch (err) {
      console.warn("Failed to persist admin products:", err);
      window.UI?.showToast("Unable to save changes to browser storage.", true);
      return;
    }
    window.loadActiveProducts();
    window.Cart?.init();
    window.UI?.refreshAllViews?.();
  }

  function saveConfigOverride(partial) {
    let current = {};
    try {
      const raw = localStorage.getItem(window.ADMIN_CONFIG_STORAGE_KEY);
      current = raw ? JSON.parse(raw) : {};
    } catch {
      current = {};
    }
    const merged = {
      ...current,
      ...partial,
      gcash: { ...(current.gcash || {}), ...(partial.gcash || {}) },
      catalog: { ...(current.catalog || {}), ...(partial.catalog || {}) },
      admin: { ...(current.admin || {}), ...(partial.admin || {}) }
    };
    try {
      localStorage.setItem(window.ADMIN_CONFIG_STORAGE_KEY, JSON.stringify(merged));
    } catch (err) {
      console.warn("Failed to save admin config:", err);
      return;
    }
    window.loadActiveStoreConfig();
    window.UI?.refreshAllViews?.();
  }

  function resetAllLocalOverrides() {
    try {
      localStorage.removeItem(window.ADMIN_PRODUCTS_STORAGE_KEY);
      localStorage.removeItem(window.ADMIN_CONFIG_STORAGE_KEY);
    } catch {}
    window.loadActiveStoreConfig();
    window.loadActiveProducts();
    window.Cart?.init();
    window.UI?.refreshAllViews?.();
  }

  function getWorkingProducts() {
    return (window.PRODUCTS || []).map((p) => ({
      ...p,
      availableSizes: Array.isArray(p.availableSizes)
        ? [...p.availableSizes]
        : typeof p.size === "string" && p.size.trim()
        ? p.size.split(",").map((s) => s.trim()).filter(Boolean)
        : []
    }));
  }

  function buildProductsFileExport() {
    const cleanItems = getWorkingProducts().map((item) => {
      const norm = window.normalizeProduct(item) || item;
      return {
        id: norm.id,
        name: norm.name,
        category: norm.category,
        brand: norm.brand,
        price: norm.price,
        description: norm.description,
        availableSizes: norm.availableSizes,
        size: norm.availableSizes.join(", "),
        condition: norm.condition,
        images: norm.images,
        imageAlts: norm.imageAlts,
        availability: norm.availability,
        status: norm.availability,
        stockQuantity: norm.stockQuantity,
        slotNumber: norm.slotNumber,
        featured: Boolean(norm.featured),
        newArrival: Boolean(norm.newArrival)
      };
    });

    return `/**
 * ============================================================================
 * MOUNTAIN THRIFTS — CENTRALIZED PRODUCT CATALOG & 20-SLOT ENGINE
 * ============================================================================
 * Exported from Owner Admin Panel on ${new Date().toISOString()}
 */

window.ADMIN_PRODUCTS_STORAGE_KEY = "mountain_thrifts_admin_products_v2";

window.DEFAULT_PRODUCTS = ${JSON.stringify(cleanItems, null, 2)};

window.loadActiveProducts = function () {
  const cloneDefault = () => JSON.parse(JSON.stringify(window.DEFAULT_PRODUCTS || []));
  try {
    const raw = localStorage.getItem(window.ADMIN_PRODUCTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        window.PRODUCTS = parsed;
        return window.PRODUCTS;
      }
    }
  } catch (err) {
    console.warn("Unable to read admin product overrides from localStorage:", err);
  }
  window.PRODUCTS = cloneDefault();
  return window.PRODUCTS;
};

window.loadActiveProducts();
`;
  }

  function buildConfigOverrideJSON() {
    const cfg = window.STORE_CONFIG;
    return JSON.stringify(
      {
        messengerUrl: cfg.messengerUrl,
        instagramUrl: cfg.instagramUrl,
        contactEmail: cfg.contactEmail,
        contactPhone: cfg.contactPhone,
        aboutNote: cfg.aboutNote,
        gcash: {
          accountName: cfg.gcash?.accountName || "",
          accountNumber: cfg.gcash?.accountNumber || "",
          qrImage: cfg.gcash?.qrImage || ""
        },
        catalog: {
          slotsPerCategory: cfg.catalog?.slotsPerCategory || 20
        },
        admin: {
          username: cfg.admin?.username || "kelonadmin",
          passcode: cfg.admin?.passcode || "kelsmountain2026"
        }
      },
      null,
      2
    );
  }

  function downloadTextFile(filename, content) {
    const blob = new Blob([content], { type: "application/javascript;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function renderLogin(root) {
    root.innerHTML = `
      <div class="admin-login-card info-panel">
        <span class="eyebrow">Owner Access</span>
        <h1 class="section-title" style="margin-top:0.35rem;">Mountain Thrifts Admin</h1>
        <p style="color:var(--text-muted); margin:0.5rem 0 1.25rem; font-size:0.94rem;">
          Sign in to manage product stocks, prices, sizes, availability slots, and store links.
        </p>

        <form id="admin-login-form" style="display:flex; flex-direction:column; gap:0.95rem;">
          <div class="form-field">
            <label class="form-label" for="admin-username-input">Admin Username</label>
            <input id="admin-username-input" type="text" class="input" autocomplete="username" value="admin" required />
          </div>
          <div class="form-field">
            <label class="form-label" for="admin-passcode-input">Admin Passcode</label>
            <input id="admin-passcode-input" type="password" class="input" autocomplete="current-password" placeholder="Enter owner passcode" required />
          </div>
          ${
            authError
              ? `<div class="notice-box notice-box--danger">${escapeHtml(authError)}</div>`
              : ""
          }
          <div style="display:flex; gap:0.75rem; flex-wrap:wrap;">
            <button type="submit" class="btn btn--primary">Sign In to Admin</button>
            <button type="button" class="btn btn--outline" id="admin-back-home-btn">Back to Storefront</button>
          </div>
        </form>

        <div class="notice-box" style="margin-top:1.35rem; font-size:0.84rem;">
          <strong>Static Storefront Note:</strong> Default credentials are configured in <code>js/config.js</code> (default username: <code>admin</code>, passcode: <code>mountain2026</code>). Change the passcode in <code>js/config.js</code> before promoting your public site.
        </div>
      </div>
    `;

    document.getElementById("admin-back-home-btn")?.addEventListener("click", () => {
      window.UI?.navigateTo("home");
    });

    document.getElementById("admin-login-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const user = (document.getElementById("admin-username-input")?.value || "").trim();
      const pass = document.getElementById("admin-passcode-input")?.value || "";
      const expectedUser = window.STORE_CONFIG?.admin?.username || "admin";
      const expectedPass = window.STORE_CONFIG?.admin?.passcode || "mountain2026";

      if (user === expectedUser && pass === expectedPass) {
        authError = "";
        setAuthenticated(true);
        window.UI?.showToast("Signed in to Mountain Thrifts Owner Admin.");
        render();
      } else {
        authError = "Invalid username or passcode. Check js/config.js and try again.";
        render();
      }
    });
  }

  function renderEditorModal() {
    if (!editingId) return "";
    const categories = window.getCatalogCategories();
    const isNew = editingId === "__new__";
    const existing = isNew
      ? {
          id: "",
          name: "",
          category: filterCat !== "all" ? filterCat : "hoodies",
          slotNumber: 1,
          price: null,
          stockQuantity: null,
          availability: "available",
          availableSizes: ["Small", "Medium", "Large"],
          brand: "Print Shown — Confirm via Messenger",
          condition: "Confirm via Messenger",
          description: "",
          images: [""],
          imageAlts: [""],
          featured: true,
          newArrival: true
        }
      : getWorkingProducts().find((p) => p.id === editingId);

    if (!existing) return "";

    const activeSizes = Array.isArray(existing.availableSizes) ? existing.availableSizes : [];

    return `
      <div class="admin-editor-panel info-panel" id="admin-editor-panel">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:1rem; flex-wrap:wrap; margin-bottom:1rem;">
          <div>
            <span class="eyebrow">${isNew ? "Add New Listing" : "Edit Product Details"}</span>
            <h2 style="margin-top:0.2rem;">${
              isNew ? "Add Product to Catalog Slot" : escapeHtml(existing.name)
            }</h2>
          </div>
          <button type="button" class="btn btn--outline btn--sm" id="admin-cancel-edit-btn">Cancel</button>
        </div>

        <form id="admin-product-form" class="form-grid">
          <div class="form-field">
            <label class="form-label" for="ed-id">Product ID *</label>
            <input id="ed-id" class="input" type="text" value="${escapeHtml(existing.id)}" ${
      isNew ? 'placeholder="e.g. hoodie-001"' : "readonly"
    } required />
          </div>
          <div class="form-field">
            <label class="form-label" for="ed-category">Category *</label>
            <select id="ed-category" class="select">
              ${categories
                .map(
                  (c) =>
                    `<option value="${escapeHtml(c.id)}" ${
                      c.id === existing.category ? "selected" : ""
                    }>${escapeHtml(c.name)}</option>`
                )
                .join("")}
            </select>
          </div>

          <div class="form-field form-field--full">
            <label class="form-label" for="ed-name">Product Name *</label>
            <input id="ed-name" class="input" type="text" value="${escapeHtml(existing.name)}" placeholder="e.g. Black Heavyweight Graphic Hoodie" required />
          </div>

          <div class="form-field">
            <label class="form-label" for="ed-slot">Display Slot (1–${window.getSlotsPerCategory()}) *</label>
            <input id="ed-slot" class="input" type="number" min="1" max="${window.getSlotsPerCategory()}" value="${
      existing.slotNumber || 1
    }" required />
          </div>
          <div class="form-field">
            <label class="form-label" for="ed-availability">Availability *</label>
            <select id="ed-availability" class="select">
              <option value="available" ${existing.availability === "available" ? "selected" : ""}>Available</option>
              <option value="sold" ${existing.availability === "sold" ? "selected" : ""}>Sold Out</option>
              <option value="soon_to_stock" ${existing.availability === "soon_to_stock" ? "selected" : ""}>Soon to Stock</option>
            </select>
          </div>

          <div class="form-field">
            <label class="form-label" for="ed-price">Price (₱) — blank for TBD</label>
            <input id="ed-price" class="input" type="number" min="0" step="1" value="${
              existing.price !== null && existing.price !== undefined ? existing.price : ""
            }" placeholder="e.g. 450" />
          </div>
          <div class="form-field">
            <label class="form-label" for="ed-stock">Stock Quantity — blank for Messenger confirm</label>
            <input id="ed-stock" class="input" type="number" min="0" step="1" value="${
              existing.stockQuantity !== null && existing.stockQuantity !== undefined
                ? existing.stockQuantity
                : ""
            }" placeholder="e.g. 3" />
          </div>

          <div class="form-field form-field--full">
            <span class="form-label">Available Sizes</span>
            <div class="admin-size-checks">
              ${PRESET_SIZES.map(
                (sz) => `
                <label class="admin-check-pill">
                  <input type="checkbox" name="ed-sizes" value="${escapeHtml(sz)}" ${
                  activeSizes.includes(sz) ? "checked" : ""
                } />
                  <span>${escapeHtml(sz)}</span>
                </label>
              `
              ).join("")}
            </div>
            <input id="ed-custom-size" class="input" type="text" placeholder="Optional custom sizes (comma-separated)" value="${escapeHtml(
              activeSizes.filter((s) => !PRESET_SIZES.includes(s)).join(", ")
            )}" style="margin-top:0.5rem;" />
          </div>

          <div class="form-field">
            <label class="form-label" for="ed-img-front">Front Image Path *</label>
            <input id="ed-img-front" class="input" type="text" value="${escapeHtml(
              existing.images?.[0] || ""
            )}" placeholder="assets/images/products/..." required />
          </div>
          <div class="form-field">
            <label class="form-label" for="ed-img-back">Back Image Path (Optional)</label>
            <input id="ed-img-back" class="input" type="text" value="${escapeHtml(
              existing.images?.[1] || ""
            )}" placeholder="assets/images/products/..." />
          </div>

          <div class="form-field">
            <label class="form-label" for="ed-condition">Condition</label>
            <input id="ed-condition" class="input" type="text" value="${escapeHtml(existing.condition || "")}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="ed-brand">Brand / Label</label>
            <input id="ed-brand" class="input" type="text" value="${escapeHtml(existing.brand || "")}" />
          </div>

          <div class="form-field form-field--full">
            <label class="form-label" for="ed-desc">Description</label>
            <textarea id="ed-desc" class="textarea">${escapeHtml(existing.description || "")}</textarea>
          </div>

          <div class="form-field form-field--full" style="display:flex; gap:0.75rem; flex-wrap:wrap;">
            <button type="submit" class="btn btn--primary">Save Product Changes</button>
            <button type="button" class="btn btn--outline" id="admin-cancel-edit-btn-2">Cancel</button>
          </div>
        </form>
      </div>
    `;
  }

  function renderInventoryTab() {
    const products = getWorkingProducts();
    const filtered =
      filterCat === "all"
        ? products
        : products.filter((p) => p.category === filterCat);
    const categories = window.getCatalogCategories();

    let totalAvailable = 0;
    let totalSoon = 0;
    let totalSold = 0;
    categories.forEach((c) => {
      const s = window.getCategoryStats(c.id);
      totalAvailable += s.availableCount;
      totalSoon += s.soonToStockCount;
      totalSold += s.soldCount;
    });

    return `
      <div class="admin-stats-grid">
        <div class="admin-stat-card">
          <span class="spec-item__label">Available Items</span>
          <strong class="admin-stat-val">${totalAvailable}</strong>
        </div>
        <div class="admin-stat-card">
          <span class="spec-item__label">Soon to Stock Slots</span>
          <strong class="admin-stat-val">${totalSoon}</strong>
        </div>
        <div class="admin-stat-card">
          <span class="spec-item__label">Sold Out</span>
          <strong class="admin-stat-val">${totalSold}</strong>
        </div>
        <div class="admin-stat-card">
          <span class="spec-item__label">Storage Status</span>
          <strong class="admin-stat-val" style="font-size:0.92rem;">${
            hasProductOverrides() ? "Local Admin Preview Active" : "Default File Data"
          }</strong>
        </div>
      </div>

      ${renderEditorModal()}

      <div class="admin-toolbar">
        <div class="filter-pills">
          <button type="button" class="filter-pill ${filterCat === "all" ? "is-active" : ""}" data-admin-cat="all">All (${products.length})</button>
          ${categories
            .map((c) => {
              const count = products.filter((p) => p.category === c.id).length;
              return `<button type="button" class="filter-pill ${
                filterCat === c.id ? "is-active" : ""
              }" data-admin-cat="${escapeHtml(c.id)}">${escapeHtml(c.name)} (${count})</button>`;
            })
            .join("")}
        </div>
        <button type="button" class="btn btn--primary btn--sm" id="admin-add-product-btn">+ Add Product to Slot</button>
      </div>

      <div class="admin-list">
        ${filtered
          .map((p) => {
            const norm = window.normalizeProduct(p) || p;
            const sizes = norm.availableSizes || [];
            return `
            <div class="admin-product-row" data-admin-row="${escapeHtml(norm.id)}">
              <div class="admin-product-thumb">
                <img src="${escapeHtml(norm.images[0] || "")}" alt="${escapeHtml(norm.name)}" />
              </div>

              <div class="admin-product-info">
                <div style="display:flex; gap:0.45rem; flex-wrap:wrap; align-items:center;">
                  <span class="badge badge--silver">${escapeHtml(window.getCategoryLabel(norm.category))}</span>
                  <span class="badge badge--sample">Slot ${String(norm.slotNumber || 1).padStart(2, "0")}</span>
                </div>
                <strong style="font-size:0.98rem;">${escapeHtml(norm.name)}</strong>
                <div class="admin-inline-sizes">
                  ${PRESET_SIZES.filter((sz) =>
                    norm.category === "shorts"
                      ? sz.includes("Freesize") || sz === "Small" || sz === "Medium" || sz === "Large"
                      : !sz.includes("Freesize")
                  )
                    .map(
                      (sz) => `
                    <label class="admin-check-pill admin-check-pill--sm">
                      <input type="checkbox" data-quick-size="${escapeHtml(norm.id)}" value="${escapeHtml(sz)}" ${
                        sizes.includes(sz) ? "checked" : ""
                      } />
                      <span>${escapeHtml(sz.replace(" (24-36 Waistline)", " 24-36"))}</span>
                    </label>
                  `
                    )
                    .join("")}
                </div>
              </div>

              <div class="admin-product-controls">
                <div class="admin-mini-field">
                  <label>Price (₱)</label>
                  <input type="number" min="0" step="1" class="input" placeholder="TBD" value="${
                    norm.price !== null && norm.price !== undefined ? norm.price : ""
                  }" data-quick-price="${escapeHtml(norm.id)}" />
                </div>
                <div class="admin-mini-field">
                  <label>Stock Qty</label>
                  <input type="number" min="0" step="1" class="input" placeholder="TBD" value="${
                    norm.stockQuantity !== null && norm.stockQuantity !== undefined
                      ? norm.stockQuantity
                      : ""
                  }" data-quick-stock="${escapeHtml(norm.id)}" />
                </div>
                <div class="admin-mini-field">
                  <label>Status</label>
                  <select class="select" data-quick-status="${escapeHtml(norm.id)}">
                    <option value="available" ${norm.availability === "available" ? "selected" : ""}>Available</option>
                    <option value="sold" ${norm.availability === "sold" ? "selected" : ""}>Sold Out</option>
                    <option value="soon_to_stock" ${norm.availability === "soon_to_stock" ? "selected" : ""}>Soon to Stock</option>
                  </select>
                </div>
              </div>

              <div class="admin-product-actions">
                <button type="button" class="btn btn--primary btn--sm" data-quick-save="${escapeHtml(norm.id)}">Save</button>
                <button type="button" class="btn btn--outline btn--sm" data-edit-product="${escapeHtml(norm.id)}">Full Edit</button>
                <button type="button" class="link-danger" data-delete-product="${escapeHtml(norm.id)}">Remove</button>
              </div>
            </div>
          `;
          })
          .join("")}
      </div>
    `;
  }

  function renderSettingsTab() {
    const cfg = window.STORE_CONFIG;
    return `
      <div class="info-panel">
        <span class="eyebrow">Store Configuration</span>
        <h2 style="margin:0.35rem 0 1rem;">Business Links, GCash &amp; Catalog Settings</h2>
        <form id="admin-settings-form" class="form-grid">
          <div class="form-field form-field--full">
            <label class="form-label" for="cfg-messenger">Facebook Messenger URL</label>
            <input id="cfg-messenger" class="input" type="text" value="${escapeHtml(cfg.messengerUrl || "")}" placeholder="https://m.me/yourpage" />
          </div>
          <div class="form-field">
            <label class="form-label" for="cfg-instagram">Instagram URL</label>
            <input id="cfg-instagram" class="input" type="text" value="${escapeHtml(cfg.instagramUrl || "")}" placeholder="https://instagram.com/yourhandle" />
          </div>
          <div class="form-field">
            <label class="form-label" for="cfg-slots">Display Slots Per Category</label>
            <input id="cfg-slots" class="input" type="number" min="1" max="100" value="${
              cfg.catalog?.slotsPerCategory || 20
            }" />
          </div>
          <div class="form-field">
            <label class="form-label" for="cfg-gcash-name">GCash Account Name</label>
            <input id="cfg-gcash-name" class="input" type="text" value="${escapeHtml(cfg.gcash?.accountName || "")}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="cfg-gcash-number">GCash Account Number</label>
            <input id="cfg-gcash-number" class="input" type="text" value="${escapeHtml(cfg.gcash?.accountNumber || "")}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="cfg-email">Contact Email</label>
            <input id="cfg-email" class="input" type="email" value="${escapeHtml(cfg.contactEmail || "")}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="cfg-phone">Contact Phone</label>
            <input id="cfg-phone" class="input" type="text" value="${escapeHtml(cfg.contactPhone || "")}" />
          </div>
          <div class="form-field form-field--full">
            <label class="form-label" for="cfg-admin-pass">Owner Admin Passcode (local preview)</label>
            <input id="cfg-admin-pass" class="input" type="text" value="${escapeHtml(cfg.admin?.passcode || "")}" />
          </div>
          <div class="form-field form-field--full" style="display:flex; gap:0.75rem; flex-wrap:wrap;">
            <button type="submit" class="btn btn--primary">Save Settings to Local Preview</button>
          </div>
        </form>
      </div>
    `;
  }

  function renderExportTab() {
    const exportedCode = buildProductsFileExport();
    return `
      <div class="info-panel">
        <span class="eyebrow">Static Site Publishing</span>
        <h2 style="margin:0.35rem 0 0.75rem;">Publish Your Admin Changes to All Customers</h2>
        <div class="notice-box" style="margin-bottom:1.25rem;">
          <strong>Important Honesty Note:</strong> Because Mountain Thrifts runs as a static site on Vercel with no central database, edits saved in the Admin Panel are stored in <strong>your browser's localStorage</strong> for immediate testing. To make your updated prices, stocks, and sizes visible to every customer online, download the updated <code>js/products.js</code> below, replace it in your project folder, and push to GitHub/Vercel.
        </div>

        <div style="display:flex; gap:0.75rem; flex-wrap:wrap; margin-bottom:1.25rem;">
          <button type="button" class="btn btn--primary" id="admin-download-products-btn">Download Updated js/products.js</button>
          <button type="button" class="btn btn--outline" id="admin-copy-products-btn">Copy Exported JS Code</button>
          <button type="button" class="btn btn--outline" id="admin-download-config-btn">Download Config Override JSON</button>
          <button type="button" class="btn btn--silver" id="admin-reset-defaults-btn">Reset Local Preview to File Defaults</button>
        </div>

        <details open>
          <summary style="cursor:pointer; font-family:var(--font-mono); font-size:0.82rem; color:var(--forest); margin-bottom:0.5rem;">
            Preview Exported js/products.js Data Block
          </summary>
          <textarea id="admin-export-preview" class="receipt-raw-box" readonly style="min-height:240px;">${escapeHtml(
            exportedCode
          )}</textarea>
        </details>
      </div>
    `;
  }

  function bindDashboardEvents(root) {
    document.getElementById("admin-logout-btn")?.addEventListener("click", () => {
      setAuthenticated(false);
      editingId = null;
      window.UI?.showToast("Signed out of Owner Admin.");
      render();
    });

    document.getElementById("admin-view-shop-btn")?.addEventListener("click", () => {
      window.UI?.navigateTo("shop");
    });

    root.querySelectorAll("[data-admin-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTab = btn.getAttribute("data-admin-tab") || "inventory";
        render();
      });
    });

    root.querySelectorAll("[data-admin-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        filterCat = btn.getAttribute("data-admin-cat") || "all";
        render();
      });
    });

    document.getElementById("admin-add-product-btn")?.addEventListener("click", () => {
      editingId = "__new__";
      render();
    });

    const closeEditor = () => {
      editingId = null;
      render();
    };
    document.getElementById("admin-cancel-edit-btn")?.addEventListener("click", closeEditor);
    document.getElementById("admin-cancel-edit-btn-2")?.addEventListener("click", closeEditor);

    root.querySelectorAll("[data-edit-product]").forEach((btn) => {
      btn.addEventListener("click", () => {
        editingId = btn.getAttribute("data-edit-product");
        render();
      });
    });

    root.querySelectorAll("[data-quick-save]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-quick-save");
        const list = getWorkingProducts();
        const target = list.find((p) => p.id === id);
        if (!target) return;

        const priceInput = root.querySelector(`[data-quick-price="${id}"]`);
        const stockInput = root.querySelector(`[data-quick-stock="${id}"]`);
        const statusSelect = root.querySelector(`[data-quick-status="${id}"]`);
        const sizeChecks = Array.from(
          root.querySelectorAll(`[data-quick-size="${id}"]:checked`)
        ).map((cb) => cb.value);

        const rawPrice = priceInput?.value?.trim();
        target.price = rawPrice === "" || rawPrice === undefined ? null : Math.max(0, Number(rawPrice));

        const rawStock = stockInput?.value?.trim();
        target.stockQuantity =
          rawStock === "" || rawStock === undefined ? null : Math.max(0, Math.floor(Number(rawStock)));

        target.availability = statusSelect?.value || "available";
        target.status = target.availability;
        if (target.stockQuantity === 0 && target.availability === "available") {
          target.availability = "sold";
          target.status = "sold";
        }

        target.availableSizes = sizeChecks;
        target.size = sizeChecks.join(", ");

        saveProductsList(list);
        window.UI?.showToast(`Updated "${target.name}" in local preview.`);
        render();
      });
    });

    root.querySelectorAll("[data-delete-product]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-delete-product");
        const list = getWorkingProducts().filter((p) => p.id !== id);
        saveProductsList(list);
        window.UI?.showToast("Listing removed. Its slot is now Soon to Stock.");
        render();
      });
    });

    document.getElementById("admin-product-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const idVal = document.getElementById("ed-id")?.value.trim();
      const catVal = document.getElementById("ed-category")?.value;
      const nameVal = document.getElementById("ed-name")?.value.trim();
      const slotVal = Math.max(1, parseInt(document.getElementById("ed-slot")?.value || "1", 10));
      const availVal = document.getElementById("ed-availability")?.value || "available";
      const rawPrice = document.getElementById("ed-price")?.value.trim();
      const rawStock = document.getElementById("ed-stock")?.value.trim();
      const frontImg = document.getElementById("ed-img-front")?.value.trim();
      const backImg = document.getElementById("ed-img-back")?.value.trim();
      const condVal = document.getElementById("ed-condition")?.value.trim();
      const brandVal = document.getElementById("ed-brand")?.value.trim();
      const descVal = document.getElementById("ed-desc")?.value.trim();

      const checkedSizes = Array.from(
        root.querySelectorAll('input[name="ed-sizes"]:checked')
      ).map((cb) => cb.value);
      const customSizes = (document.getElementById("ed-custom-size")?.value || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const allSizes = [...new Set([...checkedSizes, ...customSizes])];

      if (!idVal || !nameVal || !frontImg) {
        window.UI?.showToast("ID, Product Name, and Front Image Path are required.", true);
        return;
      }

      const list = getWorkingProducts();
      const images = backImg ? [frontImg, backImg] : [frontImg];
      const payload = {
        id: idVal,
        name: nameVal,
        category: catVal,
        brand: brandVal,
        price: rawPrice === "" ? null : Math.max(0, Number(rawPrice)),
        description: descVal,
        availableSizes: allSizes,
        size: allSizes.join(", "),
        condition: condVal,
        images,
        imageAlts: images.map((_, idx) => `${nameVal}${images.length > 1 ? ` view ${idx + 1}` : ""}`),
        availability: availVal,
        status: availVal,
        stockQuantity: rawStock === "" ? null : Math.max(0, Math.floor(Number(rawStock))),
        slotNumber: slotVal,
        featured: true,
        newArrival: true
      };

      const idx = list.findIndex((p) => p.id === idVal);
      if (editingId === "__new__" && idx !== -1) {
        window.UI?.showToast(`Product ID "${idVal}" already exists.`, true);
        return;
      }
      if (idx !== -1) {
        list[idx] = { ...list[idx], ...payload };
      } else {
        list.push(payload);
      }

      editingId = null;
      saveProductsList(list);
      window.UI?.showToast(`Saved "${nameVal}" to local preview.`);
      render();
    });

    document.getElementById("admin-settings-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      saveConfigOverride({
        messengerUrl: document.getElementById("cfg-messenger")?.value.trim() || "YOUR_FACEBOOK_MESSENGER_LINK",
        instagramUrl: document.getElementById("cfg-instagram")?.value.trim() || "",
        contactEmail: document.getElementById("cfg-email")?.value.trim() || "",
        contactPhone: document.getElementById("cfg-phone")?.value.trim() || "",
        gcash: {
          accountName: document.getElementById("cfg-gcash-name")?.value.trim() || "",
          accountNumber: document.getElementById("cfg-gcash-number")?.value.trim() || ""
        },
        catalog: {
          slotsPerCategory: Math.max(1, parseInt(document.getElementById("cfg-slots")?.value || "20", 10))
        },
        admin: {
          passcode: document.getElementById("cfg-admin-pass")?.value || "mountain2026"
        }
      });
      window.UI?.showToast("Store settings saved to local preview.");
      render();
    });

    document.getElementById("admin-download-products-btn")?.addEventListener("click", () => {
      downloadTextFile("products.js", buildProductsFileExport());
      window.UI?.showToast("Downloaded updated products.js.");
    });

    document.getElementById("admin-copy-products-btn")?.addEventListener("click", async () => {
      const code = buildProductsFileExport();
      try {
        await navigator.clipboard.writeText(code);
        window.UI?.showToast("Copied exported js/products.js code.");
      } catch {
        const box = document.getElementById("admin-export-preview");
        box?.select();
        document.execCommand?.("copy");
        window.UI?.showToast("Copied exported code.");
      }
    });

    document.getElementById("admin-download-config-btn")?.addEventListener("click", () => {
      downloadTextFile("config-override.json", buildConfigOverrideJSON());
      window.UI?.showToast("Downloaded config-override.json.");
    });

    document.getElementById("admin-reset-defaults-btn")?.addEventListener("click", () => {
      resetAllLocalOverrides();
      editingId = null;
      window.UI?.showToast("Reset local preview back to project file defaults.");
      render();
    });
  }

  function render() {
    const root = document.getElementById("admin-root");
    if (!root) return;

    if (!isAuthenticated()) {
      renderLogin(root);
      return;
    }

    root.innerHTML = `
      <div class="admin-shell">
        <div class="section-header" style="margin-bottom:1.5rem;">
          <div>
            <span class="eyebrow">Owner Dashboard</span>
            <h1 class="section-title">Inventory &amp; Store Admin</h1>
            <p class="section-subtitle">
              Update prices, stock quantities, T-shirt &amp; shorts sizes, and slot availability. Changes apply immediately in this browser; export <code>js/products.js</code> when ready to deploy.
            </p>
          </div>
          <div style="display:flex; gap:0.65rem; flex-wrap:wrap;">
            <button type="button" class="btn btn--outline btn--sm" id="admin-view-shop-btn">Preview Shop</button>
            <button type="button" class="btn btn--dark btn--sm" id="admin-logout-btn">Sign Out</button>
          </div>
        </div>

        <div class="admin-tabs" role="tablist">
          <button type="button" class="filter-pill ${activeTab === "inventory" ? "is-active" : ""}" data-admin-tab="inventory">Inventory &amp; Stocks</button>
          <button type="button" class="filter-pill ${activeTab === "settings" ? "is-active" : ""}" data-admin-tab="settings">Store Settings</button>
          <button type="button" class="filter-pill ${activeTab === "export" ? "is-active" : ""}" data-admin-tab="export">Publish / Export Files</button>
        </div>

        ${
          activeTab === "inventory"
            ? renderInventoryTab()
            : activeTab === "settings"
            ? renderSettingsTab()
            : renderExportTab()
        }
      </div>
    `;

    bindDashboardEvents(root);
  }

  return {
    render,
    buildProductsFileExport,
    isAuthenticated
  };
})();
