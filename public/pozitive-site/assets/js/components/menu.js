"use strict";

import { qs, qsa } from "../core/dom.js?v=5.4.0";
import { on, delegate } from "../core/events.js?v=5.4.0";

const DESKTOP_MEDIA_QUERY = "(min-width: 64rem)";
const HOVER_CLOSE_DELAY_MS = 130;

/**
 * Sets a single nav item's submenu open or closed state.
 * @param {Element} item - Navigation list item element.
 * @param {boolean} isOpen - Whether the submenu should be open.
 * @returns {void}
 */
function setSubmenuState(item, isOpen) {
  const btn = qs('[data-js="submenu-toggle"]', item);
  const submenu = qs('[data-js="submenu"]', item);
  if (btn) btn.setAttribute("aria-expanded", String(isOpen));
  if (submenu) submenu.hidden = !isOpen;
}

/**
 * Closes all open navigation dropdown submenus except an optional excluded item.
 * @param {Element} navPanel - Navigation container element.
 * @param {Element|null} [exceptItem=null] - Menu item to keep open.
 * @returns {void}
 */
function closeAllSubmenus(navPanel, exceptItem = null) {
  const items = qsa('[data-js="nav-item"]', navPanel);
  for (const item of items) {
    if (item === exceptItem) continue;
    setSubmenuState(item, false);
  }
}

/**
 * Initializes the responsive header navigation and accessible dropdowns.
 * @returns {void}
 */
export function initMobileMenu() {
  const header = qs('[data-js="site-header"]');
  if (!header) return;

  const toggleBtn = qs('[data-js="menu-toggle"]', header);
  const navPanel = qs('[data-js="menu-panel"]', header);
  if (!toggleBtn || !navPanel) return;

  const mediaQuery = window.matchMedia(DESKTOP_MEDIA_QUERY);
  const closeTimers = new WeakMap();

  const cancelCloseTimer = (item) => {
    const timerId = closeTimers.get(item);
    if (timerId) {
      window.clearTimeout(timerId);
      closeTimers.delete(item);
    }
  };

  const syncMenuVisibility = () => {
    if (mediaQuery.matches) {
      navPanel.hidden = false;
      toggleBtn.setAttribute("aria-expanded", "false");
    } else {
      const expanded = toggleBtn.getAttribute("aria-expanded") === "true";
      navPanel.hidden = !expanded;
    }
    closeAllSubmenus(navPanel);
  };

  syncMenuVisibility();
  on(mediaQuery, "change", syncMenuVisibility);

  on(toggleBtn, "click", () => {
    const isExpanded = toggleBtn.getAttribute("aria-expanded") === "true";
    toggleBtn.setAttribute("aria-expanded", String(!isExpanded));
    navPanel.hidden = isExpanded;
  });

  for (const item of qsa('[data-js="nav-item"]', navPanel)) {
    const submenu = qs('[data-js="submenu"]', item);
    if (!submenu) continue;

    on(item, "mouseenter", () => {
      if (!mediaQuery.matches) return;
      cancelCloseTimer(item);
      closeAllSubmenus(navPanel, item);
      setSubmenuState(item, true);
    });

    on(item, "mouseleave", () => {
      if (!mediaQuery.matches) return;
      cancelCloseTimer(item);
      const timerId = window.setTimeout(() => {
        setSubmenuState(item, false);
        closeTimers.delete(item);
      }, HOVER_CLOSE_DELAY_MS);
      closeTimers.set(item, timerId);
    });
  }

  delegate(navPanel, "click", '[data-js="submenu-toggle"]', (_event, btn) => {
    const item = btn.closest('[data-js="nav-item"]');
    if (!item) return;
    const submenu = qs('[data-js="submenu"]', item);
    if (!submenu) return;
    cancelCloseTimer(item);
    const isExpanded = btn.getAttribute("aria-expanded") === "true";
    closeAllSubmenus(navPanel, item);
    setSubmenuState(item, !isExpanded);
  });

  delegate(navPanel, "click", '[data-js="nav-link"], [data-js="sub-link"]', () => {
    closeAllSubmenus(navPanel);
    if (!mediaQuery.matches) {
      toggleBtn.setAttribute("aria-expanded", "false");
      navPanel.hidden = true;
    }
  });

  on(document, "click", (event) => {
    if (event.target instanceof Node && !header.contains(event.target)) {
      closeAllSubmenus(navPanel);
      if (!mediaQuery.matches && toggleBtn.getAttribute("aria-expanded") === "true") {
        toggleBtn.setAttribute("aria-expanded", "false");
        navPanel.hidden = true;
      }
    }
  });

  on(document, "keydown", (event) => {
    if (event.key !== "Escape") return;
    closeAllSubmenus(navPanel);
    if (!mediaQuery.matches && toggleBtn.getAttribute("aria-expanded") === "true") {
      toggleBtn.setAttribute("aria-expanded", "false");
      navPanel.hidden = true;
      toggleBtn.focus();
    }
  });
}
