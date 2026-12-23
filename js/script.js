/**
 * ============================================================================
 * MOUNTAIN THRIFTS — MAIN STOREFRONT & UI CONTROLLER
 * ============================================================================
 * Handles navigation, 20-slot category rendering, Shop filters/search/sort,
 * Product Detail modal gallery, About/Contact config binding, and toasts.
 */

window.UI = (function () {
  const shopState = {
    category: "all", // "all" | "shirts" | "hoodies" | "shorts" | "earrings"
    search: "",
    collection: "all", // "all" | "available" | "soon_to_stock"
    sort: "slot" // "slot" | "featured" | "price-asc" | "price-desc" | "name-asc"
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
    } else if (viewName === "auth") {
      window.CustomerAuth?.renderAuthView();
    }

    closeMobileNav();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openMobileNav() {
    document.getElementById("mobile-nav-drawer")?.classList.remove("hidden");
    document
      .getElementById("open-mobile-nav-btn")
      ?.setAttribute("aria-expanded", "true");
    document.body.classList.add("no-scroll");
    document.getElementById("close-mobile-nav-btn")?.focus();
  }

  function closeMobileNav() {
    document.getElementById("mobile-nav-drawer")?.classList.add("hidden");
    document
      .getElementById("open-mobile-nav-btn")
      ?.setAttribute("aria-expanded", "false");
    document.body.classList.remove("no-scroll");
  }

  function padSlot(num) {
    return String(num || 0).padStart(2, "0");
  }

  function createSoonSlotCardHTML(slot) {
    const catLabel = window.getCategoryLabel(slot.category);
    const totalSlots = window.getSlotsPerCategory(slot.category);
    const slotLabel = `SLOT ${padSlot(slot.slotNumber)}`;

    return `
      <article class="product-card product-card--soon" data-soon-slot="${escapeHtml(slot.id)}">
        <div class="product-card__media product-card__media--soon" aria-label="${escapeHtml(slot.name)} — Soon to Stock">
          <div class="soon-placeholder-stage">
            <svg class="soon-placeholder-crest" width="38" height="38" viewBox="0 0 44 44" fill="none" aria-hidden="true">
              <path
                d="M7 33 L18 14 L24 23 L29 16 L37 33 Z"
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
                stroke-linejoin="round"
              />
            </svg>
            <span class="soon-placeholder-code">${slotLabel} / ${padSlot(totalSlots)}</span>
            <span class="soon-placeholder-note">Upcoming Drop</span>
          </div>
          <div class="product-card__badges">
            <span class="badge badge--soon">Soon to Stock</span>
          </div>
        </div>
        <div class="product-card__body">
          <div class="product-card__meta">
            <span>${escapeHtml(catLabel)}</span>
            <span>${slotLabel}</span>
          </div>
          <h3 class="product-card__title product-card__title--soon">
            ${escapeHtml(slot.name)}
          </h3>
          <div class="product-card__price product-card__price--soon">Restocking Soon</div>
          <div class="product-card__actions product-card__actions--single">
            <button
              type="button"
              class="btn btn--soon btn--sm"
              disabled
              aria-disabled="true"
            >
              Soon to Stock
            </button>
          </div>
        </div>
      </article>
    `;
  }

  function createProductCardHTML(item) {
    if (!item || item.isSlotPlaceholder || item.availability === "soon_to_stock") {
      return createSoonSlotCardHTML(item);
    }

    const purchasable = window.isProductPurchasable(item);
    const isJewelry = item.category === "earrings";
    const imgSrc = item.images[0] || "";
    const imgAlt = item.imageAlts?.[0] || item.name;
    const priceDisplay = window.formatProductPrice(item.price);
    const slotLabel = item.slotNumber ? `SLOT ${padSlot(item.slotNumber)}` : "";
    const statusBadgeClass = purchasable ? "badge--available" : "badge--sold";
    const statusBadgeText = purchasable
      ? typeof item.stockQuantity === "number"
        ? `Available (${item.stockQuantity})`
        : "Available"
      : "Sold Out";

    const sizes = Array.isArray(item.availableSizes) ? item.availableSizes : [];
    const hasMultiSizes = sizes.length > 1;
    const sizePillsHtml =
      sizes.length > 0
        ? `<div class="size-pills-row">${sizes
            .map((sz) => `<span class="size-pill">${escapeHtml(sz)}</span>`)
            .join("")}</div>`
        : "";

    return `
      <article class="product-card ${isJewelry ? "product-card--jewelry" : ""}">
        <div class="product-card__media" data-open-product="${escapeHtml(item.id)}">
          <img
            src="${escapeHtml(imgSrc)}"
            alt="${escapeHtml(imgAlt)}"
            width="864"
            height="1152"
            loading="lazy"
            decoding="async"
          />
          <div class="product-card__badges">
            <span class="badge ${statusBadgeClass}">${escapeHtml(statusBadgeText)}</span>
            ${
              item.images.length > 1
                ? `<span class="badge badge--sample">${item.images.length} Photos</span>`
                : isJewelry
                ? `<span class="badge badge--silver">Accessory</span>`
                : ""
            }
          </div>
        </div>
        <div class="product-card__body">
          <div class="product-card__meta">
            <span>${escapeHtml(window.getCategoryLabel(item.category))}</span>
            <span>${escapeHtml(slotLabel || "Streetwear")}</span>
          </div>
          <h3 class="product-card__title" data-open-product="${escapeHtml(item.id)}">
            ${escapeHtml(item.name)}
          </h3>
          ${sizePillsHtml}
          <div class="product-card__price ${item.price === null ? "product-card__price--tbd" : ""}">
            ${escapeHtml(priceDisplay)}
          </div>
          <div class="product-card__actions">
            ${
              purchasable
                ? `<button
                    type="button"
                    class="btn btn--primary btn--sm"
                    data-add-cart="${escapeHtml(item.id)}"
                  >
                    ADD TO CART
                  </button>`
                : `<button
                    type="button"
                    class="btn btn--primary btn--sm"
                    disabled
                    aria-disabled="true"
                  >
                    Sold Out
                  </button>`
            }
            <button
              type="button"
              class="btn btn--outline btn--sm"
              data-open-product="${escapeHtml(item.id)}"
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

    container.querySelectorAll("[data-add-cart]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-add-cart");
        const product = window.getProductById(id);
        if (!product || !window.isProductPurchasable(product)) {
          showToast("This item is currently unavailable.", true);
          return;
        }
        const sizes = Array.isArray(product.availableSizes) ? product.availableSizes : [];
        if (sizes.length > 1) {
          openQuickAddModal(id);
        } else {
          window.Cart.add(id, 1, sizes[0] || "");
        }
      });
    });

    container.querySelectorAll("[data-jump-category-btn]").forEach((btn) => {
      btn.addEventListener("click", () => {
        shopState.category = btn.getAttribute("data-jump-category-btn") || "all";
        renderShopGrid();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });
  }

  function renderHomeGrids() {
    const categories = window.getCatalogCategories();
    categories.forEach((cat) => {
      const stats = window.getCategoryStats(cat.id);
      const badgeEl = document.getElementById(`cat-count-${cat.id}`);
      if (badgeEl) {
        badgeEl.textContent =
          stats.availableCount > 0
            ? `${stats.availableCount} Available • ${stats.totalSlots} Slots`
            : `Soon to Stock • ${stats.totalSlots} Slots`;
        badgeEl.classList.toggle("category-card__status--live", stats.availableCount > 0);
      }
    });

    const featuredGrid = document.getElementById("home-featured-grid");
    if (featuredGrid) {
      const shirtPicks = window.getAvailableProducts("shirts").slice(0, 4);
      const shortPicks = window.getAvailableProducts("shorts").slice(0, 4);
      const showcase = [...shirtPicks, ...shortPicks];
      featuredGrid.innerHTML = showcase.map(createProductCardHTML).join("");
      bindProductGridEvents(featuredGrid);
    }

    const upcomingGrid = document.getElementById("home-upcoming-grid");
    if (upcomingGrid) {
      const upcomingCats = categories.filter(
        (cat) => window.getCategoryStats(cat.id).availableCount === 0
      );
      upcomingGrid.innerHTML = upcomingCats
        .map((cat) => {
          const stats = window.getCategoryStats(cat.id);
          return `
            <article class="upcoming-card">
              <div class="upcoming-card__head">
                <span class="badge badge--soon">Soon to Stock</span>
                <span class="upcoming-card__slots">${stats.totalSlots} Slots</span>
              </div>
              <h3 class="upcoming-card__title">${escapeHtml(cat.name)}</h3>
              <p class="upcoming-card__desc">${escapeHtml(cat.description)}</p>
              <button
                type="button"
                class="btn btn--outline btn--sm"
                data-home-upcoming-jump="${escapeHtml(cat.id)}"
              >
                Preview ${stats.totalSlots} Slots &rarr;
              </button>
            </article>
          `;
        })
        .join("");

      upcomingGrid.querySelectorAll("[data-home-upcoming-jump]").forEach((btn) => {
        btn.addEventListener("click", () => {
          shopState.category = btn.getAttribute("data-home-upcoming-jump") || "all";
          navigateTo("shop");
        });
      });
    }
  }

  function sortItems(items, sortMode) {
    const copy = [...items];
    if (sortMode === "price-asc") {
      copy.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
    } else if (sortMode === "price-desc") {
      copy.sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
    } else if (sortMode === "name-asc") {
      copy.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortMode === "featured") {
      copy.sort(
        (a, b) =>
          Number(b.featured) - Number(a.featured) ||
          (a.slotNumber || 999) - (b.slotNumber || 999)
      );
    } else {
      copy.sort((a, b) => (a.slotNumber || 999) - (b.slotNumber || 999));
    }
    return copy;
  }

  function matchesSearch(item, query) {
    if (!query) return true;
    return [
      item.name,
      item.description,
      item.brand,
      item.size,
      item.condition,
      window.getCategoryLabel(item.category),
      `slot ${padSlot(item.slotNumber)}`
    ]
      .join(" ")
      .toLowerCase()
      .includes(query);
  }

  function updateCategoryPillsAndBanner() {
    const categories = window.getCatalogCategories();
    let totalAvailableAll = 0;
    let totalSoonAll = 0;
    let totalSlotsAll = 0;

    categories.forEach((cat) => {
      const stats = window.getCategoryStats(cat.id);
      totalAvailableAll += stats.availableCount;
      totalSoonAll += stats.soonToStockCount;
      totalSlotsAll += stats.totalSlots;

      const pillCountEl = document.getElementById(`pill-count-${cat.id}`);
      if (pillCountEl) {
        pillCountEl.textContent = `${stats.availableCount}/${stats.totalSlots}`;
      }
    });

    const allPillEl = document.getElementById("pill-count-all");
    if (allPillEl) {
      allPillEl.textContent = `${totalAvailableAll} Live`;
    }

    document.querySelectorAll("[data-filter-category]").forEach((pill) => {
      const isActive = pill.getAttribute("data-filter-category") === shopState.category;
      pill.classList.toggle("is-active", isActive);
      pill.setAttribute("aria-pressed", String(isActive));
    });

    const bannerEl = document.getElementById("shop-category-banner");
    if (!bannerEl) return;

    if (shopState.category === "all") {
      bannerEl.innerHTML = `
        <div>
          <span class="eyebrow">All Categories</span>
          <h2 class="shop-category-banner__title">Full Storefront Catalog</h2>
          <p class="shop-category-banner__desc">
            Browse available drops ready for checkout and inspect all ${totalSlotsAll} configured catalog slots across ${categories.length} categories.
          </p>
        </div>
        <div class="shop-category-banner__stats">
          <span class="stat-chip stat-chip--live">${totalAvailableAll} Available</span>
          <span class="stat-chip">${totalSoonAll} Soon to Stock</span>
          <span class="stat-chip">${totalSlotsAll} Total Slots</span>
        </div>
      `;
    } else {
      const activeCat = categories.find((c) => c.id === shopState.category);
      const stats = window.getCategoryStats(shopState.category);
      bannerEl.innerHTML = `
        <div>
          <span class="eyebrow">Category / ${stats.totalSlots}-Slot Board</span>
          <h2 class="shop-category-banner__title">${escapeHtml(activeCat?.name || window.getCategoryLabel(shopState.category))}</h2>
          <p class="shop-category-banner__desc">${escapeHtml(activeCat?.description || "")}</p>
        </div>
        <div class="shop-category-banner__stats">
          <span class="stat-chip ${stats.availableCount > 0 ? "stat-chip--live" : ""}">
            ${stats.availableCount} Available
          </span>
          <span class="stat-chip">${stats.soonToStockCount} Soon to Stock</span>
          <span class="stat-chip">${stats.totalSlots} Slots</span>
        </div>
      `;
    }
  }

  function renderShopGrid() {
    const sectionsEl = document.getElementById("shop-catalog-sections");
    const emptyState = document.getElementById("shop-empty-state");
    const countLabel = document.getElementById("shop-results-count");
    if (!sectionsEl) return;

    updateCategoryPillsAndBanner();

    const q = shopState.search.trim().toLowerCase();
    const categories = window.getCatalogCategories();
    const targetCategories =
      shopState.category === "all"
        ? categories
        : categories.filter((c) => c.id === shopState.category);

    let totalShown = 0;
    const htmlBlocks = [];

    if (shopState.category !== "all") {
      // Single-category 20-slot view: clear Available Now + Soon to Stock subsections
      const slots = window.getCategorySlots(shopState.category).filter((item) => {
        if (shopState.collection === "available" && !window.isProductPurchasable(item)) {
          return false;
        }
        if (shopState.collection === "soon_to_stock" && item.availability !== "soon_to_stock") {
          return false;
        }
        return matchesSearch(item, q);
      });

      const availableList = sortItems(
        slots.filter((item) => window.isProductPurchasable(item)),
        shopState.sort
      );
      const soldList = slots.filter((item) => item.availability === "sold");
      const soonList = slots.filter((item) => item.availability === "soon_to_stock");
      const activeList = [...availableList, ...soldList];

      totalShown = slots.length;

      if (activeList.length > 0) {
        htmlBlocks.push(`
          <div class="shop-subsection">
            <div class="shop-subsection-header">
              <div>
                <span class="eyebrow">Ready to Order</span>
                <h3 class="shop-subsection-title">Available ${escapeHtml(
                  window.getCategoryLabel(shopState.category)
                )} (${availableList.length})</h3>
              </div>
            </div>
            <div class="products-grid">
              ${activeList.map(createProductCardHTML).join("")}
            </div>
          </div>
        `);
      }

      if (soonList.length > 0) {
        htmlBlocks.push(`
          <div class="shop-subsection">
            <div class="shop-subsection-header">
              <div>
                <span class="eyebrow">Upcoming Inventory</span>
                <h3 class="shop-subsection-title">Soon to Stock Slots (${soonList.length} of ${window.getSlotsPerCategory(
                  shopState.category
                )})</h3>
              </div>
              <span class="shop-subsection-note">Display placeholders only &bull; Not orderable</span>
            </div>
            <div class="products-grid">
              ${soonList.map(createSoonSlotCardHTML).join("")}
            </div>
          </div>
        `);
      }
    } else {
      // "All Products" view: Show Available Now first, then per-category Upcoming boards
      const allMatchingSlots = targetCategories.flatMap((cat) =>
        window.getCategorySlots(cat.id).filter((item) => {
          if (shopState.collection === "available" && !window.isProductPurchasable(item)) {
            return false;
          }
          if (shopState.collection === "soon_to_stock" && item.availability !== "soon_to_stock") {
            return false;
          }
          return matchesSearch(item, q);
        })
      );

      totalShown = allMatchingSlots.length;

      const availableAll = sortItems(
        allMatchingSlots.filter((item) => window.isProductPurchasable(item)),
        shopState.sort
      );
      const soldAll = allMatchingSlots.filter((item) => item.availability === "sold");
      const activeAll = [...availableAll, ...soldAll];

      if (activeAll.length > 0) {
        htmlBlocks.push(`
          <div class="shop-subsection">
            <div class="shop-subsection-header">
              <div>
                <span class="eyebrow">In Stock Now</span>
                <h3 class="shop-subsection-title">Available Products (${availableAll.length})</h3>
              </div>
            </div>
            <div class="products-grid">
              ${activeAll.map(createProductCardHTML).join("")}
            </div>
          </div>
        `);
      }

      if (shopState.collection !== "available") {
        const upcomingSections = targetCategories
          .map((cat) => {
            const catSoon = allMatchingSlots.filter(
              (item) => item.category === cat.id && item.availability === "soon_to_stock"
            );
            if (catSoon.length === 0) return "";
            const totalCatSlots = window.getSlotsPerCategory(cat.id);
            const openAttr =
              shopState.collection === "soon_to_stock" || Boolean(q) ? "open" : "";

            return `
              <details class="soon-category-details" ${openAttr}>
                <summary class="soon-category-summary">
                  <div>
                    <strong>${escapeHtml(cat.name)}</strong>
                    <span class="soon-category-summary__meta">
                      ${catSoon.length} Soon to Stock &bull; ${totalCatSlots} Total Slots
                    </span>
                  </div>
                  <div class="soon-category-summary__actions">
                    <span class="badge badge--soon">Preview Slots</span>
                  </div>
                </summary>
                <div class="soon-category-body">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:0.75rem; flex-wrap:wrap; margin-bottom:1rem;">
                    <span style="font-size:0.86rem; color:var(--text-muted);">
                      ${escapeHtml(cat.description)}
                    </span>
                    <button
                      type="button"
                      class="btn btn--outline btn--sm"
                      data-jump-category-btn="${escapeHtml(cat.id)}"
                    >
                      Open ${escapeHtml(cat.name)} (${totalCatSlots} Slots) &rarr;
                    </button>
                  </div>
                  <div class="products-grid">
                    ${catSoon.map(createSoonSlotCardHTML).join("")}
                  </div>
                </div>
              </details>
            `;
          })
          .filter(Boolean);

        if (upcomingSections.length > 0) {
          htmlBlocks.push(`
            <div class="shop-subsection">
              <div class="shop-subsection-header">
                <div>
                  <span class="eyebrow">20-Slot Rotation</span>
                  <h3 class="shop-subsection-title">Upcoming Catalog Slots by Category</h3>
                </div>
                <span class="shop-subsection-note">Expand a category or use the tabs above to view all 20 slots</span>
              </div>
              <div class="soon-accordion-list">
                ${upcomingSections.join("")}
              </div>
            </div>
          `);
        }
      }
    }

    if (countLabel) {
      countLabel.textContent = `Showing ${totalShown} ${totalShown === 1 ? "catalog entry" : "catalog entries"}`;
    }

    if (totalShown === 0 || htmlBlocks.length === 0) {
      sectionsEl.innerHTML = "";
      emptyState?.classList.remove("hidden");
    } else {
      emptyState?.classList.add("hidden");
      sectionsEl.innerHTML = htmlBlocks.join("");
      bindProductGridEvents(sectionsEl);
    }
  }

  function openProductModal(productId) {
    const product = window.getProductById(productId);
    const modal = document.getElementById("product-modal");
    const body = document.getElementById("product-modal-body");
    if (!product || product.isSlotPlaceholder || product.availability === "soon_to_stock" || !modal || !body) {
      return;
    }

    const purchasable = window.isProductPurchasable(product);
    const maxQty = window.getMaxOrderQuantity(product);
    const priceDisplay = window.formatProductPrice(product.price);
    const availableSizes = Array.isArray(product.availableSizes) ? product.availableSizes : [];
    const sizeDisplay =
      availableSizes.length > 0
        ? availableSizes.join(", ")
        : product.size || "Confirmed by Store";
    const conditionDisplay = product.condition || "Confirmed by Store";
    const brandDisplay = product.brand || "Confirmed by Store";
    let selectedQty = 1;
    let selectedSize = availableSizes[0] || product.size || "Confirmed by Store";

    body.innerHTML = `
      <div class="modal-gallery">
        <div class="modal-main-img">
          <img
            id="modal-active-img"
            src="${escapeHtml(product.images[0] || "")}"
            alt="${escapeHtml(product.imageAlts?.[0] || product.name)}"
          />
        </div>
        ${
          product.images.length > 1
            ? `
          <div class="modal-thumbs">
            ${product.images
              .map((src, idx) => {
                const viewLabel =
                  product.images.length === 2
                    ? idx === 0
                      ? "Front"
                      : "Back"
                    : `View ${idx + 1}`;
                return `
                  <button
                    type="button"
                    class="modal-thumb ${idx === 0 ? "is-active" : ""}"
                    data-thumb-src="${escapeHtml(src)}"
                    data-thumb-alt="${escapeHtml(product.imageAlts?.[idx] || `${product.name} ${viewLabel}`)}"
                    aria-label="${escapeHtml(viewLabel)}"
                  >
                    <img src="${escapeHtml(src)}" alt="${escapeHtml(product.imageAlts?.[idx] || product.name)}" />
                  </button>
                `;
              })
              .join("")}
          </div>
        `
            : ""
        }
      </div>

      <div class="modal-details">
        <div style="display:flex; gap:0.5rem; flex-wrap:wrap; align-items:center;">
          <span class="badge ${purchasable ? "badge--available" : "badge--sold"}">
            ${
              purchasable
                ? typeof product.stockQuantity === "number"
                  ? `Available (${product.stockQuantity} in stock)`
                  : "Available"
                : "Sold Out"
            }
          </span>
          <span class="badge badge--silver">${escapeHtml(window.getCategoryLabel(product.category))}</span>
          ${
            product.slotNumber
              ? `<span class="badge badge--sample">Slot ${padSlot(product.slotNumber)}</span>`
              : ""
          }
        </div>

        <h2 id="modal-product-title" style="font-size:1.55rem;">${escapeHtml(product.name)}</h2>
        <div style="font-family:var(--font-mono); font-size:1.35rem; font-weight:700; color:var(--forest);">
          ${escapeHtml(priceDisplay)}${
            product.price === null
              ? ` <span style="font-size:0.78rem; font-weight:500; color:var(--text-muted);">(Confirmed by Store)</span>`
              : ""
          }
        </div>
        <p style="margin:0; color:var(--text-muted);">${escapeHtml(product.description)}</p>

        <div class="spec-list">
          <div>
            <span class="spec-item__label">Category</span>
            <span class="spec-item__value">${escapeHtml(window.getCategoryLabel(product.category))}</span>
          </div>
          <div>
            <span class="spec-item__label">Size</span>
            <span class="spec-item__value">${escapeHtml(sizeDisplay)}</span>
          </div>
          <div>
            <span class="spec-item__label">Condition</span>
            <span class="spec-item__value">${escapeHtml(conditionDisplay)}</span>
          </div>
          <div>
            <span class="spec-item__label">Brand / Label</span>
            <span class="spec-item__value">${escapeHtml(brandDisplay)}</span>
          </div>
        </div>

        ${
          product.category === "shirts"
            ? `
          <div class="editorial-specs" aria-label="Product details">
            <div class="editorial-specs__head">
              <span class="editorial-specs__title">PRODUCT DETAILS</span>
              <span class="editorial-specs__badge">Oversized Tee Spec</span>
            </div>
            <ul class="editorial-specs__list">
              <li>Premium-copy quality</li>
              <li>Oversized fit</li>
              <li>100% cotton fabric</li>
              <li>Heavyweight 255–280 GSM</li>
              ${
                availableSizes.length > 0
                  ? `<li>Sizes: ${escapeHtml(availableSizes.join(" / "))}</li>`
                  : ""
              }
            </ul>
            <p class="editorial-specs__note">
              Supplier-provided specifications (subject to verification). Not an authentic, original, or officially licensed brand release.
            </p>
          </div>
        `
            : ""
        }

        ${
          purchasable
            ? `
          ${
            availableSizes.length > 0
              ? `
            <div class="modal-size-picker">
              <span class="spec-item__label" style="margin-bottom:0.45rem;">Select Size</span>
              <div class="size-options-row" data-size-count="${availableSizes.length}" role="group" aria-label="Available sizes">
                ${availableSizes
                  .map(
                    (sz, idx) => `
                  <button
                    type="button"
                    class="size-option-btn ${idx === 0 ? "is-selected" : ""}"
                    data-modal-size="${escapeHtml(sz)}"
                    aria-pressed="${idx === 0 ? "true" : "false"}"
                  >
                    ${escapeHtml(sz)}
                  </button>
                `
                  )
                  .join("")}
              </div>
            </div>
          `
              : ""
          }
          <div style="display:flex; align-items:center; gap:1rem; flex-wrap:wrap; margin-top:0.25rem;">
            <div>
              <span class="spec-item__label" style="margin-bottom:0.25rem;">Quantity</span>
              <div class="qty-control">
                <button type="button" class="qty-btn" id="modal-qty-dec" aria-label="Decrease quantity">&minus;</button>
                <span class="qty-value" id="modal-qty-val">1</span>
                <button type="button" class="qty-btn" id="modal-qty-inc" aria-label="Increase quantity">+</button>
              </div>
            </div>
            <span style="font-size:0.78rem; color:var(--text-muted);">
              ${
                typeof product.stockQuantity === "number"
                  ? `${product.stockQuantity} unit(s) available`
                  : "Exact piece availability confirmed by Mountain Thrifts"
              }
            </span>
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
    document.body.classList.add("no-scroll");
    document.getElementById("close-product-modal")?.focus();

    body.querySelectorAll("[data-thumb-src]").forEach((thumb) => {
      thumb.addEventListener("click", () => {
        const activeImg = document.getElementById("modal-active-img");
        if (activeImg) {
          activeImg.src = thumb.getAttribute("data-thumb-src");
          activeImg.alt = thumb.getAttribute("data-thumb-alt") || product.name;
        }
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
      if (selectedQty < maxQty) {
        selectedQty += 1;
        if (qtyValEl) qtyValEl.textContent = String(selectedQty);
      } else {
        const capMsg =
          typeof product.stockQuantity === "number"
            ? `Maximum available stock is ${maxQty}.`
            : `Maximum per-order selection is ${maxQty}.`;
        showToast(capMsg, true);
      }
    });

    body.querySelectorAll("[data-modal-size]").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedSize = btn.getAttribute("data-modal-size") || selectedSize;
        body.querySelectorAll("[data-modal-size]").forEach((b) => {
          const isMatch = b === btn;
          b.classList.toggle("is-selected", isMatch);
          b.setAttribute("aria-pressed", String(isMatch));
        });
      });
    });

    document.getElementById("modal-add-cart-btn")?.addEventListener("click", () => {
      if (window.Cart.add(product.id, selectedQty, selectedSize)) {
        closeProductModal();
        window.Cart.openDrawer();
      }
    });

    document.getElementById("modal-buy-now-btn")?.addEventListener("click", () => {
      if (window.Cart.add(product.id, selectedQty, selectedSize)) {
        closeProductModal();
        window.Checkout.start();
      }
    });
  }

  function closeProductModal() {
    document.getElementById("product-modal")?.classList.add("hidden");
    document.body.classList.remove("no-scroll");
  }

  function openQuickAddModal(productId) {
    const product = window.getProductById(productId);
    const modal = document.getElementById("quick-add-modal");
    const body = document.getElementById("quick-add-body");
    if (!product || !window.isProductPurchasable(product) || !modal || !body) {
      showToast("This item is currently unavailable.", true);
      return;
    }

    const sizes = Array.isArray(product.availableSizes) ? product.availableSizes : [];
    const maxQty = window.getMaxOrderQuantity(product);
    let selectedSize = sizes.length === 1 ? sizes[0] : "";
    let selectedQty = 1;

    body.innerHTML = `
      <div class="quick-add-head">
        <img
          src="${escapeHtml(product.images[0] || "")}"
          alt="${escapeHtml(product.imageAlts?.[0] || product.name)}"
          class="quick-add-thumb"
        />
        <div>
          <span class="badge badge--silver">${escapeHtml(window.getCategoryLabel(product.category))}</span>
          <h2 id="quick-add-title" class="quick-add-title">${escapeHtml(product.name)}</h2>
          <div style="font-family:var(--font-mono); font-weight:700; color:var(--forest); font-size:1.05rem;">
            ${escapeHtml(window.formatProductPrice(product.price))}
          </div>
        </div>
      </div>

      ${
        sizes.length > 0
          ? `
        <div class="modal-size-picker" style="margin-bottom:1rem;">
          <span class="spec-item__label" style="margin-bottom:0.45rem;">Choose Available Size *</span>
          <div class="size-options-row" data-size-count="${sizes.length}" role="group" aria-label="Available sizes">
            ${sizes
              .map(
                (sz) => `
              <button
                type="button"
                class="size-option-btn ${selectedSize === sz ? "is-selected" : ""}"
                data-qa-size="${escapeHtml(sz)}"
                aria-pressed="${selectedSize === sz ? "true" : "false"}"
              >
                ${escapeHtml(sz)}
              </button>
            `
              )
              .join("")}
          </div>
          <span id="qa-size-error" class="field-error" role="alert"></span>
        </div>
      `
          : ""
      }

      <div style="display:flex; justify-content:space-between; align-items:center; gap:1rem; flex-wrap:wrap; margin-bottom:1.15rem;">
        <div>
          <span class="spec-item__label" style="margin-bottom:0.25rem;">Quantity</span>
          <div class="qty-control">
            <button type="button" class="qty-btn" id="qa-qty-dec" aria-label="Decrease quantity">&minus;</button>
            <span class="qty-value" id="qa-qty-val">1</span>
            <button type="button" class="qty-btn" id="qa-qty-inc" aria-label="Increase quantity">+</button>
          </div>
        </div>
        <span style="font-size:0.78rem; color:var(--text-muted);">
          ${
            typeof product.stockQuantity === "number"
              ? `${product.stockQuantity} unit(s) available`
              : `Max ${maxQty} per order`
          }
        </span>
      </div>

      <div style="display:grid; grid-template-columns:1fr auto; gap:0.65rem;">
        <button type="button" class="btn btn--primary" id="qa-confirm-btn">ADD TO CART</button>
        <button type="button" class="btn btn--outline btn--sm" id="qa-view-full-btn">Full Details</button>
      </div>
    `;

    modal.classList.remove("hidden");
    document.body.classList.add("no-scroll");
    document.getElementById("close-quick-add-modal")?.focus();

    const errEl = document.getElementById("qa-size-error");
    body.querySelectorAll("[data-qa-size]").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedSize = btn.getAttribute("data-qa-size") || "";
        if (errEl) errEl.textContent = "";
        body.querySelectorAll("[data-qa-size]").forEach((b) => {
          const isMatch = b === btn;
          b.classList.toggle("is-selected", isMatch);
          b.setAttribute("aria-pressed", String(isMatch));
        });
      });
    });

    const qtyValEl = document.getElementById("qa-qty-val");
    document.getElementById("qa-qty-dec")?.addEventListener("click", () => {
      if (selectedQty > 1) {
        selectedQty -= 1;
        if (qtyValEl) qtyValEl.textContent = String(selectedQty);
      }
    });
    document.getElementById("qa-qty-inc")?.addEventListener("click", () => {
      if (selectedQty < maxQty) {
        selectedQty += 1;
        if (qtyValEl) qtyValEl.textContent = String(selectedQty);
      } else {
        showToast(
          typeof product.stockQuantity === "number"
            ? `Maximum available stock is ${maxQty}.`
            : `Maximum per-order selection is ${maxQty}.`,
          true
        );
      }
    });

    document.getElementById("qa-view-full-btn")?.addEventListener("click", () => {
      closeQuickAddModal();
      openProductModal(product.id);
    });

    document.getElementById("qa-confirm-btn")?.addEventListener("click", () => {
      if (sizes.length > 0 && !sizes.includes(selectedSize)) {
        if (errEl) errEl.textContent = "Please select an available size first.";
        showToast("Please select a size before adding to cart.", true);
        return;
      }
      if (selectedQty < 1 || selectedQty > maxQty) {
        showToast(`Quantity must be between 1 and ${maxQty}.`, true);
        return;
      }
      if (window.Cart.add(product.id, selectedQty, selectedSize)) {
        closeQuickAddModal();
      }
    });
  }

  function closeQuickAddModal() {
    document.getElementById("quick-add-modal")?.classList.add("hidden");
    document.body.classList.remove("no-scroll");
  }

  function renderAboutAndContact() {
    const cfg = window.STORE_CONFIG;

    const homeIntro = document.getElementById("home-brand-intro");
    if (homeIntro) homeIntro.textContent = cfg.aboutSummary;

    const aboutText = document.getElementById("about-summary-text");
    const aboutNote = document.getElementById("about-editable-note");
    if (aboutText) aboutText.textContent = cfg.aboutSummary;
    if (aboutNote) {
      if (cfg.aboutNote && cfg.aboutNote.trim()) {
        aboutNote.textContent = cfg.aboutNote;
        aboutNote.classList.remove("hidden");
      } else {
        aboutNote.classList.add("hidden");
      }
    }

    const contactCard = document.getElementById("contact-links-card");
    const meetupCard = document.getElementById("contact-meetup-card");

    if (contactCard) {
      const storeOwnerName =
        cfg.storeOwnerName || cfg.ownerReseller || "KelOnSocials969";
      contactCard.innerHTML = `
        <span class="eyebrow">Store Information</span>
        <h2 style="margin:0.35rem 0 1rem;">Mountain Thrifts</h2>
        <div style="display:flex; flex-direction:column; gap:0.85rem;">
          <div>
            <strong>Store Owner:</strong><br />
            <span style="font-family:var(--font-mono); font-weight:700; color:var(--forest);">${escapeHtml(storeOwnerName)}</span>
          </div>
          <div>
            <strong>Operating Base:</strong><br />
            <span>${escapeHtml(cfg.operatingBase || "Bay, Laguna, Philippines")}</span>
          </div>
          ${
            cfg.contactEmail
              ? `<div><strong>Email:</strong><br /><span>${escapeHtml(cfg.contactEmail)}</span></div>`
              : ""
          }
          ${
            cfg.contactPhone
              ? `<div><strong>Phone:</strong><br /><span>${escapeHtml(cfg.contactPhone)}</span></div>`
              : ""
          }
          <div class="notice-box" style="margin-top:0.35rem; font-size:0.86rem;">
            Orders, pending delivery fees, and meet-up schedules are reviewed and confirmed by Mountain Thrifts before fulfillment.
          </div>
        </div>
      `;
    }

    if (meetupCard) {
      const muns = (cfg.fulfillment.meetup?.municipalities || [])
        .filter((m) => m.enabled)
        .map(
          (m) =>
            `<li><strong>${escapeHtml(m.name)}</strong> (${
              m.locations.filter((l) => l.available).length
            } active public meet-up spot)</li>`
        )
        .join("");
      meetupCard.innerHTML = `
        <span class="eyebrow eyebrow--dark">Operating Area</span>
        <h2 style="color:var(--white); margin:0.35rem 0 0.85rem;">${escapeHtml(cfg.operatingBase)}</h2>
        <p style="color:#d5dad3; margin-top:0;">
          We arrange public, well-lit meet-ups and barangay local delivery within Bay, Laguna only.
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
    shopState.sort = "slot";

    const searchInput = document.getElementById("shop-search-input");
    const availSelect = document.getElementById("shop-availability-select");
    const sortSelect = document.getElementById("shop-sort-select");

    if (searchInput) searchInput.value = "";
    if (availSelect) availSelect.value = "all";
    if (sortSelect) sortSelect.value = "slot";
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
        shopState.category = "all";
        shopState.collection = "available";
        const availSelect = document.getElementById("shop-availability-select");
        if (availSelect) availSelect.value = "available";
        navigateTo("shop");
      });

    document.querySelectorAll("[data-category-jump]").forEach((el) => {
      el.addEventListener("click", (e) => {
        if (el.tagName === "A") e.preventDefault();
        shopState.category = el.getAttribute("data-category-jump") || "all";
        shopState.collection = "all";
        const availSelect = document.getElementById("shop-availability-select");
        if (availSelect) availSelect.value = "all";
        navigateTo("shop");
      });
    });

    document.querySelectorAll("[data-filter-category]").forEach((btn) => {
      btn.addEventListener("click", () => {
        shopState.category = btn.getAttribute("data-filter-category") || "all";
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

    // Quick-Add Size Modal
    document
      .getElementById("close-quick-add-modal")
      ?.addEventListener("click", closeQuickAddModal);
    document
      .getElementById("quick-add-modal")
      ?.addEventListener("click", (e) => {
        if (e.target.id === "quick-add-modal") closeQuickAddModal();
      });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (!document.getElementById("quick-add-modal")?.classList.contains("hidden")) {
          closeQuickAddModal();
        } else if (!document.getElementById("product-modal")?.classList.contains("hidden")) {
          closeProductModal();
        } else if (!document.getElementById("cart-drawer-backdrop")?.classList.contains("hidden")) {
          window.Cart.closeDrawer();
        }
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeProductModal();
        window.Cart.closeDrawer();
        closeMobileNav();
      }
    });
  }

  function initHero3DTee() {
    const shirts = window.getAvailableProducts("shirts");
    const frontImg = document.getElementById("hero-3d-front-img");
    const backImg = document.getElementById("hero-3d-back-img");
    const titleEl = document.getElementById("hero-3d-title");
    const dotsEl = document.getElementById("hero-3d-dots");
    const stageCard = document.getElementById("hero-3d-card");
    if (!shirts.length || !frontImg || !backImg) return;

    let activeIndex = 0;
    const setTee = (idx) => {
      activeIndex = idx;
      const tee = shirts[idx];
      if (!tee) return;
      frontImg.src = tee.images[0] || "";
      frontImg.alt = tee.imageAlts?.[0] || tee.name;
      backImg.src = tee.images[1] || tee.images[0] || "";
      backImg.alt = tee.imageAlts?.[1] || `${tee.name} reverse view`;
      if (titleEl) titleEl.textContent = tee.name;
      if (stageCard) stageCard.setAttribute("data-hero-tee-id", tee.id);
      dotsEl?.querySelectorAll(".hero-3d-dot").forEach((dot, i) => {
        dot.classList.toggle("is-active", i === idx);
        dot.setAttribute("aria-pressed", String(i === idx));
      });
    };

    if (dotsEl) {
      dotsEl.innerHTML = shirts
        .map(
          (tee, idx) => `
          <button
            type="button"
            class="hero-3d-dot ${idx === 0 ? "is-active" : ""}"
            data-hero-dot="${idx}"
            aria-label="Preview ${escapeHtml(tee.name)}"
            aria-pressed="${idx === 0 ? "true" : "false"}"
          ></button>
        `
        )
        .join("");

      dotsEl.querySelectorAll("[data-hero-dot]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const idx = parseInt(btn.getAttribute("data-hero-dot") || "0", 10);
          setTee(idx);
        });
      });
    }

    stageCard?.addEventListener("click", () => {
      const id = stageCard.getAttribute("data-hero-tee-id") || shirts[activeIndex]?.id;
      if (id) openProductModal(id);
    });

    setTee(0);
  }

  function renderSyncBanner() {
    const el = document.getElementById("catalog-sync-banner");
    if (!el) return;
    const st = window.CATALOG_STATE || {};
    if (st.loading) {
      el.className = "notice-box";
      el.innerHTML = `<strong>Syncing catalog...</strong> Loading latest inventory from Mountain Thrifts database.`;
      return;
    }
    if (st.error) {
      el.className = "notice-box notice-box--danger";
      el.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:0.75rem; flex-wrap:wrap;">
          <span><strong>Catalog Sync Issue:</strong> ${escapeHtml(st.error)}</span>
          <button type="button" class="btn btn--outline btn--sm" id="retry-catalog-sync-btn">Retry</button>
        </div>
      `;
      document.getElementById("retry-catalog-sync-btn")?.addEventListener("click", () => {
        runSupabaseSync();
      });
      return;
    }
    el.className = "hidden";
    el.innerHTML = "";
  }

  let syncInFlight = false;
  async function runSupabaseSync() {
    if (syncInFlight || !window.SupabaseClient?.isConfigured()) return;
    syncInFlight = true;
    renderSyncBanner();
    await window.syncCatalogFromSupabase();
    syncInFlight = false;
    window.Cart?.init();
    refreshAllViews();
    renderSyncBanner();
  }

  function refreshAllViews() {
    renderHomeGrids();
    renderShopGrid();
    renderAboutAndContact();
    initHero3DTee();
    window.Cart?.render();
    renderSyncBanner();
  }

  function init() {
    const yearEl = document.getElementById("footer-year");
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    window.Cart.init();
    refreshAllViews();
    bindGlobalEvents();
    window.CustomerAuth?.init();

    if (window.SupabaseClient?.isConfigured()) {
      runSupabaseSync();
      window.SupabaseProducts?.subscribeToRealtime({
        onProductsChange: () => runSupabaseSync(),
        onSettingsChange: () => runSupabaseSync()
      });
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") {
          runSupabaseSync();
        }
      });
    }
  }

  return {
    init,
    navigateTo,
    showToast,
    openProductModal,
    refreshAllViews
  };
})();

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    window.UI.init();
  });
} else {
  window.UI.init();
}
