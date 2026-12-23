"use strict";

import { qs, qsa } from "../core/dom.js?v=5.4.0";
import { delegate } from "../core/events.js?v=5.4.0";

/**
 * Copies a promo code string to the clipboard with a safe fallback.
 * @param {string} code - Promo code to copy.
 * @returns {Promise<boolean>} True if copy succeeded.
 */
async function copyText(code) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(code);
      return true;
    }
  } catch { /* fallback below */ }
  try {
    const area = document.createElement("textarea");
    area.value = code;
    area.setAttribute("readonly", "");
    area.className = "sr-only";
    document.body.append(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return Boolean(ok);
  } catch {
    return false;
  }
}

/**
 * Initializes print-coupon buttons on the Special Offers page.
 * @returns {void}
 */
export function initCouponPrint() {
  const grid = qs('[data-js="coupon-grid"]');
  if (!grid) return;

  delegate(grid, "click", '[data-js="print-coupon"]', (_event, btn) => {
    const cards = qsa('[data-js="coupon-card"]', grid);
    for (const card of cards) {
      card.classList.remove("coupon-card--print-target");
    }
    const targetCard = btn.closest('[data-js="coupon-card"]');
    if (targetCard) {
      targetCard.classList.add("coupon-card--print-target");
    }
    window.print();
  });
}

/**
 * Initializes copy-code buttons for promo vouchers on Home and Special Offers.
 * @returns {void}
 */
export function initPromoCopy() {
  const buttons = qsa('[data-js="copy-code"]');
  if (buttons.length === 0) return;

  delegate(document, "click", '[data-js="copy-code"]', async (_event, btn) => {
    const code = btn.getAttribute("data-code");
    if (!code) return;

    const labelEl = qs('[data-js="copy-label"]', btn);
    const original = btn.getAttribute("data-original-label") || (labelEl ? labelEl.textContent : "Copy Code");
    btn.setAttribute("data-original-label", original);

    const ok = await copyText(code);
    btn.classList.add("btn--copy-done");
    if (labelEl) {
      labelEl.textContent = ok ? `Copied: ${code}` : `Code: ${code}`;
    }

    window.setTimeout(() => {
      btn.classList.remove("btn--copy-done");
      if (labelEl) {
        labelEl.textContent = original;
      }
    }, 2200);
  });
}
