"use strict";

import { qs, qsa, setText, createEl } from "../core/dom.js?v=5.4.0";
import { delegate } from "../core/events.js?v=5.4.0";
import { getQueryParam } from "../core/utils.js?v=5.4.0";
import {
  createStarRow,
  getFallbackImage,
  getRoleMode,
  loadProducts,
  setRoleMode,
  showToast
} from "../core/products-store.js?v=5.4.0";
import { renderPdpBuyBox, renderPdpMedia, renderPdpSections } from "./pdp-render.js?v=5.4.0";

function syncPdpRole(root, role) {
  for (const btn of qsa('[data-js="role-btn"]', root)) {
    const active = btn.getAttribute("data-role") === role;
    btn.classList.toggle("role-pill__btn--active", active);
    btn.setAttribute("aria-pressed", String(active));
  }
}

function showPdpStatus(root, title, message) {
  const status = qs('[data-js="pdp-status"]', root);
  if (!status) return;
  status.hidden = false;
  status.textContent = "";
  status.append(
    createEl("h1", { className: "section-heading", text: title }),
    createEl("p", { className: "section-lead", text: message })
  );
  const actions = createEl("div", { className: "catalog-empty__actions" });
  actions.append(
    createEl("a", { className: "btn btn--blue", text: "Browse Equipment Showroom", attrs: { href: "./products.html" } }),
    createEl("a", { className: "btn btn--primary", text: "Call (815) 909-5272", attrs: { href: "tel:+18159095272" } })
  );
  status.append(actions);
}

/**
 * Initializes Pozitive's 50/50 Showcase & Tabbed Equipment Dossier page (?id=<id>).
 * @returns {Promise<void>}
 */
