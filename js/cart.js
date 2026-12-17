/**
 * ============================================================================
 * MOUNTAIN THRIFTS — SHOPPING CART MODULE
 * ============================================================================
 * Persists only { id, quantity } in localStorage (no customer personal data).
 * Validates every operation against product availability and stock limits.
 */

window.Cart = (function () {
  const STORAGE_KEY = "mountain_thrifts_cart_v1";
  let items = [];

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        items = parsed
          .map((entry) => {
            const product = window.getProductById(entry.id);
            if (!window.isProductPurchasable(product)) return null;
            const safeQty = Math.min(
              Math.max(1, parseInt(entry.quantity, 10) || 1),
              Number(product.stock)
            );
            return { id: product.id, quantity: safeQty };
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
        const qty = Math.min(entry.quantity, Number(product.stock));
        return {
          product,
          quantity: qty,
          lineTotal: Number(product.price) * qty
        };
      })
      .filter(Boolean);
  }

  function getTotalCount() {
    return getDetailedItems().reduce((sum, item) => sum + item.quantity, 0);
  }

  function getSubtotal() {
    return getDetailedItems().reduce((sum, item) => sum + item.lineTotal, 0);
  }

  function add(productId, requestedQty = 1) {
    const product = window.getProductById(productId);
    if (!window.isProductPurchasable(product)) {
      window.UI?.showToast("This item is currently sold out or unavailable.", true);
      return false;
    }

    const qtyToAdd = Math.max(1, parseInt(requestedQty, 10) || 1);
    const existing = items.find((i) => i.id === productId);
    const currentQty = existing ? existing.quantity : 0;
    const maxStock = Number(product.stock);

    if (currentQty >= maxStock) {
      window.UI?.showToast(
        `Maximum available stock (${maxStock}) already in your cart.`,
        true
      );
      return false;
    }

    const nextQty = Math.min(currentQty + qtyToAdd, maxStock);
    if (existing) {
      existing.quantity = nextQty;
    } else {
      items.push({ id: productId, quantity: nextQty });
    }

    save();
    window.UI?.showToast(`Added "${product.name}" to your cart.`);
    return true;
  }

  function updateQuantity(productId, nextQty) {
    const product = window.getProductById(productId);
    if (!product || !window.isProductPurchasable(product)) {
      remove(productId);
      return;
    }

    const parsed = parseInt(nextQty, 10);
    if (isNaN(parsed) || parsed <= 0) {
      remove(productId);
      return;
    }

    const maxStock = Number(product.stock);
    const clamped = Math.min(parsed, maxStock);
    if (parsed > maxStock) {
      window.UI?.showToast(`Only ${maxStock} in stock for "${product.name}".`, true);
    }

    const target = items.find((i) => i.id === productId);
    if (target) {
      target.quantity = clamped;
      save();
    }
  }

  function remove(productId) {
    items = items.filter((i) => i.id !== productId);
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
    const subtotal = getSubtotal();

    if (badge) badge.textContent = String(totalCount);
    if (subtitle) {
      subtitle.textContent = `${totalCount} ${totalCount === 1 ? "item" : "items"}`;
    }
    if (subtotalEl) subtotalEl.textContent = window.formatPHP(subtotal);
    if (totalEl) totalEl.textContent = window.formatPHP(subtotal);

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
              Explore T-shirts, hoodies, and silver accessories to start your order.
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
      .map(({ product, quantity, lineTotal }) => {
        const imgSrc = product.images[0] || "";
        return `
          <div class="cart-item" data-cart-id="${product.id}">
            <div class="cart-item__img">
              <img src="${imgSrc}" alt="${escapeHtml(product.name)}" loading="lazy" />
            </div>
            <div>
              <div style="display:flex; justify-content:space-between; gap:0.5rem; align-items:flex-start;">
                <strong style="font-size:0.93rem;">${escapeHtml(product.name)}</strong>
                <span style="font-family:var(--font-mono); font-weight:700; font-size:0.92rem;">
                  ${window.formatPHP(lineTotal)}
                </span>
              </div>
              <div style="font-size:0.78rem; color:var(--text-muted); margin-top:0.2rem;">
                Size: ${escapeHtml(product.size)} &bull; ${window.formatPHP(product.price)} each
                &bull; Stock: ${product.stock}
              </div>
              <div class="cart-item__controls">
                <div class="qty-control">
                  <button type="button" class="qty-btn" data-qty-dec="${product.id}" aria-label="Decrease quantity">&minus;</button>
                  <span class="qty-value">${quantity}</span>
                  <button type="button" class="qty-btn" data-qty-inc="${product.id}" aria-label="Increase quantity" ${
          quantity >= product.stock ? "disabled" : ""
        }>+</button>
                </div>
                <button type="button" class="link-danger" data-qty-remove="${product.id}">Remove</button>
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    body.querySelectorAll("[data-qty-dec]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-qty-dec");
        const entry = items.find((i) => i.id === id);
        if (entry) updateQuantity(id, entry.quantity - 1);
      });
    });

    body.querySelectorAll("[data-qty-inc]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-qty-inc");
        const entry = items.find((i) => i.id === id);
        if (entry) updateQuantity(id, entry.quantity + 1);
      });
    });

    body.querySelectorAll("[data-qty-remove]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-qty-remove");
        remove(id);
      });
    });
  }

  function openDrawer() {
    render();
    document.getElementById("cart-drawer-backdrop")?.classList.remove("hidden");
  }

  function closeDrawer() {
    document.getElementById("cart-drawer-backdrop")?.classList.add("hidden");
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
    openDrawer,
    closeDrawer,
    render
  };
})();
