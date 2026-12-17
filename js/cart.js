/**
 * ============================================================================
 * MOUNTAIN THRIFTS — SHOPPING CART MODULE
 * ============================================================================
 * Persists only { id, size, quantity } in localStorage (no personal data).
 * Validates every operation against product availability and stock limits.
 */

window.Cart = (function () {
  const STORAGE_KEY = "mountain_thrifts_cart_v1";
  let items = [];

  function resolveSize(product, requestedSize) {
    const sizes = Array.isArray(product?.availableSizes) ? product.availableSizes : [];
    const req = String(requestedSize || "").trim();
    if (req && (sizes.length === 0 || sizes.includes(req))) {
      return req;
    }
    if (sizes.length > 0) return sizes[0];
    return product?.size || "Confirm via Messenger";
  }

  function getTotalQtyForProduct(productId) {
    return items
      .filter((i) => i.id === productId)
      .reduce((sum, i) => sum + i.quantity, 0);
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        const runningCounts = {};
        items = parsed
          .map((entry) => {
            if (!entry || !entry.id) return null;
            const product = window.getProductById(entry.id);
            if (!window.isProductPurchasable(product)) return null;
            const maxQty = window.getMaxOrderQuantity(product);
            const alreadyUsed = runningCounts[product.id] || 0;
            const remaining = Math.max(0, maxQty - alreadyUsed);
            if (remaining <= 0) return null;
            const safeQty = Math.min(
              Math.max(1, parseInt(entry.quantity, 10) || 1),
              remaining
            );
            runningCounts[product.id] = alreadyUsed + safeQty;
            return {
              id: product.id,
              size: resolveSize(product, entry.size),
              quantity: safeQty
            };
          })
          .filter(Boolean);
      }
    } catch (err) {
      console.warn("Unable to read cart from localStorage:", err);
      items = [];
    }
    save();
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch (err) {
      console.warn("Unable to save cart to localStorage:", err);
    }
    render();
  }

  function getDetailedItems() {
    return items
      .map((entry) => {
        const product = window.getProductById(entry.id);
        if (!window.isProductPurchasable(product)) return null;
        const maxQty = window.getMaxOrderQuantity(product);
        const qty = Math.min(Math.max(1, entry.quantity), maxQty);
        const unitPrice = window.getProductPrice(product);
        const lineTotal = unitPrice !== null ? unitPrice * qty : null;
        const selectedSize = resolveSize(product, entry.size);
        return {
          product,
          selectedSize,
          quantity: qty,
          maxQty,
          unitPrice,
          lineTotal
        };
      })
      .filter(Boolean);
  }

  function getTotalCount() {
    return getDetailedItems().reduce((sum, item) => sum + item.quantity, 0);
  }

  function getSubtotal() {
    return getDetailedItems().reduce(
      (sum, item) => sum + (item.lineTotal !== null ? item.lineTotal : 0),
      0
    );
  }

  function getPricingSummary() {
    const detailed = getDetailedItems();
    let pricedSubtotal = 0;
    let hasUnpricedItems = false;

    detailed.forEach((item) => {
      if (item.lineTotal !== null) {
        pricedSubtotal += item.lineTotal;
      } else {
        hasUnpricedItems = true;
      }
    });

    const allUnpriced = detailed.length > 0 && hasUnpricedItems && pricedSubtotal === 0;
    let subtotalDisplay = window.formatPHP(pricedSubtotal);
    if (allUnpriced) {
      subtotalDisplay = "To be confirmed via Messenger";
    } else if (hasUnpricedItems) {
      subtotalDisplay = `${window.formatPHP(pricedSubtotal)} + TBD items`;
    }

    return {
      pricedSubtotal,
      hasUnpricedItems,
      allUnpriced,
      subtotalDisplay
    };
  }

  function add(productId, requestedQty = 1, requestedSize = "") {
    const product = window.getProductById(productId);
    if (!window.isProductPurchasable(product)) {
      window.UI?.showToast("This item is not available for ordering yet.", true);
      return false;
    }

    const chosenSize = resolveSize(product, requestedSize);
    const qtyToAdd = Math.max(1, parseInt(requestedQty, 10) || 1);
    const existing = items.find((i) => i.id === productId && i.size === chosenSize);
    const totalForProduct = getTotalQtyForProduct(productId);
    const maxQty = window.getMaxOrderQuantity(product);

    if (totalForProduct >= maxQty) {
      const capMsg =
        typeof product.stockQuantity === "number"
          ? `Maximum available stock (${maxQty}) already in your cart.`
          : `Maximum per-order limit (${maxQty}) already in your cart.`;
      window.UI?.showToast(capMsg, true);
      return false;
    }

    const addable = Math.min(qtyToAdd, maxQty - totalForProduct);
    if (existing) {
      existing.quantity += addable;
    } else {
      items.push({ id: productId, size: chosenSize, quantity: addable });
    }

    save();
    window.UI?.showToast(`Added "${product.name}" (${chosenSize}) to your cart.`);
    return true;
  }

  function updateQuantity(productId, nextQty, requestedSize) {
    const product = window.getProductById(productId);
    if (!product || !window.isProductPurchasable(product)) {
      remove(productId, requestedSize);
      return;
    }

    const target = items.find((i) =>
      requestedSize ? i.id === productId && i.size === requestedSize : i.id === productId
    );
    if (!target) return;

    const parsed = parseInt(nextQty, 10);
    if (isNaN(parsed) || parsed <= 0) {
      remove(productId, target.size);
      return;
    }

    const maxQty = window.getMaxOrderQuantity(product);
    const otherSizesQty = getTotalQtyForProduct(productId) - target.quantity;
    const allowedForLine = Math.max(1, maxQty - otherSizesQty);
    const clamped = Math.min(parsed, allowedForLine);

    if (parsed > allowedForLine) {
      const capMsg =
        typeof product.stockQuantity === "number"
          ? `Only ${maxQty} total in stock for "${product.name}".`
          : `Maximum per-order limit is ${maxQty} for "${product.name}".`;
      window.UI?.showToast(capMsg, true);
    }

    target.quantity = clamped;
    save();
  }

  function remove(productId, requestedSize) {
    if (requestedSize) {
      items = items.filter((i) => !(i.id === productId && i.size === requestedSize));
    } else {
      items = items.filter((i) => i.id !== productId);
    }
    save();
  }

  function clear() {
    items = [];
    save();
  }

  function render() {
    const badge = document.getElementById("cart-badge");
    const subtitle = document.getElementById("cart-drawer-subtitle");
    const body = document.getElementById("cart-drawer-items");
    const footer = document.getElementById("cart-drawer-footer");
    const subtotalEl = document.getElementById("cart-subtotal-display");
    const totalEl = document.getElementById("cart-total-display");

    const detailed = getDetailedItems();
    const totalCount = getTotalCount();
    const pricing = getPricingSummary();

    if (badge) badge.textContent = String(totalCount);
    if (subtitle) {
      subtitle.textContent = `${totalCount} ${totalCount === 1 ? "item" : "items"}`;
    }
    if (subtotalEl) subtotalEl.textContent = pricing.subtotalDisplay;
    if (totalEl) totalEl.textContent = pricing.subtotalDisplay;

    if (!body || !footer) return;

    if (detailed.length === 0) {
      footer.classList.add("hidden");
      body.innerHTML = `
        <div class="cart-empty">
          <svg width="64" height="64" viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <rect x="8" y="16" width="48" height="40" rx="8" stroke="#71836B" stroke-width="2.5" />
            <path d="M22 16V13C22 8.58172 25.5817 5 30 5H34C38.4183 5 42 8.58172 42 13V16" stroke="#294737" stroke-width="2.5" />
            <path d="M22 38L29 27L34 33L38 28L44 38H22Z" fill="#AEB9A6" />
          </svg>
          <div>
            <h3 style="color: var(--black); margin-bottom: 0.35rem;">Your cart is empty</h3>
            <p style="margin: 0; font-size: 0.9rem;">
              Explore available streetwear tees, shorts, and upcoming drops to start your order.
            </p>
          </div>
          <button type="button" class="btn btn--primary btn--sm" id="empty-cart-shop-btn">
            Browse Catalog
          </button>
        </div>
      `;
      const shopBtn = document.getElementById("empty-cart-shop-btn");
      if (shopBtn) {
        shopBtn.addEventListener("click", () => {
          closeDrawer();
          window.UI?.navigateTo("shop");
        });
      }
      return;
    }

    footer.classList.remove("hidden");
    body.innerHTML = detailed
      .map(({ product, selectedSize, quantity, maxQty, unitPrice, lineTotal }) => {
        const imgSrc = product.images[0] || "";
        const imgAlt = product.imageAlts?.[0] || product.name;
        const unitPriceText = window.formatProductPrice(unitPrice);
        const lineTotalText =
          lineTotal !== null ? window.formatPHP(lineTotal) : "Price TBD";
        const stockMeta =
          typeof product.stockQuantity === "number"
            ? ` &bull; Stock: ${product.stockQuantity}`
            : "";
        const totalUsedForProduct = getTotalQtyForProduct(product.id);

        return `
          <div class="cart-item" data-cart-id="${escapeHtml(product.id)}" data-cart-size="${escapeHtml(selectedSize)}">
            <div class="cart-item__img">
              <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(imgAlt)}" loading="lazy" />
            </div>
            <div>
              <div style="display:flex; justify-content:space-between; gap:0.5rem; align-items:flex-start;">
                <strong style="font-size:0.93rem;">${escapeHtml(product.name)}</strong>
                <span style="font-family:var(--font-mono); font-weight:700; font-size:0.9rem; white-space:nowrap;">
                  ${escapeHtml(lineTotalText)}
                </span>
              </div>
              <div style="font-size:0.78rem; color:var(--text-muted); margin-top:0.2rem;">
                Size: <strong>${escapeHtml(selectedSize)}</strong> &bull; ${escapeHtml(unitPriceText)}${
          unitPrice !== null ? " each" : ""
        }${stockMeta}
              </div>
              <div class="cart-item__controls">
                <div class="qty-control">
                  <button type="button" class="qty-btn" data-qty-dec="${escapeHtml(
                    product.id
                  )}" data-qty-size="${escapeHtml(selectedSize)}" aria-label="Decrease quantity">&minus;</button>
                  <span class="qty-value">${quantity}</span>
                  <button type="button" class="qty-btn" data-qty-inc="${escapeHtml(
                    product.id
                  )}" data-qty-size="${escapeHtml(selectedSize)}" aria-label="Increase quantity" ${
          totalUsedForProduct >= maxQty ? "disabled" : ""
        }>+</button>
                </div>
                <button type="button" class="link-danger" data-qty-remove="${escapeHtml(
                  product.id
                )}" data-qty-size="${escapeHtml(selectedSize)}">Remove</button>
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    body.querySelectorAll("[data-qty-dec]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-qty-dec");
        const size = btn.getAttribute("data-qty-size");
        const entry = items.find((i) => i.id === id && i.size === size);
        if (entry) updateQuantity(id, entry.quantity - 1, size);
      });
    });

    body.querySelectorAll("[data-qty-inc]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-qty-inc");
        const size = btn.getAttribute("data-qty-size");
        const entry = items.find((i) => i.id === id && i.size === size);
        if (entry) updateQuantity(id, entry.quantity + 1, size);
      });
    });

    body.querySelectorAll("[data-qty-remove]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-qty-remove");
        const size = btn.getAttribute("data-qty-size");
        remove(id, size);
      });
    });
  }

  function openDrawer() {
    render();
    document.getElementById("cart-drawer-backdrop")?.classList.remove("hidden");
    document.body.classList.add("no-scroll");
    document.getElementById("close-cart-btn")?.focus();
  }

  function closeDrawer() {
    document.getElementById("cart-drawer-backdrop")?.classList.add("hidden");
    document.body.classList.remove("no-scroll");
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  return {
    init: load,
    add,
    updateQuantity,
    remove,
    clear,
    getDetailedItems,
    getTotalCount,
    getSubtotal,
    getPricingSummary,
    openDrawer,
    closeDrawer,
    render
  };
})();
