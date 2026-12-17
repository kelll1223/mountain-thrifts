/**
 * ============================================================================
 * MOUNTAIN THRIFTS — ORDER RECEIPT & MESSENGER HANDOFF MODULE
 * ============================================================================
 * Generates printable, shareable digital receipts and formats the complete
 * order + Laguna meet-up/delivery summary for Facebook Messenger handoff.
 */

window.Receipt = (function () {
  let activeReceipt = null;

  function generateOrderReference() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `MT-${y}${m}${d}-${rand}`;
  }

  function formatDateTime(dateObj) {
    return dateObj.toLocaleString("en-PH", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function buildPlainTextReceipt(order) {
    const ownerReseller = window.STORE_CONFIG?.ownerReseller || "KelOnSocials969";
    const lines = [
      "========================================",
      "MOUNTAIN THRIFTS — ORDER RECEIPT",
      "WEAR THE CULTURE.",
      `Owner / Reseller: ${ownerReseller}`,
      "========================================",
      `Order Reference: ${order.reference}`,
      `Date & Time: ${order.createdAtText}`,
      `Order Status: ${order.orderStatus}`,
      "",
      "CUSTOMER INFORMATION:",
      `Name: ${order.customer.fullName}`,
      `Mobile: ${order.customer.mobile}`,
      order.customer.email ? `Email: ${order.customer.email}` : null,
      order.customer.notes ? `Customer Note: ${order.customer.notes}` : null,
      "",
      "FULFILLMENT DETAILS:",
      `Method: ${order.fulfillment.methodLabel}`
    ];

    if (order.fulfillment.method === "meetup") {
      lines.push(`Municipality: ${order.fulfillment.municipality}`);
      lines.push(`Requested Meet-up Point: ${order.fulfillment.locationName}`);
      lines.push(`Public Spot Note: ${order.fulfillment.exactLocation}`);
      lines.push(`Requested Date: ${order.fulfillment.preferredDate}`);
      lines.push(`Requested Time Slot: ${order.fulfillment.preferredTime}`);
      lines.push(
        "Schedule Status: PREFERRED MEET-UP SCHEDULE — AWAITING SELLER CONFIRMATION"
      );
      if (order.fulfillment.note) {
        lines.push(`Meet-up Message: ${order.fulfillment.note}`);
      }
    } else if (order.fulfillment.method === "delivery") {
      lines.push(`Barangay / Area: ${order.fulfillment.municipality}`);
      lines.push(`Delivery Address: ${order.fulfillment.address}`);
      if (order.fulfillment.note) {
        lines.push(`Delivery Instructions: ${order.fulfillment.note}`);
      }
      lines.push("Delivery Status: AWAITING SELLER CONFIRMATION");
    } else {
      lines.push(`Pickup Note: ${order.fulfillment.pickupNote}`);
      if (order.fulfillment.note) {
        lines.push(`Preferred Pickup Note: ${order.fulfillment.note}`);
      }
      lines.push("Pickup Status: AWAITING SELLER CONFIRMATION");
    }

    lines.push("", "ORDER DETAILS:");
    order.items.forEach((item, idx) => {
      const unitStr =
        item.unitPrice !== null && item.unitPrice !== undefined
          ? window.formatPHP(item.unitPrice)
          : "Price TBD";
      const lineStr =
        item.lineTotal !== null && item.lineTotal !== undefined
          ? window.formatPHP(item.lineTotal)
          : "Confirm via Messenger";
      lines.push(
        `${idx + 1}. ${item.name} [${item.categoryLabel}] | Size: ${
          item.size || "Confirm via Messenger"
        } | Qty: ${item.quantity} x ${unitStr} = ${lineStr}`
      );
    });

    lines.push(
      "",
      `Subtotal: ${order.totals.subtotalDisplay || window.formatPHP(order.totals.subtotal)}`,
      `Delivery / Meet-up Fee: ${order.totals.feeDisplay}`,
      `Total Amount: ${order.totals.totalDisplay}`,
      "",
      "PAYMENT DETAILS:",
      `Payment Method: ${order.payment.methodLabel}`,
      `Payment Status: ${order.payment.status}`,
      `Instructions: ${order.payment.instructions}`,
      "",
      "NOTE: Static storefront — stock, fees, and schedules are confirmed manually by Mountain Thrifts via Messenger.",
      "========================================"
    );

    return lines.filter((line) => line !== null).join("\n");
  }

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (err) {
        // Fallback below
      }
    }
    try {
      const temp = document.createElement("textarea");
      temp.value = text;
      temp.setAttribute("readonly", "");
      temp.style.position = "fixed";
      temp.style.opacity = "0";
      document.body.appendChild(temp);
      temp.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(temp);
      return ok;
    } catch (err) {
      return false;
    }
  }

  function isMessengerConfigured() {
    const url = (window.STORE_CONFIG?.messengerUrl || "").trim();
    return Boolean(url && url !== "YOUR_FACEBOOK_MESSENGER_LINK" && /^https?:\/\//i.test(url));
  }

  function createAndShow(orderInput) {
    const now = new Date();
    const order = {
      ...orderInput,
      reference: generateOrderReference(),
      createdAtText: formatDateTime(now),
      orderStatus: "Receipt Generated • Awaiting Messenger Submission"
    };
    order.plainText = buildPlainTextReceipt(order);
    activeReceipt = order;
    render();
    window.UI?.navigateTo("receipt");
    return order;
  }

  function render() {
    const root = document.getElementById("receipt-root");
    if (!root) return;

    if (!activeReceipt) {
      root.innerHTML = `
        <div class="info-panel" style="text-align:center; padding:3rem 1.5rem;">
          <h2>No Order Receipt Yet</h2>
          <p style="color:var(--text-muted); margin:0.6rem 0 1.25rem;">
            Complete checkout with items in your cart to generate an order receipt.
          </p>
          <button type="button" class="btn btn--primary" id="receipt-go-shop-btn">Browse Shop</button>
        </div>
      `;
      document
        .getElementById("receipt-go-shop-btn")
        ?.addEventListener("click", () => window.UI?.navigateTo("shop"));
      return;
    }

    const o = activeReceipt;
    const messengerReady = isMessengerConfigured();

    let fulfillmentHtml = "";
    if (o.fulfillment.method === "meetup") {
      fulfillmentHtml = `
        <div class="receipt-grid">
          <div><strong>Fulfillment Method:</strong><br />${escapeHtml(o.fulfillment.methodLabel)}</div>
          <div><strong>Municipality:</strong><br />${escapeHtml(o.fulfillment.municipality)}</div>
          <div><strong>Requested Meet-up Point:</strong><br />${escapeHtml(o.fulfillment.locationName)}</div>
          <div><strong>Requested Date &amp; Time:</strong><br />${escapeHtml(o.fulfillment.preferredDate)} &bull; ${escapeHtml(o.fulfillment.preferredTime)}</div>
        </div>
        <div class="notice-box" style="margin-top:0.9rem;">
          <strong>PREFERRED MEET-UP SCHEDULE — AWAITING SELLER CONFIRMATION</strong><br />
          <span>${escapeHtml(o.fulfillment.exactLocation)}</span>
          ${o.fulfillment.note ? `<br /><em>Customer note: ${escapeHtml(o.fulfillment.note)}</em>` : ""}
        </div>
      `;
    } else if (o.fulfillment.method === "delivery") {
      fulfillmentHtml = `
        <div class="receipt-grid">
          <div><strong>Fulfillment Method:</strong><br />${escapeHtml(o.fulfillment.methodLabel)}</div>
          <div><strong>Barangay (Bay, Laguna):</strong><br />${escapeHtml(o.fulfillment.municipality)}</div>
          <div style="grid-column:1 / -1;"><strong>Delivery Address:</strong><br />${escapeHtml(o.fulfillment.address)}</div>
        </div>
        <div class="notice-box" style="margin-top:0.9rem;">
          <strong>AWAITING SELLER CONFIRMATION</strong><br />
          <span>${escapeHtml(o.fulfillment.instructions)}</span>
          ${o.fulfillment.note ? `<br /><em>Delivery note: ${escapeHtml(o.fulfillment.note)}</em>` : ""}
        </div>
      `;
    } else {
      fulfillmentHtml = `
        <div class="receipt-grid">
          <div><strong>Fulfillment Method:</strong><br />${escapeHtml(o.fulfillment.methodLabel)}</div>
          <div><strong>Location Area:</strong><br />Bay, Laguna (Shared by Seller)</div>
        </div>
        <div class="notice-box" style="margin-top:0.9rem;">
          <strong>AWAITING SELLER CONFIRMATION</strong><br />
          <span>${escapeHtml(o.fulfillment.pickupNote)}</span>
          ${o.fulfillment.note ? `<br /><em>Pickup note: ${escapeHtml(o.fulfillment.note)}</em>` : ""}
        </div>
      `;
    }

    root.innerHTML = `
      <div class="receipt-wrapper">
        <div class="notice-box no-print">
          <strong>Important:</strong> Your order is <strong>not confirmed yet</strong>. This static site does not store orders centrally or reserve stock automatically. Send this receipt to Mountain Thrifts via Messenger so the seller can confirm availability, fees, and schedule.
        </div>

        <!-- Printable Digital Receipt -->
        <article class="receipt-sheet" id="printable-receipt">
          <div class="receipt-header">
            <div>
              <div class="eyebrow eyebrow--dark">WEAR THE CULTURE.</div>
              <h1 style="font-size:1.75rem; color:var(--white); margin-top:0.25rem;">MOUNTAIN THRIFTS</h1>
              <div style="font-family:var(--font-mono); font-size:0.8rem; color:var(--silver); margin-top:0.2rem;">
                ORDER RECEIPT &bull; OWNER / RESELLER: ${escapeHtml(window.STORE_CONFIG?.ownerReseller || "KelOnSocials969")}
              </div>
            </div>
            <div style="text-align:right;">
              <div class="receipt-ref">${escapeHtml(o.reference)}</div>
              <div style="font-size:0.84rem; color:#d5dad3; margin-top:0.2rem;">${escapeHtml(o.createdAtText)}</div>
              <span class="badge badge--available" style="margin-top:0.45rem;">${escapeHtml(o.orderStatus)}</span>
            </div>
          </div>

          <div class="receipt-section">
            <h3>Customer Information</h3>
            <div class="receipt-grid">
              <div><strong>Full Name:</strong><br />${escapeHtml(o.customer.fullName)}</div>
              <div><strong>Mobile Number:</strong><br />${escapeHtml(o.customer.mobile)}</div>
              ${o.customer.email ? `<div><strong>Email:</strong><br />${escapeHtml(o.customer.email)}</div>` : ""}
              ${o.customer.notes ? `<div><strong>Order Notes:</strong><br />${escapeHtml(o.customer.notes)}</div>` : ""}
            </div>
          </div>

          <div class="receipt-section">
            <h3>Fulfillment &amp; Schedule</h3>
            ${fulfillmentHtml}
          </div>

          <div class="receipt-section">
            <h3>Order Details</h3>
            <table class="receipt-items-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Size</th>
                  <th>Qty</th>
                  <th>Unit</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                ${o.items
                  .map(
                    (item) => `
                  <tr>
                    <td>
                      <strong>${escapeHtml(item.name)}</strong><br />
                      <small style="color:var(--text-muted);">${escapeHtml(item.categoryLabel)}</small>
                    </td>
                    <td>${escapeHtml(item.size || "Confirm via Messenger")}</td>
                    <td>${item.quantity}</td>
                    <td>${escapeHtml(
                      item.unitPrice !== null && item.unitPrice !== undefined
                        ? window.formatPHP(item.unitPrice)
                        : "TBD"
                    )}</td>
                    <td><strong>${escapeHtml(
                      item.lineTotal !== null && item.lineTotal !== undefined
                        ? window.formatPHP(item.lineTotal)
                        : "Confirm via Messenger"
                    )}</strong></td>
                  </tr>
                `
                  )
                  .join("")}
              </tbody>
            </table>

            <div style="margin-top:1rem; max-width:360px; margin-left:auto; display:flex; flex-direction:column; gap:0.45rem;">
              <div class="summary-row">
                <span>Subtotal</span>
                <strong style="text-align:right;">${escapeHtml(
                  o.totals.subtotalDisplay || window.formatPHP(o.totals.subtotal)
                )}</strong>
              </div>
              <div class="summary-row">
                <span>Delivery / Meet-up Fee</span>
                <span>${escapeHtml(o.totals.feeDisplay)}</span>
              </div>
              <div class="summary-row summary-row--total">
                <span>Total Amount</span>
                <span>${escapeHtml(o.totals.totalDisplay)}</span>
              </div>
            </div>
          </div>

          <div class="receipt-section">
            <h3>Payment Details</h3>
            <div class="receipt-grid">
              <div><strong>Payment Method:</strong><br />${escapeHtml(o.payment.methodLabel)}</div>
              <div><strong>Payment Status:</strong><br /><span class="badge badge--silver">${escapeHtml(o.payment.status)}</span></div>
            </div>
            <p style="margin:0.75rem 0 0; font-size:0.9rem; color:var(--text-muted);">
              ${escapeHtml(o.payment.instructions)}
            </p>
          </div>
        </article>

        <!-- Messenger Handoff & Receipt Actions -->
        <section class="messenger-panel no-print">
          <div>
            <span class="eyebrow eyebrow--dark">Final Step / Manual Send Required</span>
            <h2 style="color:var(--white); margin-top:0.35rem;">Send Your Order to Mountain Thrifts</h2>
            <p style="color:#d5dad3; margin:0.45rem 0 0; font-size:0.93rem;">
              Browsers cannot automatically send messages to Facebook Messenger. Click below to copy your full receipt and open our Messenger chat, then paste and press <strong>SEND</strong>.
            </p>
          </div>

          <div id="messenger-feedback" class="notice-box notice-box--dark hidden"></div>

          <div class="receipt-actions-row">
            <button type="button" class="btn btn--primary" id="send-messenger-btn">
              SEND ORDER THROUGH MESSENGER
            </button>
            <button type="button" class="btn btn--outline-light" id="copy-receipt-btn">
              Copy Receipt Text
            </button>
            <button type="button" class="btn btn--outline-light" id="share-receipt-btn">
              Share Receipt
            </button>
            <button type="button" class="btn btn--silver" id="print-receipt-btn">
              Print / Save as PDF
            </button>
          </div>

          <details>
            <summary style="cursor:pointer; font-family:var(--font-mono); font-size:0.8rem; color:var(--sage);">
              View / Manually Copy Formatted Receipt Text
            </summary>
            <textarea id="receipt-raw-textarea" class="receipt-raw-box" readonly style="margin-top:0.65rem;">${escapeHtml(
              o.plainText
            )}</textarea>
          </details>

          <div style="padding-top:0.5rem; border-top:1px solid var(--border-dark);">
            <button type="button" class="btn btn--outline-light btn--sm" id="receipt-back-shop-btn">
              &larr; Back to Shop
            </button>
          </div>
        </section>
      </div>
    `;

    const feedbackEl = document.getElementById("messenger-feedback");

    document
      .getElementById("send-messenger-btn")
      ?.addEventListener("click", async () => {
        const copied = await copyText(o.plainText);
        const isMeetup = o.fulfillment.method === "meetup";
        const instructionText = isMeetup
          ? "Your order details have been copied. Paste them into our Messenger conversation to confirm your order and preferred meetup schedule."
          : "Your order receipt has been copied. Paste it into our Messenger conversation and press SEND.";

        if (!isMessengerConfigured()) {
          if (feedbackEl) {
            feedbackEl.classList.remove("hidden");
            feedbackEl.innerHTML = copied
              ? `<strong>Receipt Copied!</strong> Open Mountain Thrifts on Facebook Messenger, paste your receipt text, and press <strong>SEND</strong>.`
              : `Please copy your receipt text below and send it to Mountain Thrifts on Facebook Messenger.`;
          }
          window.UI?.showToast(
            copied
              ? "Receipt copied! Paste it into Mountain Thrifts Messenger."
              : "Copy your receipt text below and send via Messenger."
          );
          return;
        }

        if (feedbackEl) {
          feedbackEl.classList.remove("hidden");
          feedbackEl.innerHTML = copied
            ? `<strong>${escapeHtml(instructionText)}</strong>`
            : `We opened Messenger, but clipboard access was blocked. Open "View / Manually Copy Formatted Receipt Text" below, copy it, and paste it in Messenger.`;
        }

        window.open(window.STORE_CONFIG.messengerUrl, "_blank", "noopener,noreferrer");
        window.UI?.showToast(
          copied
            ? "Receipt copied! Paste it into Messenger and press SEND."
            : "Messenger opened. Copy the receipt text manually below."
        );
      });

    document
      .getElementById("copy-receipt-btn")
      ?.addEventListener("click", async () => {
        const ok = await copyText(o.plainText);
        if (ok) {
          window.UI?.showToast("Order receipt copied to clipboard.");
        } else {
          const box = document.getElementById("receipt-raw-textarea");
          if (box) {
            box.closest("details")?.setAttribute("open", "true");
            box.focus();
            box.select();
          }
          window.UI?.showToast(
            "Clipboard blocked — receipt text selected for manual copy.",
            true
          );
        }
      });

    document
      .getElementById("share-receipt-btn")
      ?.addEventListener("click", async () => {
        if (navigator.share) {
          try {
            await navigator.share({
              title: `Mountain Thrifts Receipt (${o.reference})`,
              text: o.plainText
            });
            return;
          } catch (err) {
            if (err && err.name === "AbortError") return;
          }
        }
        const ok = await copyText(o.plainText);
        window.UI?.showToast(
          ok
            ? "Web Share unavailable on this device — receipt copied to clipboard instead."
            : "Please copy the receipt text manually below.",
          !ok
        );
      });

    document.getElementById("print-receipt-btn")?.addEventListener("click", () => {
      window.print();
    });

    document
      .getElementById("receipt-back-shop-btn")
      ?.addEventListener("click", () => {
        window.UI?.navigateTo("shop");
      });
  }

  return {
    createAndShow,
    render,
    getActiveReceipt: () => activeReceipt
  };
})();
