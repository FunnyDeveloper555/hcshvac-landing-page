"use strict";

import { qs, qsa, setText } from "../core/dom.js?v=5.4.0";
import { on, delegate } from "../core/events.js?v=5.4.0";

/**
 * Initializes live keyword and category filtering on the HVAC Glossary page.
 * @returns {void}
 */
export function initGlossaryPage() {
  const root = qs('[data-js="page-glossary"]');
  if (!root) return;

  const searchInput = qs('[data-js="glossary-filter"]', root);
  const items = qsa('[data-js="glossary-item"]', root);
  const countEl = qs('[data-js="glossary-count"]', root);
  const emptyEl = qs('[data-js="glossary-empty"]', root);
  if (!(searchInput instanceof HTMLInputElement)) return;

  let activeCategory = "all";

  const applyFilters = () => {
    const query = searchInput.value.trim().toLowerCase();
    let visibleCount = 0;

    for (const item of items) {
      if (!(item instanceof HTMLElement)) continue;
      const itemCat = item.getAttribute("data-category") || "";
      const catMatch = activeCategory === "all" || itemCat === activeCategory;
      const textMatch = !query || item.textContent.toLowerCase().includes(query);
      const show = catMatch && textMatch;
      item.hidden = !show;
      if (show) visibleCount += 1;
    }

    setText(countEl, `Showing ${visibleCount} of ${items.length} HVAC terms.`);
    if (emptyEl instanceof HTMLElement) emptyEl.hidden = visibleCount > 0;
  };

  on(searchInput, "input", applyFilters);

  delegate(root, "click", '[data-js="glossary-cat"]', (_event, btn) => {
    activeCategory = btn.getAttribute("data-category") || "all";
    for (const pill of qsa('[data-js="glossary-cat"]', root)) {
      const isSelected = pill === btn;
      pill.classList.toggle("glossary-cat-btn--active", isSelected);
      pill.setAttribute("aria-pressed", String(isSelected));
    }
    applyFilters();
  });
}
