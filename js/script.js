/**
 * ============================================================================
 * MOUNTAIN THRIFTS — MAIN STOREFRONT & UI CONTROLLER
 * ============================================================================
 * Handles navigation, product grid rendering, Shop filters/search/sort,
 * Product Detail modal gallery, About/Contact config binding, and toasts.
 */

window.UI = (function () {
  const shopState = {
    category: "all", // "all" | "shirts" | "hoodies" | "earrings"
    search: "",
    collection: "all", // "all" | "available" | "featured" | "new"
    sort: "featured" // "featured" | "price-asc" | "price-desc" | "name-asc"
  };

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(message, isError = false) {
    const region = document.getElementById("toast-region");
    if (!region) return;
    const toast = document.createElement("div");
    toast.className = `toast ${isError ? "toast--error" : ""}`;
    toast.textContent = message;
    region.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3600);
  }

  function navigateTo(viewName) {
    const views = document.querySelectorAll(".page-view");
    const targetId = `view-${viewName}`;
    let found = false;

    views.forEach((v) => {
      if (v.id === targetId) {
        v.classList.remove("hidden");
        found = true;
      } else {
        v.classList.add("hidden");
      }
    });

    if (!found) {
      document.getElementById("view-home")?.classList.remove("hidden");
      viewName = "home";
    }

    document.querySelectorAll(".nav-link").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-nav") === viewName);
    });

    if (viewName === "checkout") {
      window.Checkout.render();
    } else if (viewName === "receipt") {
      window.Receipt.render();
    } else if (viewName === "shop") {
      renderShopGrid();
    }

    closeMobileNav();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openMobileNav() {
    document.getElementById("mobile-nav-drawer")?.classList.remove("hidden");
    document
      .getElementById("open-mobile-nav-btn")
      ?.setAttribute("aria-expanded", "true");
  }

  function closeMobileNav() {
    document.getElementById("mobile-nav-drawer")?.classList.add("hidden");
    document
      .getElementById("open-mobile-nav-btn")
      ?.setAttribute("aria-expanded", "false");
  }

  function createProductCardHTML(product) {
    const purchasable = window.isProductPurchasable(product);
    const isJewelry = product.category === "earrings";
    const imgSrc = product.images[0] || "";

    return `
      <article class="product-card ${isJewelry ? "product-card--jewelry" : ""}">
        <div class="product-card__media" data-open-product="${escapeHtml(product.id)}">
          <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(product.name)}" loading="lazy" />
          <div class="product-card__badges">
            <span class="badge ${purchasable ? "badge--available" : "badge--sold"}">
              ${purchasable ? `Available (${product.stock})` : "Sold Out"}
            </span>
            ${
              product.isSample
                ? `<span class="badge badge--sample">Sample</span>`
                : isJewelry
                ? `<span class="badge badge--silver">Silver / Accessory</span>`
                : ""
            }
          </div>
        </div>
        <div class="product-card__body">
          <div class="product-card__meta">
            <span>${escapeHtml(window.getCategoryLabel(product.category))}</span>
            <span>${escapeHtml(product.size)}</span>
          </div>
          <h3 class="product-card__title" data-open-product="${escapeHtml(product.id)}">
            ${escapeHtml(product.name)}
          </h3>
          <div class="product-card__price">${window.formatPHP(product.price)}</div>
          <div class="product-card__actions">
            <button
              type="button"
              class="btn btn--primary btn--sm"
              data-quick-add="${escapeHtml(product.id)}"
              ${!purchasable ? "disabled" : ""}
            >
              ${purchasable ? "Add to Cart" : "Sold Out"}
            </button>
            <button
              type="button"
              class="btn btn--outline btn--sm"
              data-open-product="${escapeHtml(product.id)}"
            >
              View
            </button>
          </div>
        </div>
      </article>
    `;
  }

  function bindProductGridEvents(container) {
    if (!container) return;

    container.querySelectorAll("[data-open-product]").forEach((el) => {
      el.addEventListener("click", () => {
        openProductModal(el.getAttribute("data-open-product"));
      });
    });

    container.querySelectorAll("[data-quick-add]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-quick-add");
        window.Cart.add(id, 1);
      });
    });
  }

  function renderHomeGrids() {
    const products = window.PRODUCTS || [];
    const featuredGrid = document.getElementById("home-featured-grid");
    const arrivalsGrid = document.getElementById("home-arrivals-grid");

    if (featuredGrid) {
      const featured = products.filter((p) => p.featured).slice(0, 4);
      featuredGrid.innerHTML = featured.map(createProductCardHTML).join("");
      bindProductGridEvents(featuredGrid);
    }

    if (arrivalsGrid) {
      const arrivals = products.filter((p) => p.newArrival).slice(0, 4);
      arrivalsGrid.innerHTML = arrivals.map(createProductCardHTML).join("");
      bindProductGridEvents(arrivalsGrid);
    }
  }

  function renderShopGrid() {
    const grid = document.getElementById("shop-products-grid");
    const emptyState = document.getElementById("shop-empty-state");
    const countLabel = document.getElementById("shop-results-count");
    if (!grid) return;

    let list = [...(window.PRODUCTS || [])];

    if (shopState.category !== "all") {
      list = list.filter((p) => p.category === shopState.category);
    }

    if (shopState.collection === "available") {
      list = list.filter((p) => window.isProductPurchasable(p));
    } else if (shopState.collection === "featured") {
      list = list.filter((p) => p.featured);
    } else if (shopState.collection === "new") {
      list = list.filter((p) => p.newArrival);
    }

    const q = shopState.search.trim().toLowerCase();
    if (q) {
      list = list.filter((p) =>
        [p.name, p.description, p.brand, p.size, p.condition, window.getCategoryLabel(p.category)]
          .join(" ")
          .toLowerCase()
          .includes(q)
      );
    }

    if (shopState.sort === "price-asc") {
      list.sort((a, b) => a.price - b.price);
    } else if (shopState.sort === "price-desc") {
      list.sort((a, b) => b.price - a.price);
    } else if (shopState.sort === "name-asc") {
      list.sort((a, b) => a.name.localeCompare(b.name));
    } else {
      list.sort((a, b) => Number(b.featured) - Number(a.featured));
    }

    document.querySelectorAll("[data-filter-category]").forEach((pill) => {
      pill.classList.toggle(
        "is-active",
        pill.getAttribute("data-filter-category") === shopState.category
      );
    });

    if (countLabel) {
      countLabel.textContent = `Showing ${list.length} ${list.length === 1 ? "product" : "products"}`;
    }

    if (list.length === 0) {
      grid.innerHTML = "";
      emptyState?.classList.remove("hidden");
    } else {
      emptyState?.classList.add("hidden");
      grid.innerHTML = list.map(createProductCardHTML).join("");
      bindProductGridEvents(grid);
    }
  }

  function openProductModal(productId) {
    const product = window.getProductById(productId);
    const modal = document.getElementById("product-modal");
    const body = document.getElementById("product-modal-body");
    if (!product || !modal || !body) return;

    const purchasable = window.isProductPurchasable(product);
    let selectedQty = 1;

    body.innerHTML = `
      <div class="modal-gallery">
        <div class="modal-main-img">
          <img id="modal-active-img" src="${escapeHtml(product.images[0] || "")}" alt="${escapeHtml(product.name)}" />
        </div>
        ${
          product.images.length > 1
            ? `
          <div class="modal-thumbs">
            ${product.images
              .map(
                (src, idx) => `
              <button type="button" class="modal-thumb ${idx === 0 ? "is-active" : ""}" data-thumb-src="${escapeHtml(src)}">
                <img src="${escapeHtml(src)}" alt="${escapeHtml(product.name)} view ${idx + 1}" />
              </button>
            `
              )
              .join("")}
          </div>
        `
            : ""
        }
      </div>

      <div class="modal-details">
        <div style="display:flex; gap:0.5rem; flex-wrap:wrap; align-items:center;">
          <span class="badge ${purchasable ? "badge--available" : "badge--sold"}">
            ${purchasable ? `Available (${product.stock} in stock)` : "Sold Out"}
          </span>
          <span class="badge badge--silver">${escapeHtml(window.getCategoryLabel(product.category))}</span>
          ${product.isSample ? `<span class="badge badge--sample">Sample Inventory</span>` : ""}
        </div>

        <h2 id="modal-product-title" style="font-size:1.65rem;">${escapeHtml(product.name)}</h2>
        <div style="font-family:var(--font-mono); font-size:1.45rem; font-weight:700; color:var(--forest);">
          ${window.formatPHP(product.price)}
        </div>
        <p style="margin:0; color:var(--text-muted);">${escapeHtml(product.description)}</p>

        <div class="spec-list">
          <div>
            <span class="spec-item__label">Category</span>
            <span class="spec-item__value">${escapeHtml(window.getCategoryLabel(product.category))}</span>
          </div>
          <div>
            <span class="spec-item__label">Size</span>
            <span class="spec-item__value">${escapeHtml(product.size)}</span>
          </div>
          <div>
            <span class="spec-item__label">Condition</span>
            <span class="spec-item__value">${escapeHtml(product.condition)}</span>
          </div>
          <div>
            <span class="spec-item__label">Brand / Label</span>
            <span class="spec-item__value">${escapeHtml(product.brand || "Unbranded / Not Specified")}</span>
          </div>
        </div>

        ${
          purchasable
            ? `
          <div style="display:flex; align-items:center; gap:1rem; flex-wrap:wrap; margin-top:0.25rem;">
            <div>
              <span class="spec-item__label" style="margin-bottom:0.25rem;">Quantity</span>
              <div class="qty-control">
                <button type="button" class="qty-btn" id="modal-qty-dec" aria-label="Decrease quantity">&minus;</button>
                <span class="qty-value" id="modal-qty-val">1</span>
                <button type="button" class="qty-btn" id="modal-qty-inc" aria-label="Increase quantity">+</button>
              </div>
            </div>
          </div>

          <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.75rem; margin-top:0.5rem;">
            <button type="button" class="btn btn--primary" id="modal-add-cart-btn">Add to Cart</button>
            <button type="button" class="btn btn--dark" id="modal-buy-now-btn">Buy Now</button>
          </div>
        `
            : `
          <div class="notice-box">
            This item is marked as <strong>Sold Out</strong> and cannot be added to your cart.
          </div>
        `
        }
      </div>
    `;

    modal.classList.remove("hidden");

    body.querySelectorAll("[data-thumb-src]").forEach((thumb) => {
      thumb.addEventListener("click", () => {
        const activeImg = document.getElementById("modal-active-img");
        if (activeImg) activeImg.src = thumb.getAttribute("data-thumb-src");
        body.querySelectorAll(".modal-thumb").forEach((t) => t.classList.remove("is-active"));
        thumb.classList.add("is-active");
      });
    });

    const qtyValEl = document.getElementById("modal-qty-val");
    document.getElementById("modal-qty-dec")?.addEventListener("click", () => {
      if (selectedQty > 1) {
        selectedQty -= 1;
        if (qtyValEl) qtyValEl.textContent = String(selectedQty);
      }
    });
    document.getElementById("modal-qty-inc")?.addEventListener("click", () => {
      if (selectedQty < Number(product.stock)) {
        selectedQty += 1;
        if (qtyValEl) qtyValEl.textContent = String(selectedQty);
      } else {
        showToast(`Maximum available stock is ${product.stock}.`, true);
      }
    });

    document.getElementById("modal-add-cart-btn")?.addEventListener("click", () => {
      if (window.Cart.add(product.id, selectedQty)) {
        closeProductModal();
        window.Cart.openDrawer();
      }
    });

    document.getElementById("modal-buy-now-btn")?.addEventListener("click", () => {
      if (window.Cart.add(product.id, selectedQty)) {
        closeProductModal();
        window.Checkout.start();
      }
    });
  }

  function closeProductModal() {
    document.getElementById("product-modal")?.classList.add("hidden");
  }

  function renderAboutAndContact() {
    const cfg = window.STORE_CONFIG;

    const homeIntro = document.getElementById("home-brand-intro");
    if (homeIntro) homeIntro.textContent = cfg.aboutSummary;

    const aboutText = document.getElementById("about-summary-text");
    const aboutNote = document.getElementById("about-editable-note");
    if (aboutText) aboutText.textContent = cfg.aboutSummary;
    if (aboutNote) aboutNote.textContent = cfg.aboutNote;

    const contactCard = document.getElementById("contact-links-card");
    const meetupCard = document.getElementById("contact-meetup-card");

    const messengerConfigured =
      cfg.messengerUrl &&
      cfg.messengerUrl !== "YOUR_FACEBOOK_MESSENGER_LINK" &&
      /^https?:\/\//i.test(cfg.messengerUrl);

    if (contactCard) {
      contactCard.innerHTML = `
        <span class="eyebrow">Direct Channels</span>
        <h2 style="margin:0.35rem 0 1rem;">Business Contact Links</h2>
        <div style="display:flex; flex-direction:column; gap:0.85rem;">
          <div>
            <strong>Facebook Messenger:</strong><br />
            ${
              messengerConfigured
                ? `<a href="${escapeHtml(cfg.messengerUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn--primary btn--sm" style="margin-top:0.4rem;">Open Messenger</a>`
                : `<div class="notice-box" style="margin-top:0.35rem;">Not yet configured (<code>YOUR_FACEBOOK_MESSENGER_LINK</code> in <code>js/config.js</code>).</div>`
            }
          </div>
          <div>
            <strong>Instagram:</strong><br />
            ${
              cfg.instagramUrl
                ? `<a href="${escapeHtml(cfg.instagramUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn--outline btn--sm" style="margin-top:0.4rem;">Visit Instagram</a>`
                : `<span style="color:var(--text-muted);">Owner can add Instagram URL in <code>js/config.js</code>.</span>`
            }
          </div>
          <div>
            <strong>Email &amp; Phone:</strong><br />
            <span style="color:var(--text-muted);">
              ${
                cfg.contactEmail || cfg.contactPhone
                  ? `${escapeHtml(cfg.contactEmail)} ${escapeHtml(cfg.contactPhone)}`
                  : "Optional contact details can be set in js/config.js."
              }
            </span>
          </div>
        </div>
      `;
    }

    if (meetupCard) {
      const muns = (cfg.fulfillment.meetup?.municipalities || [])
        .filter((m) => m.enabled)
        .map((m) => `<li><strong>${escapeHtml(m.name)}</strong> (${m.locations.filter((l) => l.available).length} active public meet-up spot)</li>`)
        .join("");
      meetupCard.innerHTML = `
        <span class="eyebrow eyebrow--dark">Operating Area</span>
        <h2 style="color:var(--white); margin:0.35rem 0 0.85rem;">${escapeHtml(cfg.operatingBase)}</h2>
        <p style="color:#d5dad3; margin-top:0;">
          We arrange public, well-lit meet-ups in configured Laguna areas plus seller-confirmed delivery and pickup.
        </p>
        <ul style="margin:0.5rem 0 1.25rem; padding-left:1.2rem; color:var(--sage);">
          ${muns}
        </ul>
        <button type="button" class="btn btn--primary btn--sm" id="contact-shop-now-btn">Shop Collection</button>
      `;
      document
        .getElementById("contact-shop-now-btn")
        ?.addEventListener("click", () => navigateTo("shop"));
    }
  }

  function resetShopFilters() {
    shopState.category = "all";
    shopState.search = "";
    shopState.collection = "all";
    shopState.sort = "featured";

    const searchInput = document.getElementById("shop-search-input");
    const availSelect = document.getElementById("shop-availability-select");
    const sortSelect = document.getElementById("shop-sort-select");

    if (searchInput) searchInput.value = "";
    if (availSelect) availSelect.value = "all";
    if (sortSelect) sortSelect.value = "featured";
    renderShopGrid();
  }

  function bindGlobalEvents() {
    document.querySelectorAll("[data-nav]").forEach((el) => {
      el.addEventListener("click", (e) => {
        if (el.tagName === "A") e.preventDefault();
        navigateTo(el.getAttribute("data-nav"));
      });
    });

    document
      .getElementById("hero-explore-btn")
      ?.addEventListener("click", () => {
        document
          .getElementById("collections-section")
          ?.scrollIntoView({ behavior: "smooth" });
      });

    document
      .getElementById("home-featured-shop-btn")
      ?.addEventListener("click", () => {
        shopState.collection = "featured";
        const availSelect = document.getElementById("shop-availability-select");
        if (availSelect) availSelect.value = "featured";
        navigateTo("shop");
      });

    document.querySelectorAll("[data-category-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        shopState.category = btn.getAttribute("data-category-jump");
        navigateTo("shop");
      });
    });

    document.querySelectorAll("[data-filter-category]").forEach((btn) => {
      btn.addEventListener("click", () => {
        shopState.category = btn.getAttribute("data-filter-category");
        renderShopGrid();
      });
    });

    document
      .getElementById("shop-search-input")
      ?.addEventListener("input", (e) => {
        shopState.search = e.target.value;
        renderShopGrid();
      });

    document
      .getElementById("shop-availability-select")
      ?.addEventListener("change", (e) => {
        shopState.collection = e.target.value;
        renderShopGrid();
      });

    document
      .getElementById("shop-sort-select")
      ?.addEventListener("change", (e) => {
        shopState.sort = e.target.value;
        renderShopGrid();
      });

    document
      .getElementById("shop-reset-filters-btn")
      ?.addEventListener("click", resetShopFilters);
    document
      .getElementById("shop-empty-reset-btn")
      ?.addEventListener("click", resetShopFilters);

    // Mobile nav
    document
      .getElementById("open-mobile-nav-btn")
      ?.addEventListener("click", openMobileNav);
    document
      .getElementById("close-mobile-nav-btn")
      ?.addEventListener("click", closeMobileNav);
    document
      .getElementById("mobile-nav-drawer")
      ?.addEventListener("click", (e) => {
        if (e.target.id === "mobile-nav-drawer") closeMobileNav();
      });

    // Cart Drawer
    document
      .getElementById("open-cart-btn")
      ?.addEventListener("click", () => window.Cart.openDrawer());
    document
      .getElementById("close-cart-btn")
      ?.addEventListener("click", () => window.Cart.closeDrawer());
    document
      .getElementById("cart-continue-btn")
      ?.addEventListener("click", () => window.Cart.closeDrawer());
    document
      .getElementById("cart-drawer-backdrop")
      ?.addEventListener("click", (e) => {
        if (e.target.id === "cart-drawer-backdrop") window.Cart.closeDrawer();
      });
    document
      .getElementById("cart-checkout-btn")
      ?.addEventListener("click", () => {
        window.Cart.closeDrawer();
        window.Checkout.start();
      });

    // Product Modal
    document
      .getElementById("close-product-modal")
      ?.addEventListener("click", closeProductModal);
    document
      .getElementById("product-modal")
      ?.addEventListener("click", (e) => {
        if (e.target.id === "product-modal") closeProductModal();
      });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeProductModal();
        window.Cart.closeDrawer();
        closeMobileNav();
      }
    });
  }

  function init() {
    const yearEl = document.getElementById("footer-year");
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    window.Cart.init();
    renderHomeGrids();
    renderShopGrid();
    renderAboutAndContact();
    bindGlobalEvents();
  }

  return {
    init,
    navigateTo,
    showToast,
    openProductModal
  };
})();

document.addEventListener("DOMContentLoaded", () => {
  window.UI.init();
});
