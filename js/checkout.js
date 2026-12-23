/**
 * ============================================================================
 * MOUNTAIN THRIFTS — 5-STEP GUEST CHECKOUT MODULE
 * ============================================================================
 * Supports:
 * 1. Order Summary
 * 2. Customer Information (no login, no unnecessary personal data stored)
 * 3. Fulfillment Method:
 *    - Local Meet-up (Bay, Los Baños, Calauan, configurable locations & schedule)
 *    - Local Delivery (address + configurable fee or seller confirmation)
 *    - Seller-Approved Pickup
 * 4. Payment Method (GCash + context-aware Cash options)
 * 5. Review & Confirm (with duplicate submission protection)
 */

window.Checkout = (function () {
  const STEPS = [
    { id: 1, label: "1. Summary" },
    { id: 2, label: "2. Details" },
    { id: 3, label: "3. Fulfillment" },
    { id: 4, label: "4. Payment" },
    { id: 5, label: "5. Confirm" }
  ];

  let currentStep = 1;
  let lastSubmittedSignature = null;
  let isSubmittingOrder = false;

  const state = {
    customer: {
      fullName: "",
      mobile: "",
      email: "",
      notes: ""
    },
    fulfillment: {
      method: "meetup", // "meetup" | "delivery" | "pickup"
      meetupMunicipalityId: "",
      meetupLocationId: "",
      preferredDate: "",
      preferredTime: "",
      meetupNote: "",
      deliveryMunicipality: "",
      deliveryAddress: "",
      deliveryNote: "",
      pickupNote: ""
    },
    payment: {
      method: "cash_delivery" // "cash_delivery" | "cash_meetup" | "cash_pickup" | "gcash"
    },
    confirmedAccurate: false,
    errors: {}
  };

  function getTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function initDefaults() {
    const cfg = window.STORE_CONFIG.fulfillment;
    const isCurrentMethodEnabled =
      (state.fulfillment.method === "meetup" && cfg.meetup?.enabled) ||
      (state.fulfillment.method === "delivery" && cfg.delivery?.enabled) ||
      (state.fulfillment.method === "pickup" && cfg.pickup?.enabled);

    if (!isCurrentMethodEnabled) {
      if (cfg.meetup?.enabled) {
        state.fulfillment.method = "meetup";
      } else if (cfg.delivery?.enabled) {
        state.fulfillment.method = "delivery";
      } else if (cfg.pickup?.enabled) {
        state.fulfillment.method = "pickup";
      }
    }

    const enabledMunicipalities = (cfg.meetup?.municipalities || []).filter(
      (m) => m.enabled
    );
    if (enabledMunicipalities.length > 0 && !state.fulfillment.meetupMunicipalityId) {
      state.fulfillment.meetupMunicipalityId = enabledMunicipalities[0].id;
      const firstAvail = enabledMunicipalities[0].locations.find((l) => l.available);
      if (firstAvail) {
        state.fulfillment.meetupLocationId = firstAvail.id;
        state.fulfillment.preferredTime = firstAvail.timeSlots[0] || "";
      }
    }

    const delivMuns = cfg.delivery?.deliveryMunicipalities || [];
    if (delivMuns.length > 0 && !state.fulfillment.deliveryMunicipality) {
      state.fulfillment.deliveryMunicipality = delivMuns[0];
    }

    if (!state.fulfillment.preferredDate) {
      state.fulfillment.preferredDate = getTodayISO();
    }
  }

  function getSelectedMeetupMunicipality() {
    const list = window.STORE_CONFIG.fulfillment.meetup?.municipalities || [];
    return list.find((m) => m.id === state.fulfillment.meetupMunicipalityId && m.enabled);
  }

  function getSelectedMeetupLocation() {
    const mun = getSelectedMeetupMunicipality();
    if (!mun) return null;
    return mun.locations.find(
      (loc) => loc.id === state.fulfillment.meetupLocationId && loc.available
    );
  }

  function getAvailablePaymentMethods() {
    const cfg = window.STORE_CONFIG;
    const options = [];
    if (cfg.gcash?.enabled) {
      options.push({
        id: "gcash",
        title: "GCash",
        desc: "Send payment to official GCash account and submit screenshot on Messenger."
      });
    }

    if (
      state.fulfillment.method === "meetup" &&
      cfg.fulfillment.meetup?.cashEnabled
    ) {
      options.push({
        id: "cash_meetup",
        title: "Cash upon Meet-up",
        desc: "Pay in cash in person at the seller-confirmed meet-up point."
      });
    } else if (
      state.fulfillment.method === "delivery" &&
      cfg.fulfillment.delivery?.cashOnDeliveryEnabled
    ) {
      options.push({
        id: "cash_delivery",
        title: "Cash on Delivery (COD)",
        desc: "Pay in cash upon delivery when supported."
      });
    } else if (
      state.fulfillment.method === "pickup" &&
      cfg.fulfillment.pickup?.cashOnPickupEnabled
    ) {
      options.push({
        id: "cash_pickup",
        title: "Cash on Pickup",
        desc: "Pay in cash when picking up your confirmed order."
      });
    }

    return options;
  }

  function ensureValidPaymentSelection() {
    const valid = getAvailablePaymentMethods();
    if (!valid.some((opt) => opt.id === state.payment.method)) {
      state.payment.method = valid[0]?.id || "cash_delivery";
    }
  }

  function computeTotals() {
    const pricing = window.Cart.getPricingSummary();
    const subtotal = pricing.pricedSubtotal;
    const subtotalDisplay = pricing.subtotalDisplay;
    const cfg = window.STORE_CONFIG.fulfillment;

    if (state.fulfillment.method === "delivery") {
      const fee = cfg.delivery?.fee;
      if (typeof fee === "number" && !isNaN(fee)) {
        const totalDisplay = pricing.allUnpriced
          ? `To be confirmed via Messenger (incl. ${window.formatPHP(fee)} delivery)`
          : pricing.hasUnpricedItems
          ? `${window.formatPHP(subtotal + fee)} + TBD items`
          : window.formatPHP(subtotal + fee);
        return {
          subtotal,
          subtotalDisplay,
          hasUnpricedItems: pricing.hasUnpricedItems,
          fee,
          deliveryFeePending: false,
          totalIsProvisional: pricing.hasUnpricedItems,
          feeDisplay: window.formatPHP(fee),
          totalDisplay
        };
      }
      return {
        subtotal,
        subtotalDisplay,
        hasUnpricedItems: pricing.hasUnpricedItems,
        fee: null,
        deliveryFeePending: true,
        totalIsProvisional: true,
        feeDisplay: "Pending — to be confirmed by Mountain Thrifts",
        totalDisplay: "To be confirmed by Mountain Thrifts"
      };
    }

    if (state.fulfillment.method === "meetup") {
      const fee = Number(cfg.meetup?.fee) || 0;
      const totalDisplay = pricing.allUnpriced
        ? "To be confirmed via Messenger"
        : pricing.hasUnpricedItems
        ? `${window.formatPHP(subtotal + fee)} + TBD items`
        : window.formatPHP(subtotal + fee);
      return {
        subtotal,
        subtotalDisplay,
        hasUnpricedItems: pricing.hasUnpricedItems,
        fee,
        deliveryFeePending: false,
        totalIsProvisional: pricing.hasUnpricedItems,
        feeDisplay: fee === 0 ? "₱0.00 (Meet-up)" : window.formatPHP(fee),
        totalDisplay
      };
    }

    const pickupFee = Number(cfg.pickup?.fee) || 0;
    const totalDisplay = pricing.allUnpriced
      ? "To be confirmed via Messenger"
      : pricing.hasUnpricedItems
      ? `${window.formatPHP(subtotal + pickupFee)} + TBD items`
      : window.formatPHP(subtotal + pickupFee);
    return {
      subtotal,
      subtotalDisplay,
      hasUnpricedItems: pricing.hasUnpricedItems,
      fee: pickupFee,
      deliveryFeePending: false,
      totalIsProvisional: pricing.hasUnpricedItems,
      feeDisplay: pickupFee === 0 ? "₱0 (Pickup)" : window.formatPHP(pickupFee),
      totalDisplay
    };
  }

  function prefillAuthenticatedCustomer() {
    const user = window.CustomerAuth?.getUser();
    const profile = window.CustomerAuth?.getProfile();
    if (!user) return;

    if (user.email) {
      state.customer.email = user.email;
    }
    if (!state.customer.fullName.trim()) {
      const full = `${profile?.first_name || user.user_metadata?.first_name || ""} ${
        profile?.last_name || user.user_metadata?.last_name || ""
      }`.trim();
      if (full) state.customer.fullName = full;
    }
    if (!state.customer.mobile.trim() && profile?.phone) {
      state.customer.mobile = profile.phone;
    }
  }

  function start() {
    if (window.Cart.getDetailedItems().length === 0) {
      window.UI?.showToast("Add an available product before checking out.", true);
      window.UI?.navigateTo("shop");
      return;
    }
    if (window.CustomerAuth && !window.CustomerAuth.requireVerifiedForCheckout()) {
      return;
    }
    prefillAuthenticatedCustomer();
    initDefaults();
    currentStep = 1;
    state.errors = {};
    state.confirmedAccurate = false;
    isSubmittingOrder = false;
    render();
    window.UI?.navigateTo("checkout");
  }

  function validateStep(step) {
    state.errors = {};

    if (step === 1) {
      if (window.Cart.getDetailedItems().length === 0) {
        window.UI?.showToast("Your cart is empty.", true);
        return false;
      }
      return true;
    }

    if (step === 2) {
      const name = state.customer.fullName.trim();
      const mobile = state.customer.mobile.replace(/[\s-]/g, "");
      const email = state.customer.email.trim();

      if (name.length < 2) {
        state.errors.fullName = "Please enter your full name.";
      }
      if (!/^(09|\+?639)\d{9}$/.test(mobile)) {
        state.errors.mobile =
          "Enter a valid Philippine mobile number (e.g. 09171234567).";
      }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        state.errors.email = "Enter a valid email address or leave blank.";
      }
      return Object.keys(state.errors).length === 0;
    }

    if (step === 3) {
      if (state.fulfillment.method === "meetup") {
        const mun = getSelectedMeetupMunicipality();
        const loc = getSelectedMeetupLocation();
        if (!mun) {
          state.errors.meetupMunicipality = "Please select a meet-up municipality.";
        }
        if (!loc) {
          state.errors.meetupLocation =
            "Please select an available public meet-up location.";
        }
        if (!state.fulfillment.preferredDate) {
          state.errors.preferredDate = "Please select your preferred date.";
        } else if (state.fulfillment.preferredDate < getTodayISO()) {
          state.errors.preferredDate = "Preferred date cannot be in the past.";
        }
        if (!state.fulfillment.preferredTime) {
          state.errors.preferredTime = "Please choose a preferred time slot.";
        }
      } else if (state.fulfillment.method === "delivery") {
        if (!state.fulfillment.deliveryMunicipality) {
          state.errors.deliveryMunicipality = "Select a delivery municipality.";
        }
        if (state.fulfillment.deliveryAddress.trim().length < 8) {
          state.errors.deliveryAddress =
            "Enter your complete delivery street/barangay address.";
        }
      }
      return Object.keys(state.errors).length === 0;
    }

    if (step === 4) {
      ensureValidPaymentSelection();
      const valid = getAvailablePaymentMethods();
      if (!valid.some((v) => v.id === state.payment.method)) {
        state.errors.payment = "Please choose an available payment method.";
      }
      return Object.keys(state.errors).length === 0;
    }

    if (step === 5) {
      if (!state.confirmedAccurate) {
        state.errors.confirm =
          "Please confirm that your order information is correct.";
        return false;
      }
      return true;
    }

    return true;
  }

  function renderProgress() {
    const progressEl = document.getElementById("checkout-progress");
    if (!progressEl) return;

    progressEl.innerHTML = STEPS.map((s) => {
      const cls =
        s.id === currentStep
          ? "is-active"
          : s.id < currentStep
          ? "is-done"
          : "";
      return `
        <button
          type="button"
          class="step-pill ${cls}"
          data-jump-step="${s.id}"
          ${s.id > currentStep ? "disabled" : ""}
        >
          ${s.label}
        </button>
      `;
    }).join("");

    progressEl.querySelectorAll("[data-jump-step]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = parseInt(btn.getAttribute("data-jump-step"), 10);
        if (target < currentStep) {
          currentStep = target;
          render();
        }
      });
    });
  }

  function renderSidebarSummary() {
    const items = window.Cart.getDetailedItems();
    const totals = computeTotals();

    return `
      <aside class="checkout-card" style="position: sticky; top: 88px;">
        <span class="eyebrow">Order Totals</span>
        <h3 style="font-size:1.15rem;">Summary (${window.Cart.getTotalCount()} items)</h3>
        <div style="display:flex; flex-direction:column; gap:0.65rem; max-height:280px; overflow-y:auto;">
          ${items
            .map(
              ({ product, selectedSize, quantity, lineTotal }) => `
            <div style="display:flex; justify-content:space-between; gap:0.75rem; font-size:0.88rem; border-bottom:1px solid var(--border-light); padding-bottom:0.5rem;">
              <div>
                <strong>${escapeHtml(product.name)}</strong><br />
                <span style="color:var(--text-muted);">Size: ${escapeHtml(
                  selectedSize || product.size || "Confirm via Messenger"
                )} &times; ${quantity}</span>
              </div>
              <span style="font-family:var(--font-mono); font-weight:600; white-space:nowrap;">${escapeHtml(
                lineTotal !== null ? window.formatPHP(lineTotal) : "Price TBD"
              )}</span>
            </div>
          `
            )
            .join("")}
        </div>
        <div class="summary-row">
          <span>Product Subtotal</span>
          <strong style="text-align:right;">${escapeHtml(totals.subtotalDisplay)}</strong>
        </div>
        <div class="summary-row">
          <span>${escapeHtml(
            state.fulfillment.method === "meetup"
              ? "Meet-up Fee"
              : state.fulfillment.method === "pickup"
              ? "Pickup Fee"
              : "Delivery Fee"
          )}</span>
          <span style="text-align:right; font-size:0.85rem;">${escapeHtml(totals.feeDisplay)}</span>
        </div>
        <div class="summary-row summary-row--total">
          <span>${totals.deliveryFeePending ? "Final Payable Amount" : "Total"}</span>
          <span style="text-align:right;">${escapeHtml(totals.totalDisplay)}</span>
        </div>
        ${
          totals.deliveryFeePending
            ? `<div class="notice-box" style="font-size:0.78rem;">
                <strong>Provisional Amount:</strong> Product subtotal excludes the delivery fee and is <strong>not</strong> the final payable total. Mountain Thrifts will confirm the exact fee before fulfillment.
              </div>`
            : ""
        }
        <div class="notice-box" style="font-size:0.8rem;">
          Verified account checkout — product totals are verified from our live catalog. Pending delivery fees and schedules are confirmed by Mountain Thrifts before fulfillment.
        </div>
      </aside>
    `;
  }

  function renderStepBody() {
    const cfg = window.STORE_CONFIG;
    const items = window.Cart.getDetailedItems();
    const totals = computeTotals();

    if (currentStep === 1) {
      return `
        <div>
          <span class="eyebrow">Step 1 of 5</span>
          <h2 style="margin-top:0.25rem;">Review Your Items</h2>
        </div>
        <div style="display:flex; flex-direction:column; gap:0.85rem;">
          ${items
            .map(
              ({ product, selectedSize, quantity, unitPrice, lineTotal }) => `
            <div class="cart-item">
              <div class="cart-item__img">
                <img src="${escapeHtml(product.images[0] || "")}" alt="${escapeHtml(
                product.imageAlts?.[0] || product.name
              )}" />
              </div>
              <div style="display:flex; justify-content:space-between; gap:0.75rem; flex-wrap:wrap; align-items:flex-start;">
                <div>
                  <strong>${escapeHtml(product.name)}</strong>
                  <div style="font-size:0.84rem; color:var(--text-muted); margin-top:0.2rem;">
                    Category: ${escapeHtml(
                      window.getCategoryLabel(product.category)
                    )} &bull; Size: ${escapeHtml(
                selectedSize || product.size || "Confirm via Messenger"
              )}
                  </div>
                  <div style="font-size:0.84rem; color:var(--text-muted);">
                    Qty: ${quantity} &times; ${escapeHtml(
                window.formatProductPrice(unitPrice)
              )}
                  </div>
                </div>
                <strong style="font-family:var(--font-mono);">${escapeHtml(
                  lineTotal !== null ? window.formatPHP(lineTotal) : "Price TBD"
                )}</strong>
              </div>
            </div>
          `
            )
            .join("")}
        </div>
        <div class="checkout-nav-btns">
          <button type="button" class="btn btn--outline" id="chk-edit-cart-btn">Edit Cart</button>
          <button type="button" class="btn btn--primary" id="chk-next-btn">Continue to Details &rarr;</button>
        </div>
      `;
    }

    if (currentStep === 2) {
      prefillAuthenticatedCustomer();
      const verifiedEmail = window.CustomerAuth?.getUser()?.email || state.customer.email;
      return `
        <div>
          <span class="eyebrow">Step 2 of 5</span>
          <h2 style="margin-top:0.25rem;">Customer Information</h2>
          <p style="margin:0.35rem 0 0; color:var(--text-muted); font-size:0.9rem;">
            Signed in as <strong>${escapeHtml(verifiedEmail)}</strong>. Meet-up or delivery details come next in Step 3.
          </p>
        </div>
        <div class="form-grid">
          <div class="form-field form-field--full">
            <label class="form-label" for="cust-fullname">Full Name *</label>
            <input id="cust-fullname" class="input ${state.errors.fullName ? "is-invalid" : ""}" type="text" value="${escapeHtml(state.customer.fullName)}" placeholder="Juan Dela Cruz" required />
            <span class="field-error">${escapeHtml(state.errors.fullName || "")}</span>
          </div>
          <div class="form-field">
            <label class="form-label" for="cust-mobile">Philippine Mobile Number *</label>
            <input id="cust-mobile" class="input ${state.errors.mobile ? "is-invalid" : ""}" type="tel" value="${escapeHtml(state.customer.mobile)}" placeholder="09171234567" required />
            <span class="field-error">${escapeHtml(state.errors.mobile || "")}</span>
          </div>
          <div class="form-field">
            <label class="form-label" for="cust-email">Verified Account Email *</label>
            <input id="cust-email" class="input ${state.errors.email ? "is-invalid" : ""}" type="email" value="${escapeHtml(verifiedEmail)}" readonly style="background-color:#f3efe6;" />
            <span class="field-error">${escapeHtml(state.errors.email || "")}</span>
          </div>
          <div class="form-field form-field--full">
            <label class="form-label" for="cust-notes">Additional Order Instructions (Optional)</label>
            <textarea id="cust-notes" class="textarea" placeholder="Sizing questions, preferred packaging, or special notes...">${escapeHtml(state.customer.notes)}</textarea>
          </div>
        </div>
        <div class="checkout-nav-btns">
          <button type="button" class="btn btn--outline" id="chk-prev-btn">&larr; Back</button>
          <button type="button" class="btn btn--primary" id="chk-next-btn">Continue to Fulfillment &rarr;</button>
        </div>
      `;
    }

    if (currentStep === 3) {
      const f = cfg.fulfillment;
      const enabledMunicipalities = (f.meetup?.municipalities || []).filter(
        (m) => m.enabled
      );
      const selectedMun = getSelectedMeetupMunicipality();
      const selectedLoc = getSelectedMeetupLocation();

      let detailSection = "";
      if (state.fulfillment.method === "meetup") {
        detailSection = `
          <div class="notice-box">
            <strong>Schedule Notice:</strong> ${escapeHtml(f.meetup.scheduleNotice)}
          </div>
          <div class="form-grid">
            <div class="form-field form-field--full">
              <label class="form-label" for="meetup-municipality">Select Municipality *</label>
              <select id="meetup-municipality" class="select ${state.errors.meetupMunicipality ? "is-invalid" : ""}">
                ${enabledMunicipalities
                  .map(
                    (m) => `
                  <option value="${escapeHtml(m.id)}" ${
                      m.id === state.fulfillment.meetupMunicipalityId ? "selected" : ""
                    }>${escapeHtml(m.name)}</option>
                `
                  )
                  .join("")}
              </select>
              <span class="field-error">${escapeHtml(state.errors.meetupMunicipality || "")}</span>
            </div>

            <div class="form-field form-field--full">
              <span class="form-label">Select Available Meeting Location *</span>
              <div class="location-list">
                ${(selectedMun?.locations || [])
                  .map((loc) => {
                    const isSelected =
                      loc.available && loc.id === state.fulfillment.meetupLocationId;
                    return `
                    <button
                      type="button"
                      class="location-option ${isSelected ? "is-selected" : ""} ${
                      !loc.available ? "is-unavailable" : ""
                    }"
                      data-select-location="${escapeHtml(loc.id)}"
                      ${!loc.available ? "disabled" : ""}
                    >
                      <div style="display:flex; justify-content:space-between; gap:0.5rem; width:100%; align-items:center;">
                        <strong>${escapeHtml(loc.name)}</strong>
                        <span class="badge ${loc.available ? "badge--available" : "badge--sold"}">
                          ${loc.available ? "Available" : "Unavailable"}
                        </span>
                      </div>
                      <small style="color:var(--text-muted);">${escapeHtml(loc.exactLocation)}</small>
                      <small style="color:var(--forest); font-family:var(--font-mono);">
                        Days: ${escapeHtml((loc.availableDays || []).join(", "))}
                      </small>
                      <small style="color:var(--text-muted);">${escapeHtml(loc.instructions)}</small>
                    </button>
                  `;
                  })
                  .join("")}
              </div>
              <span class="field-error">${escapeHtml(state.errors.meetupLocation || "")}</span>
            </div>

            <div class="form-field">
              <label class="form-label" for="meetup-date">Preferred Date *</label>
              <input id="meetup-date" type="date" min="${getTodayISO()}" class="input ${state.errors.preferredDate ? "is-invalid" : ""}" value="${escapeHtml(state.fulfillment.preferredDate)}" />
              <span class="field-error">${escapeHtml(state.errors.preferredDate || "")}</span>
            </div>

            <div class="form-field">
              <label class="form-label" for="meetup-time">Preferred Time Slot *</label>
              <select id="meetup-time" class="select ${state.errors.preferredTime ? "is-invalid" : ""}">
                ${(selectedLoc?.timeSlots || [])
                  .map(
                    (slot) => `
                  <option value="${escapeHtml(slot)}" ${
                      slot === state.fulfillment.preferredTime ? "selected" : ""
                    }>${escapeHtml(slot)}</option>
                `
                  )
                  .join("")}
              </select>
              <span class="field-error">${escapeHtml(state.errors.preferredTime || "")}</span>
            </div>

            <div class="form-field form-field--full">
              <label class="form-label" for="meetup-note">Optional Message to Seller (Meet-up)</label>
              <textarea id="meetup-note" class="textarea" placeholder="Preferred landmark side or availability notes...">${escapeHtml(state.fulfillment.meetupNote)}</textarea>
            </div>
          </div>
        `;
      } else if (state.fulfillment.method === "delivery") {
        const feeText =
          typeof f.delivery.fee === "number"
            ? window.formatPHP(f.delivery.fee)
            : "Pending — to be confirmed by Mountain Thrifts";
        detailSection = `
          <div class="notice-box">
            <strong>Delivery Fee:</strong> ${escapeHtml(feeText)}<br />
            <span>${escapeHtml(f.delivery.instructions)}</span>
          </div>
          <div class="form-grid">
            <div class="form-field form-field--full">
              <label class="form-label" for="delivery-municipality">Barangay (Bay, Laguna) *</label>
              <select id="delivery-municipality" class="select ${state.errors.deliveryMunicipality ? "is-invalid" : ""}">
                ${(f.delivery.deliveryMunicipalities || [])
                  .map(
                    (m) => `
                  <option value="${escapeHtml(m)}" ${
                      m === state.fulfillment.deliveryMunicipality ? "selected" : ""
                    }>${escapeHtml(m)}</option>
                `
                  )
                  .join("")}
              </select>
              <span class="field-error">${escapeHtml(state.errors.deliveryMunicipality || "")}</span>
            </div>
            <div class="form-field form-field--full">
              <label class="form-label" for="delivery-address">Complete Delivery Address (Bay, Laguna) *</label>
              <textarea id="delivery-address" class="textarea ${state.errors.deliveryAddress ? "is-invalid" : ""}" placeholder="House/Unit No., Street, Purok / Landmark (Bay, Laguna)">${escapeHtml(state.fulfillment.deliveryAddress)}</textarea>
              <span class="field-error">${escapeHtml(state.errors.deliveryAddress || "")}</span>
            </div>
            <div class="form-field form-field--full">
              <label class="form-label" for="delivery-note">Additional Delivery Instructions (Optional)</label>
              <input id="delivery-note" class="input" type="text" value="${escapeHtml(state.fulfillment.deliveryNote)}" placeholder="Gate color, preferred courier, or contact notes" />
            </div>
          </div>
        `;
      } else {
        detailSection = `
          <div class="notice-box">
            <strong>Seller-Approved Pickup:</strong><br />
            <span>${escapeHtml(f.pickup.pickupPointNote)}</span><br />
            <small>${escapeHtml(f.pickup.instructions)}</small>
          </div>
          <div class="form-field">
            <label class="form-label" for="pickup-note">Preferred Pickup Window / Note (Optional)</label>
            <textarea id="pickup-note" class="textarea" placeholder="Let the seller know your preferred day or time...">${escapeHtml(state.fulfillment.pickupNote)}</textarea>
          </div>
        `;
      }

      return `
        <div>
          <span class="eyebrow">Step 3 of 5</span>
          <h2 style="margin-top:0.25rem;">Select Fulfillment Method</h2>
          <p style="margin:0.35rem 0 0; color:var(--text-muted); font-size:0.9rem;">
            Choose Local Meet-up or Local Delivery within Bay, Laguna.
          </p>
        </div>

        <div class="option-cards" style="grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));">
          ${
            f.meetup?.enabled
              ? `<button type="button" class="option-card ${state.fulfillment.method === "meetup" ? "is-selected" : ""}" data-fulfillment="meetup">
                  <div class="option-card__title">Local Meet-up</div>
                  <div class="option-card__desc">Bay, Laguna public spot (schedule confirmed via Messenger).</div>
                </button>`
              : ""
          }
          ${
            f.delivery?.enabled
              ? `<button type="button" class="option-card ${state.fulfillment.method === "delivery" ? "is-selected" : ""}" data-fulfillment="delivery">
                  <div class="option-card__title">Local Delivery</div>
                  <div class="option-card__desc">Bay, Laguna barangays only (Cash on Delivery).</div>
                </button>`
              : ""
          }
          ${
            f.pickup?.enabled
              ? `<button type="button" class="option-card ${state.fulfillment.method === "pickup" ? "is-selected" : ""}" data-fulfillment="pickup">
                  <div class="option-card__title">Seller-Approved Pickup</div>
                  <div class="option-card__desc">Public Bay, Laguna pickup confirmed on Messenger.</div>
                </button>`
              : ""
          }
        </div>

        ${detailSection}

        <div class="checkout-nav-btns">
          <button type="button" class="btn btn--outline" id="chk-prev-btn">&larr; Back</button>
          <button type="button" class="btn btn--primary" id="chk-next-btn">Continue to Payment &rarr;</button>
        </div>
      `;
    }

    if (currentStep === 4) {
      ensureValidPaymentSelection();
      const paymentOpts = getAvailablePaymentMethods();
      const gcash = cfg.gcash;
      const hasGcashDetails = Boolean(gcash.accountName && gcash.accountNumber);

      return `
        <div>
          <span class="eyebrow">Step 4 of 5</span>
          <h2 style="margin-top:0.25rem;">Payment Method</h2>
          <p style="margin:0.35rem 0 0; color:var(--text-muted); font-size:0.9rem;">
            Currently available payment option for ${escapeHtml(state.fulfillment.method.toUpperCase())}. Only payment methods enabled in store settings appear below.
          </p>
        </div>

        <div class="option-cards" style="grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));">
          ${paymentOpts
            .map(
              (opt) => `
            <button type="button" class="option-card ${state.payment.method === opt.id ? "is-selected" : ""}" data-payment="${opt.id}">
              <div class="option-card__title">${escapeHtml(opt.title)}</div>
              <div class="option-card__desc">${escapeHtml(opt.desc)}</div>
            </button>
          `
            )
            .join("")}
        </div>

        ${
          state.payment.method === "gcash" && gcash.enabled
            ? `
          <div class="gcash-box">
            <img src="${escapeHtml(gcash.qrImage)}" alt="Mountain Thrifts GCash QR Code" class="gcash-qr" />
            <div style="display:flex; flex-direction:column; gap:0.5rem;">
              <strong style="font-family:var(--font-display); font-size:1.05rem;">Official GCash Account</strong>
              ${
                hasGcashDetails
                  ? `<div><strong>Account Name:</strong> ${escapeHtml(gcash.accountName)}</div>
                     <div><strong>GCash Number:</strong> <span style="font-family:var(--font-mono);">${escapeHtml(gcash.accountNumber)}</span></div>`
                  : `<div class="notice-box notice-box--danger">
                      <strong>Owner GCash Details Not Yet Set:</strong> Configure <code>gcash.accountName</code> and <code>gcash.accountNumber</code> in <code>js/config.js</code> before accepting GCash payments.
                    </div>`
              }
              <p style="margin:0; font-size:0.9rem; color:var(--text-muted);">
                ${escapeHtml(gcash.instructions)}
              </p>
              <small style="color:var(--forest); font-weight:600;">
                Status after checkout: Awaiting GCash Payment (Verified manually via Messenger screenshot).
              </small>
            </div>
          </div>
        `
            : `
          <div class="notice-box">
            <strong>Cash Payment Instructions:</strong><br />
            ${
              state.payment.method === "cash_meetup"
                ? "Prepare exact cash when meeting Mountain Thrifts at the seller-confirmed meet-up point."
                : state.payment.method === "cash_delivery"
                ? "Pay in cash directly upon delivery (Cash on Delivery) once the rider or courier arrives."
                : "Pay in cash upon picking up your items at the seller-confirmed pickup time."
            }
          </div>

          <div class="notice-box" style="background:var(--ivory); border-color:var(--border-light);">
            <strong>Payment Note:</strong><br />
            <span>GCash is currently disabled in store settings and is not accepted through this checkout. Orders start as <strong>Unpaid</strong> until payment is verified upon fulfillment.</span>
          </div>
        `
        }

        <div class="checkout-nav-btns">
          <button type="button" class="btn btn--outline" id="chk-prev-btn">&larr; Back</button>
          <button type="button" class="btn btn--primary" id="chk-next-btn">Review Order &rarr;</button>
        </div>
      `;
    }

    // STEP 5: REVIEW AND CONFIRM
    const mun = getSelectedMeetupMunicipality();
    const loc = getSelectedMeetupLocation();
    const paymentOpts = getAvailablePaymentMethods();
    const chosenPay = paymentOpts.find((p) => p.id === state.payment.method);

    return `
      <div>
        <span class="eyebrow">Step 5 of 5</span>
        <h2 style="margin-top:0.25rem;">Review &amp; Confirm Order</h2>
        <p style="margin:0.35rem 0 0; color:var(--text-muted); font-size:0.9rem;">
          Double-check all details before generating your official order receipt.
        </p>
      </div>

      <div class="spec-list" style="grid-template-columns:1fr; gap:0.85rem;">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:0.5rem;">
          <div>
            <span class="spec-item__label">Customer</span>
            <strong>${escapeHtml(state.customer.fullName)}</strong> &bull; ${escapeHtml(state.customer.mobile)}
            ${state.customer.email ? `<br /><small>${escapeHtml(state.customer.email)}</small>` : ""}
          </div>
          <button type="button" class="btn btn--outline btn--sm" data-edit-step="2">Edit</button>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:0.5rem; border-top:1px solid var(--border-light); padding-top:0.75rem;">
          <div>
            <span class="spec-item__label">Fulfillment</span>
            ${
              state.fulfillment.method === "meetup"
                ? `<strong>Local Meet-up</strong> — ${escapeHtml(mun?.name || "")}<br />
                   <span>${escapeHtml(loc?.name || "")}</span><br />
                   <small>Requested: ${escapeHtml(state.fulfillment.preferredDate)} (${escapeHtml(state.fulfillment.preferredTime)})</small>`
                : state.fulfillment.method === "delivery"
                ? `<strong>Local Delivery</strong> — ${escapeHtml(state.fulfillment.deliveryMunicipality)}<br />
                   <span>${escapeHtml(state.fulfillment.deliveryAddress)}</span>`
                : `<strong>Seller-Approved Pickup</strong> — Bay, Laguna (Public spot confirmed via Messenger)`
            }
          </div>
          <button type="button" class="btn btn--outline btn--sm" data-edit-step="3">Edit</button>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:0.5rem; border-top:1px solid var(--border-light); padding-top:0.75rem;">
          <div>
            <span class="spec-item__label">Payment &amp; Total</span>
            ${
              totals.deliveryFeePending
                ? `<strong>${escapeHtml(chosenPay?.title || "Cash")}</strong> &bull; Product Subtotal: ${escapeHtml(totals.subtotalDisplay)}<br />
                   <small style="color:var(--text-muted);">Delivery Fee: Pending — to be confirmed by Mountain Thrifts &bull; Final Payable Amount: To be confirmed by Mountain Thrifts</small>`
                : `<strong>${escapeHtml(chosenPay?.title || "Cash")}</strong> &bull; ${escapeHtml(totals.totalDisplay)}`
            }
          </div>
          <button type="button" class="btn btn--outline btn--sm" data-edit-step="4">Edit</button>
        </div>
      </div>

      <label style="display:flex; align-items:flex-start; gap:0.65rem; cursor:pointer; padding:0.75rem; border-radius:var(--radius-sm); background:var(--off-white); border:1px solid var(--border-light);">
        <input type="checkbox" id="confirm-accuracy-checkbox" ${state.confirmedAccurate ? "checked" : ""} style="width:20px; height:20px; accent-color:var(--forest); flex-shrink:0; margin-top:2px;" />
        <span style="font-size:0.92rem; font-weight:600;">
          I confirm that my order information is correct.
        </span>
      </label>
      <span class="field-error">${escapeHtml(state.errors.confirm || "")}</span>

      <div class="checkout-nav-btns">
        <button type="button" class="btn btn--outline" id="chk-prev-btn">&larr; Back</button>
        <button type="button" class="btn btn--primary" id="confirm-order-btn">CONFIRM MY ORDER</button>
      </div>
    `;
  }

  function bindStepListeners() {
    document.getElementById("chk-edit-cart-btn")?.addEventListener("click", () => {
      window.Cart.openDrawer();
    });

    document.getElementById("chk-prev-btn")?.addEventListener("click", () => {
      currentStep = Math.max(1, currentStep - 1);
      render();
    });

    document.getElementById("chk-next-btn")?.addEventListener("click", () => {
      if (validateStep(currentStep)) {
        currentStep = Math.min(5, currentStep + 1);
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        render();
      }
    });

    // Step 2 bindings
    document.getElementById("cust-fullname")?.addEventListener("input", (e) => {
      state.customer.fullName = e.target.value;
    });
    document.getElementById("cust-mobile")?.addEventListener("input", (e) => {
      state.customer.mobile = e.target.value;
    });
    document.getElementById("cust-email")?.addEventListener("input", (e) => {
      state.customer.email = e.target.value;
    });
    document.getElementById("cust-notes")?.addEventListener("input", (e) => {
      state.customer.notes = e.target.value;
    });

    // Step 3 bindings
    document.querySelectorAll("[data-fulfillment]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.fulfillment.method = btn.getAttribute("data-fulfillment");
        state.errors = {};
        ensureValidPaymentSelection();
        render();
      });
    });

    document
      .getElementById("meetup-municipality")
      ?.addEventListener("change", (e) => {
        state.fulfillment.meetupMunicipalityId = e.target.value;
        const mun = getSelectedMeetupMunicipality();
        const firstAvail = mun?.locations.find((l) => l.available);
        state.fulfillment.meetupLocationId = firstAvail ? firstAvail.id : "";
        state.fulfillment.preferredTime = firstAvail?.timeSlots[0] || "";
        render();
      });

    document.querySelectorAll("[data-select-location]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.disabled) return;
        const locId = btn.getAttribute("data-select-location");
        const mun = getSelectedMeetupMunicipality();
        const loc = mun?.locations.find((l) => l.id === locId && l.available);
        if (loc) {
          state.fulfillment.meetupLocationId = loc.id;
          state.fulfillment.preferredTime = loc.timeSlots[0] || "";
          render();
        }
      });
    });

    document.getElementById("meetup-date")?.addEventListener("change", (e) => {
      state.fulfillment.preferredDate = e.target.value;
    });
    document.getElementById("meetup-time")?.addEventListener("change", (e) => {
      state.fulfillment.preferredTime = e.target.value;
    });
    document.getElementById("meetup-note")?.addEventListener("input", (e) => {
      state.fulfillment.meetupNote = e.target.value;
    });

    document
      .getElementById("delivery-municipality")
      ?.addEventListener("change", (e) => {
        state.fulfillment.deliveryMunicipality = e.target.value;
      });
    document
      .getElementById("delivery-address")
      ?.addEventListener("input", (e) => {
        state.fulfillment.deliveryAddress = e.target.value;
      });
    document.getElementById("delivery-note")?.addEventListener("input", (e) => {
      state.fulfillment.deliveryNote = e.target.value;
    });
    document.getElementById("pickup-note")?.addEventListener("input", (e) => {
      state.fulfillment.pickupNote = e.target.value;
    });

    // Step 4 bindings
    document.querySelectorAll("[data-payment]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.payment.method = btn.getAttribute("data-payment");
        render();
      });
    });

    // Step 5 bindings
    document.querySelectorAll("[data-edit-step]").forEach((btn) => {
      btn.addEventListener("click", () => {
        currentStep = parseInt(btn.getAttribute("data-edit-step"), 10);
        render();
      });
    });

    document
      .getElementById("confirm-accuracy-checkbox")
      ?.addEventListener("change", (e) => {
        state.confirmedAccurate = e.target.checked;
      });

    document
      .getElementById("confirm-order-btn")
      ?.addEventListener("click", handleOrderSubmit);
  }

  async function handleOrderSubmit() {
    if (isSubmittingOrder) return;
    if (window.CustomerAuth && !window.CustomerAuth.requireVerifiedForCheckout()) {
      return;
    }
    if (!validateStep(5)) {
      render();
      return;
    }

    const detailedItems = window.Cart.getDetailedItems();
    if (detailedItems.length === 0) {
      window.UI?.showToast("Your cart is empty.", true);
      return;
    }

    const signature = JSON.stringify({
      items: detailedItems.map((d) => [d.product.id, d.selectedSize, d.quantity]),
      mobile: state.customer.mobile.trim(),
      method: state.fulfillment.method,
      pay: state.payment.method
    });

    if (lastSubmittedSignature === signature && window.Receipt.getActiveReceipt()) {
      window.UI?.showToast(
        "Order confirmation already generated for this cart in the current session."
      );
      window.UI?.navigateTo("receipt");
      return;
    }

    const cfg = window.STORE_CONFIG;
    const submitBtn = document.getElementById("confirm-order-btn");
    isSubmittingOrder = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Placing Verified Order...";
    }

    let mun = null;
    let loc = null;
    if (state.fulfillment.method === "meetup") {
      mun = getSelectedMeetupMunicipality();
      loc = getSelectedMeetupLocation();
    }

    let dbOrder = null;
    try {
      dbOrder = await window.SupabaseAuth.createVerifiedOrder({
        customerName: state.customer.fullName.trim(),
        customerPhone: state.customer.mobile.trim(),
        customerNotes: state.customer.notes.trim(),
        fulfillmentMethod: state.fulfillment.method,
        deliveryBarangay:
          state.fulfillment.method === "delivery" ? state.fulfillment.deliveryMunicipality : "",
        deliveryAddress:
          state.fulfillment.method === "delivery" ? state.fulfillment.deliveryAddress.trim() : "",
        meetupLocation:
          state.fulfillment.method === "meetup"
            ? `${mun?.name || "Bay, Laguna"} — ${loc?.name || ""}`.trim()
            : "",
        meetupSchedule:
          state.fulfillment.method === "meetup"
            ? `${state.fulfillment.preferredDate} (${state.fulfillment.preferredTime})`
            : "",
        paymentMethod: state.payment.method,
        items: detailedItems.map(({ product, selectedSize, quantity }) => ({
          product_id: product.id,
          selected_size: selectedSize || product.size || "Confirm via Messenger",
          quantity
        }))
      });
    } catch (err) {
      isSubmittingOrder = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "CONFIRM MY ORDER";
      }
      window.UI?.showToast(err?.message || "Order could not be placed.", true);
      return;
    }

    // Build receipt strictly from the trusted server-returned order record
    const serverItems = Array.isArray(dbOrder.items) ? dbOrder.items : [];
    const serverSubtotal = Number(dbOrder.subtotal) || 0;
    const serverFee =
      dbOrder.delivery_fee === null || dbOrder.delivery_fee === undefined
        ? null
        : Number(dbOrder.delivery_fee);
    const serverTotal = Number(dbOrder.total) || 0;
    const deliveryFeePending = Boolean(dbOrder.delivery_fee_pending);
    const hasUnpriced = Boolean(dbOrder.has_unpriced_items);
    const allUnpriced = hasUnpriced && serverSubtotal === 0;
    const totalIsProvisional = Boolean(
      dbOrder.total_is_provisional || deliveryFeePending || hasUnpriced
    );

    const totals = {
      subtotal: serverSubtotal,
      subtotalDisplay: allUnpriced
        ? "To be confirmed via Messenger"
        : hasUnpriced
        ? `${window.formatPHP(serverSubtotal)} + TBD items`
        : window.formatPHP(serverSubtotal),
      fee: serverFee,
      deliveryFeePending,
      totalIsProvisional,
      provisionalTotal: serverTotal,
      feeDisplay: deliveryFeePending
        ? "Pending — to be confirmed by Mountain Thrifts"
        : serverFee === null
        ? "Pending — to be confirmed by Mountain Thrifts"
        : serverFee === 0
        ? `₱0.00 (${
            dbOrder.fulfillment_method === "meetup"
              ? "Meet-up"
              : dbOrder.fulfillment_method === "pickup"
              ? "Pickup"
              : "Delivery"
          })`
        : window.formatPHP(serverFee),
      totalDisplay: deliveryFeePending
        ? "To be confirmed by Mountain Thrifts"
        : allUnpriced
        ? "To be confirmed via Messenger"
        : hasUnpriced
        ? `${window.formatPHP(serverTotal)} + TBD items`
        : window.formatPHP(serverTotal)
    };

    let fulfillmentPayload = {};
    if (dbOrder.fulfillment_method === "meetup") {
      fulfillmentPayload = {
        method: "meetup",
        methodLabel: "Local Meet-up",
        municipality: mun?.name || "Bay, Laguna",
        locationName: dbOrder.meetup_location || loc?.name || "",
        exactLocation: loc?.exactLocation || "",
        preferredDate: state.fulfillment.preferredDate,
        preferredTime: state.fulfillment.preferredTime,
        note: state.fulfillment.meetupNote.trim()
      };
    } else if (dbOrder.fulfillment_method === "delivery") {
      fulfillmentPayload = {
        method: "delivery",
        methodLabel: "Local Delivery",
        municipality: dbOrder.delivery_barangay || state.fulfillment.deliveryMunicipality,
        address: dbOrder.delivery_address || state.fulfillment.deliveryAddress.trim(),
        note: state.fulfillment.deliveryNote.trim(),
        instructions: cfg.fulfillment.delivery.instructions
      };
    } else {
      fulfillmentPayload = {
        method: "pickup",
        methodLabel: "Seller-Approved Pickup",
        pickupNote: cfg.fulfillment.pickup.pickupPointNote,
        note: state.fulfillment.pickupNote.trim()
      };
    }

    const paymentMap = {
      gcash: {
        methodLabel: "GCash",
        status: "Unpaid — Awaiting GCash Verification",
        instructions: cfg.gcash.instructions
      },
      cash_meetup: {
        methodLabel: "Cash upon Meet-up",
        status: "Unpaid — Pay Cash at Meet-up",
        instructions:
          "Prepare exact cash for the confirmed meet-up schedule with Mountain Thrifts."
      },
      cash_delivery: {
        methodLabel: "Cash on Delivery",
        status: "Unpaid — Cash on Delivery",
        instructions: "Pay in cash upon arrival of your confirmed delivery."
      },
      cash_pickup: {
        methodLabel: "Cash on Pickup",
        status: "Unpaid — Cash on Pickup",
        instructions:
          "Pay in cash when picking up your items at the seller-confirmed time."
      }
    };

    const orderPayload = {
      reference: dbOrder.order_number,
      orderStatus: "Pending Seller Confirmation",
      createdAtText: dbOrder.created_at
        ? new Date(dbOrder.created_at).toLocaleString("en-PH", {
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit"
          })
        : undefined,
      customer: {
        fullName: dbOrder.customer_name,
        mobile: dbOrder.customer_phone,
        email: dbOrder.customer_email,
        notes: dbOrder.customer_notes || ""
      },
      fulfillment: fulfillmentPayload,
      items: serverItems.map((it) => ({
        id: it.product_id,
        name: it.product_name_snapshot,
        image: it.product_image_snapshot || "",
        categoryLabel: window.getCategoryLabel(it.product_category_snapshot),
        size: it.selected_size || "Confirm via Messenger",
        quantity: it.quantity,
        unitPrice: it.unit_price === null || it.unit_price === undefined ? null : Number(it.unit_price),
        lineTotal: it.line_total === null || it.line_total === undefined ? null : Number(it.line_total)
      })),
      totals,
      payment: paymentMap[dbOrder.payment_method] || paymentMap.cash_delivery
    };

    isSubmittingOrder = false;
    lastSubmittedSignature = signature;
    window.Receipt.createAndShow(orderPayload);
    window.Cart.clear();
    window.UI?.showToast(`Order ${dbOrder.order_number} saved! Save or print your confirmation receipt.`);
  }

  function render() {
    if (window.CustomerAuth && !window.CustomerAuth.requireVerifiedForCheckout()) {
      return;
    }
    prefillAuthenticatedCustomer();
    initDefaults();
    renderProgress();
    const root = document.getElementById("checkout-root");
    if (!root) return;

    if (window.Cart.getDetailedItems().length === 0) {
      root.innerHTML = `
        <div class="info-panel" style="text-align:center; padding:3rem 1.5rem;">
          <h2>Your Cart Is Empty</h2>
          <p style="color:var(--text-muted); margin:0.6rem 0 1.25rem;">
            Add at least one available product before starting checkout.
          </p>
          <button type="button" class="btn btn--primary" id="empty-chk-shop-btn">Go to Shop</button>
        </div>
      `;
      document
        .getElementById("empty-chk-shop-btn")
        ?.addEventListener("click", () => window.UI?.navigateTo("shop"));
      return;
    }

    root.innerHTML = `
      <div class="checkout-layout">
        <div class="checkout-card">${renderStepBody()}</div>
        ${renderSidebarSummary()}
      </div>
    `;

    bindStepListeners();
  }

  return {
    start,
    render
  };
})();
