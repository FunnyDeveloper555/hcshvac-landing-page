"use strict";

import { qs, setText } from "../core/dom.js?v=5.4.0";
import { on, delegate } from "../core/events.js?v=5.4.0";

/**
 * Initializes the accessible photo gallery lightbox modal on the About page.
 * @returns {void}
 */
export function initLightbox() {
  const grid = qs('[data-js="gallery-grid"]');
  const modal = qs('[data-js="lightbox-modal"]');
  if (!grid || !modal) return;

  const modalImg = qs('[data-js="lightbox-img"]', modal);
  const modalCaption = qs('[data-js="lightbox-caption"]', modal);
  const closeBtn = qs('[data-js="lightbox-close"]', modal);
  let lastTrigger = null;

  const closeModal = () => {
    modal.hidden = true;
    if (lastTrigger instanceof HTMLElement) {
      lastTrigger.focus();
      lastTrigger = null;
    }
  };

  delegate(grid, "click", '[data-js="gallery-trigger"]', (_event, trigger) => {
    const img = qs("img", trigger);
    const caption = trigger.getAttribute("data-caption") || (img ? img.alt : "");
    if (modalImg instanceof HTMLImageElement && img instanceof HTMLImageElement) {
      modalImg.src = img.src;
      modalImg.alt = img.alt;
    }
    setText(modalCaption, caption);
    lastTrigger = trigger;
    modal.hidden = false;
    if (closeBtn instanceof HTMLElement) {
      closeBtn.focus();
    }
  });

  on(closeBtn, "click", closeModal);
  on(modal, "click", (event) => {
    if (event.target === modal) closeModal();
  });
  on(document, "keydown", (event) => {
    if (event.key === "Escape" && !modal.hidden) closeModal();
  });
}
