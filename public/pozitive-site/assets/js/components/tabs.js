"use strict";

import { qs, qsa } from "../core/dom.js?v=5.4.0";
import { delegate } from "../core/events.js?v=5.4.0";

/**
 * Activates a tab button, displays its controlled panel, and syncs any optional Comfort Dial graphic.
 * @param {Element} root - Tab container element.
 * @param {Element} btn - Selected tab button.
 * @returns {void}
 */
function activateTab(root, btn) {
  const targetId = btn.getAttribute("aria-controls");
  if (!targetId) return;

  for (const tab of qsa('[data-js="tab-btn"]', root)) {
    const isActive = tab === btn;
    tab.setAttribute("aria-selected", String(isActive));
    tab.classList.toggle("tabs-bar__btn--active", isActive);
  }

  for (const panel of qsa('[data-js="tab-panel"]', root)) {
    panel.hidden = panel.id !== targetId;
  }

  const dialState = btn.getAttribute("data-dial-state");
  const dialEl = qs('[data-js="comfort-dial"]', root);
  if (dialEl && dialState) {
    dialEl.setAttribute("data-dial-state", dialState);
  }
}

/**
 * Initializes accessible horizontal tablists with click and arrow-key support.
 * @returns {void}
 */
export function initTabs() {
  const roots = qsa('[data-js="tabs"]');
  if (roots.length === 0) return;

  for (const root of roots) {
    delegate(root, "click", '[data-js="tab-btn"]', (_event, btn) => {
      activateTab(root, btn);
    });

    delegate(root, "keydown", '[data-js="tab-btn"]', (event, btn) => {
      const tabs = qsa('[data-js="tab-btn"]', root);
      const index = tabs.indexOf(btn);
      if (index === -1) return;

      let nextIndex = -1;
      if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
      else if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === "Home") nextIndex = 0;
      else if (event.key === "End") nextIndex = tabs.length - 1;

      if (nextIndex !== -1) {
        event.preventDefault();
        const nextTab = tabs[nextIndex];
        activateTab(root, nextTab);
        if (nextTab instanceof HTMLElement) nextTab.focus();
      }
    });
  }
}
