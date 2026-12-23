"use strict";

import { qs, qsa, setText } from "../core/dom.js?v=5.4.0";
import { on, delegate } from "../core/events.js?v=5.4.0";
import { getQueryParam } from "../core/utils.js?v=5.4.0";
import { getRoleMode, setRoleMode, loadProducts, matchesCriteria, showToast } from "../core/products-store.js?v=5.4.0";
import { renderCatalogCards, renderPagination } from "./catalog-cards.js?v=5.4.0";
import { populateBrandSelect, renderActiveChips, renderCategoryDock, renderStatusPanel, sortProducts, syncCategoryQuery, syncRoleUi } from "./catalog-helpers.js?v=5.4.0";

const ITEMS_PER_PAGE = 6;
const FACET_KEYS = ["stage", "airflow", "afue", "width", "btu", "brand"];
const CAT_MAP = {
  "gas-furnaces": "furnaces", "garage-heaters": "furnaces", "air-conditioners": "systems",
  "air-cleaners": "filters", humidifiers: "filters", dehumidifiers: "filters",
  "uv-lights": "filters", "water-heaters": "parts"
};

/**
 * Initializes Pozitive's Equipment Showroom page (pages/products.html).
 * @returns {Promise<void>}
 */
export async function initCatalogPage() {
  const root = qs('[data-js="page-catalog"]');
  if (!root) return;

  const inspectId = getQueryParam("inspect", "") || getQueryParam("id", "");
  if (inspectId) {
    window.location.href = `./product-detail.html?id=${encodeURIComponent(inspectId)}`;
    return;
  }

  const rawCat = getQueryParam("category", "all");
  const products = await loadProducts();
  const state = {
    category: CAT_MAP[rawCat] || rawCat,
    stage: "all", airflow: "all", afue: "all", width: "all", btu: "all", brand: "all",
    search: "", sort: "default", view: "cards", page: 1, role: getRoleMode()
  };

  populateBrandSelect(qs('[data-js="facet-brand"]', root), products, state.brand);
  const searchInp = qs('[data-js="catalog-search"]', root);
  const searchClear = qs('[data-js="search-clear"]', root);

  function syncSelectControls() {
    for (const key of FACET_KEYS) {
      const sel = qs(`[data-js="facet-${key}"]`, root);
      if (sel instanceof HTMLSelectElement) sel.value = state[key];
    }
    const sortSel = qs('[data-js="catalog-sort"]', root);
    if (sortSel instanceof HTMLSelectElement) sortSel.value = state.sort;
    if (searchInp instanceof HTMLInputElement) searchInp.value = state.search;
    if (searchClear instanceof HTMLElement) searchClear.hidden = state.search.length === 0;
  }

  function getFiltered() {
    const q = state.search.trim().toLowerCase();
    return products.filter((p) => {
      if (!matchesCriteria(p, state)) return false;
      if (!q) return true;
      return `${p.name} ${p.brand} ${p.category} ${p.tag || ""} ${p.spot_text || ""} ${p.efficiency || ""} ${p.series || ""}`.toLowerCase().includes(q);
    });
  }

  function renderAll() {
    syncRoleUi(root, state.role);
    syncSelectControls();
    renderCategoryDock(qs('[data-js="cat-dock"]', root), products, state.category);
    renderActiveChips(qs('[data-js="active-chips"]', root), state);

    const statusEl = qs('[data-js="catalog-status"]', root);
    const gridEl = qs('[data-js="catalog-grid"]', root);
    const pagEl = qs('[data-js="catalog-pagination"]', root);
    if (products.length === 0) {
      setText(qs('[data-js="catalog-count"]', root), "Catalog temporarily unavailable");
      if (gridEl) gridEl.textContent = "";
      if (pagEl) pagEl.textContent = "";
      renderStatusPanel(statusEl, "error");
      return;
    }

    const sorted = sortProducts(getFiltered(), state.sort);
    const total = sorted.length;
    const totalPages = Math.max(1, Math.ceil(total / ITEMS_PER_PAGE));
    if (state.page > totalPages) state.page = 1;
    const start = (state.page - 1) * ITEMS_PER_PAGE;
    const slice = sorted.slice(start, start + ITEMS_PER_PAGE);

    setText(
      qs('[data-js="catalog-count"]', root),
      total === 0 ? "0 systems matched" : `Showing ${start + 1}-${Math.min(start + ITEMS_PER_PAGE, total)} of ${total} systems`
    );
    renderStatusPanel(statusEl, total === 0 ? "empty" : "");
    renderCatalogCards(gridEl, slice, state.role, state.view);
    renderPagination(pagEl, state.page, totalPages);

    const activeFacets = FACET_KEYS.filter((k) => state[k] !== "all").length;
    const badge = qs('[data-js="refine-badge"]', root);
    if (badge) {
      badge.hidden = activeFacets === 0;
      badge.textContent = String(activeFacets);
    }
  }

  function resetAll() {
    Object.assign(state, { category: "all", stage: "all", airflow: "all", afue: "all", width: "all", btu: "all", brand: "all", search: "", sort: "default", page: 1 });
    syncCategoryQuery("all");
    renderAll();
  }

  const sheet = qs('[data-js="filter-deck"]', root);
  const backdrop = qs('[data-js="sheet-backdrop"]', root);
  const setSheet = (open) => {
    if (sheet) sheet.classList.toggle("catalog-sidebar--open", open);
    if (backdrop) backdrop.hidden = !open;
  };

  on(qs('[data-js="open-sheet"]', root), "click", () => setSheet(true));
  on(qs('[data-js="close-sheet"]', root), "click", () => setSheet(false));
  on(qs('[data-js="apply-sheet"]', root), "click", () => setSheet(false));
  on(backdrop, "click", () => setSheet(false));

  delegate(root, "click", '[data-js="role-btn"]', (_e, btn) => {
    state.role = btn.getAttribute("data-role") || "consumer";
    setRoleMode(state.role);
    renderAll();
    showToast(state.role === "employee" ? "Field Tech mode unlocked: Shorewood depot trade pricing active." : "Public Homeowner Showroom active.", state.role === "employee" ? "success" : "info");
  });

  delegate(root, "click", '[data-js="dock-cat"]', (_e, btn) => {
    state.category = btn.getAttribute("data-cat") || "all";
    state.page = 1;
    syncCategoryQuery(state.category);
    renderAll();
  });

  for (const key of FACET_KEYS) {
    on(qs(`[data-js="facet-${key}"]`, root), "change", (e) => { state[key] = e.target.value; state.page = 1; renderAll(); });
  }

  on(searchInp, "input", (e) => { state.search = e.target.value; state.page = 1; renderAll(); });
  on(searchClear, "click", () => { state.search = ""; state.page = 1; renderAll(); if (searchInp instanceof HTMLElement) searchInp.focus(); });
  on(qs('[data-js="catalog-sort"]', root), "change", (e) => { state.sort = e.target.value; state.page = 1; renderAll(); });

  delegate(root, "click", '[data-js="view-btn"]', (_e, btn) => {
    state.view = btn.getAttribute("data-view") || "rows";
    for (const b of qsa('[data-js="view-btn"]', root)) b.classList.toggle("view-toggle__btn--active", b === btn);
    renderAll();
  });

  delegate(root, "click", '[data-js="chip-clear"]', (_e, btn) => {
    const key = btn.getAttribute("data-key");
    if (key === "search") state.search = "";
    else if (key === "category") { state.category = "all"; syncCategoryQuery("all"); }
    else if (key) state[key] = "all";
    state.page = 1;
    renderAll();
  });

  delegate(root, "click", '[data-js="filters-reset"]', resetAll);
  delegate(root, "click", '[data-js="page-btn"]', (_e, btn) => {
    state.page = Number(btn.getAttribute("data-page")) || 1;
    renderAll();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  delegate(root, "click", '[data-js="emp-modify-toggle"]', (_e, btn) => {
    const box = qs(`[data-js="emp-modify-box"][data-id="${btn.getAttribute("data-id")}"]`, root);
    if (box) box.hidden = !box.hidden;
  });

  delegate(root, "click", '[data-js="emp-price-save"]', (_e, btn) => {
    const id = btn.getAttribute("data-id");
    const box = qs(`[data-js="emp-modify-box"][data-id="${id}"]`, root);
    const inp = qs('[data-js="emp-price-input"]', box);
    const val = parseFloat(inp ? inp.value : "");
    const item = products.find((p) => p.id === id);
    if (item && !Number.isNaN(val) && val > 0) {
      item.price_from = val;
      showToast(`Updated ${item.name} to $${val.toFixed(2)}.`, "success");
      renderAll();
    }
  });

  delegate(root, "click", '[data-js="emp-add-stock"]', (_e, btn) => {
    showToast(`Added "${btn.getAttribute("data-name")}" to Shorewood truck stock requisition.`, "success");
  });

  delegate(root, "click", '[data-js="emp-flag"]', (_e, btn) => {
    const item = products.find((p) => p.id === btn.getAttribute("data-id"));
    if (!item) return;
    if (btn.getAttribute("data-flag") === "discontinued") item.isDiscontinued = !item.isDiscontinued;
    else item.discontinuedType = item.discontinuedType === "alternative" ? "no_longer_available" : "alternative";
    showToast(`Updated flags for ${item.name}.`, "warning");
    renderAll();
  });

  renderAll();
}
