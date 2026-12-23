"use strict";

import { qs } from "../core/dom.js?v=5.4.0";
import { on } from "../core/events.js?v=5.4.0";

/**
 * Updates the top scroll progress bar, back-to-top button, and floating call pill.
 * @returns {void}
 */
export function initScrollUi() {
  const progressBar = qs('[data-js="scroll-progress"]');
  const backToTopBtn = qs('[data-js="back-to-top"]');
  const floatingCall = qs('[data-js="floating-call"]');

  const syncScrollState = () => {
    const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;

    if (progressBar instanceof HTMLElement) {
      progressBar.style.width = `${pct.toFixed(1)}%`;
    }
    if (backToTopBtn instanceof HTMLElement) {
      backToTopBtn.hidden = scrollTop < 320;
    }
    if (floatingCall instanceof HTMLElement) {
      floatingCall.classList.toggle("floating-call--hidden", scrollTop < 220);
    }
  };

  syncScrollState();
  on(window, "scroll", syncScrollState);

  on(backToTopBtn, "click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}
