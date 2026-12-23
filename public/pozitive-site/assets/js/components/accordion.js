"use strict";

import { qsa } from "../core/dom.js?v=5.4.0";
import { delegate } from "../core/events.js?v=5.4.0";

/**
 * Initializes all accessible accordions on the page via event delegation.
 * Enforces single-open behavior per accordion list by default.
 * @returns {void}
 */
export function initAccordions() {
  const containers = qsa('[data-js="accordion-list"]');
  if (containers.length === 0) return;

  for (const container of containers) {
    const allowMultiple = container.getAttribute("data-accordion-multi") === "true";

    delegate(container, "click", '[data-js="accordion-trigger"]', (_event, trigger) => {
      const panelId = trigger.getAttribute("aria-controls");
      if (!panelId) return;
      const panel = document.getElementById(panelId);
      if (!panel) return;

      const isExpanded = trigger.getAttribute("aria-expanded") === "true";

      if (!allowMultiple && !isExpanded) {
        for (const sibling of qsa('[data-js="accordion-trigger"]', container)) {
          if (sibling === trigger) continue;
          const siblingPanelId = sibling.getAttribute("aria-controls");
          const siblingPanel = siblingPanelId ? document.getElementById(siblingPanelId) : null;
          sibling.setAttribute("aria-expanded", "false");
          if (siblingPanel) siblingPanel.hidden = true;
        }
      }

      trigger.setAttribute("aria-expanded", String(!isExpanded));
      panel.hidden = isExpanded;
    });
  }
}