export async function initProductDetailPage() {
  const root = qs('[data-js="page-product-detail"]');
  if (!root) return;

  const allProducts = await loadProducts();
  if (allProducts.length === 0) {
    showPdpStatus(root, "Equipment details unavailable", "Our online equipment specifications could not be loaded right now. Call our Shorewood team at (815) 909-5272 for model availability and Manual J sizing.");
    return;
  }

  const reqId = getQueryParam("id", "") || getQueryParam("model", "");
  const product = reqId
    ? allProducts.find((p) => p.id === reqId)
    : (allProducts.find((p) => p.id === "9ff1077b-2ec5-48ab-81a8-d42a05c231b8") || allProducts[0]);

  if (!product) {
    showPdpStatus(root, "Equipment model not found", "The requested model ID is not in our current showroom catalog. Browse all available equipment or call (815) 909-5272 for help.");
    return;
  }

  const status = qs('[data-js="pdp-status"]', root);
  if (status) status.hidden = true;
  for (const sel of ['[data-js="pdp-content"]', '[data-js="pdp-tabs-section"]', '[data-js="pdp-related-section"]']) {
    const el = qs(sel, root);
    if (el) el.hidden = false;
  }

  let role = getRoleMode();

  function renderPage() {
    document.title = `${product.name} | Pozitive Heating & Cooling, Inc.`;
    syncPdpRole(root, role);
    setText(qs('[data-js="pdp-crumb-cat"]', root), product.originalCategory || product.category);
    setText(qs('[data-js="pdp-crumb-model"]', root), product.name);
    setText(qs('[data-js="pdp-brand"]', root), product.brand || "OEM Certified");
    setText(qs('[data-js="pdp-eff-badge"]', root), product.efficiency || "High Efficiency");
    setText(qs('[data-js="pdp-title"]', root), product.name);
    const revs = Array.isArray(product.reviews) ? product.reviews : [];
    const totalCount = Math.max(Number(product.reviewCount) || 0, revs.length);
    setText(qs('[data-js="pdp-tab-rev-label"]', root), totalCount > 0 ? `Verified Reviews (${totalCount})` : "Customer Reviews");
    setText(qs('[data-js="pdp-bar-name"]'), product.name);
    setText(qs('[data-js="pdp-bar-meta"]'), `${product.brand} - ${product.efficiency || "Certified Install"}`);

    const ratingRow = qs('[data-js="pdp-rating-row"]', root);
    if (ratingRow) ratingRow.hidden = !(totalCount > 0 && Number(product.avgRating) > 0);
    if (totalCount > 0 && Number(product.avgRating) > 0) {
      const topStars = qs('[data-js="pdp-top-stars"]', root);
      if (topStars) {
        topStars.textContent = "";
        topStars.append(createStarRow(product.avgRating));
      }
      setText(qs('[data-js="pdp-top-rating-text"]', root), `${Number(product.avgRating).toFixed(1)} (${totalCount} ${revs.length > 0 ? "verified reviews" : "ratings"})`);
    }

    renderPdpMedia(root, product);
    renderPdpBuyBox(root, product, role);
    renderPdpSections(root, product, allProducts, role);
  }

  delegate(root, "click", '[data-js="role-btn"]', (_e, btn) => {
    role = btn.getAttribute("data-role") || "consumer";
    setRoleMode(role);
    renderPage();
    showToast(role === "employee" ? "Field Tech mode unlocked: Shorewood depot trade pricing active." : "Homeowner View active.", role === "employee" ? "success" : "info");
  });

  delegate(root, "click", '[data-js="jump-reviews"]', () => {
    const revTrigger = qs('[data-pdp-rev-tab="true"]', root);
    if (revTrigger instanceof HTMLElement && revTrigger.getAttribute("aria-expanded") !== "true") {
      revTrigger.click();
    }
  });

  delegate(root, "click", '[data-js="pdp-thumb"]', (_e, btn) => {
    const idx = Number(btn.getAttribute("data-index"));
    const thumbs = (product.thumbnails && product.thumbnails.length) ? product.thumbnails : [];
    const item = thumbs[idx];
    const mainImg = qs('[data-js="pdp-main-img"]', root);
    if (!item || !(mainImg instanceof HTMLImageElement)) return;
    mainImg.src = item.img || getFallbackImage(product);
    mainImg.alt = `${item.label || product.name} - ${item.caption || ""}`;
    setText(qs('[data-js="pdp-view-status"]', root), `View: ${item.label || "Angle"} - ${item.caption || product.name}`);
    for (const el of qsa('[data-js="pdp-thumb"]', root)) {
      const active = el === btn;
      el.classList.toggle("pdp-thumb--active", active);
      el.setAttribute("aria-pressed", String(active));
    }
  });

  delegate(root, "click", '[data-js="pdp-variant"]', (_e, btn) => {
    const price = Number(btn.getAttribute("data-price"));
    const sku = btn.getAttribute("data-sku") || "";
    const stock = (btn.getAttribute("data-stock") || "in_stock").replace("_", " ");
    const priceEl = qs('[data-js="pdp-live-price"]', root);
    if (priceEl && !Number.isNaN(price)) {
      priceEl.textContent = role === "employee" ? `$${price.toFixed(2)} (Tech Cost)` : `$${price.toFixed(2)}`;
    }
    setText(qs('[data-js="pdp-sku"]', root), `Selected SKU: ${sku} | Status: ${stock}`);
    for (const el of qsa('[data-js="pdp-variant"]', root)) {
      const active = el === btn;
      el.classList.toggle("pdp-capacity__pill--active", active);
      el.setAttribute("aria-pressed", String(active));
    }
  });

  delegate(root, "click", '[data-js="review-vote"]', (_e, btn) => {
    if (btn.classList.contains("review-vote-btn--voted")) return;
    btn.classList.add("review-vote-btn--voted");
    const next = (Number(btn.getAttribute("data-votes")) || 0) + 1;
    btn.setAttribute("data-votes", String(next));
    setText(qs('[data-js="vote-label"]', btn), `Helpful (${next})`);
  });

  delegate(root, "click", '[data-js="emp-modify-toggle"]', (_e, btn) => {
    const box = qs(`[data-js="emp-modify-box"][data-id="${btn.getAttribute("data-id")}"]`, root);
    if (box) box.hidden = !box.hidden;
  });

  delegate(root, "click", '[data-js="emp-price-save"]', (_e, btn) => {
    const box = qs(`[data-js="emp-modify-box"][data-id="${btn.getAttribute("data-id")}"]`, root);
    const inp = qs('[data-js="emp-price-input"]', box);
    const val = parseFloat(inp ? inp.value : "");
    if (!Number.isNaN(val) && val > 0) {
      product.price_from = val;
      showToast(`Price updated to $${val.toFixed(2)}.`, "success");
      renderPage();
    }
  });

  delegate(root, "click", '[data-js="emp-add-stock"]', () => {
    showToast(`Added "${product.name}" to Shorewood truck stock requisition.`, "success");
  });

  delegate(root, "click", '[data-js="emp-flag"]', (_e, btn) => {
    if (btn.getAttribute("data-flag") === "discontinued") product.isDiscontinued = !product.isDiscontinued;
    else product.discontinuedType = product.discontinuedType === "alternative" ? "no_longer_available" : "alternative";
    showToast("Updated equipment status flags.", "warning");
    renderPage();
  });

  renderPage();
}
