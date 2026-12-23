"use strict";

import { initMobileMenu } from "./components/menu.js?v=5.4.0";
import { initScrollUi } from "./components/scroll-ui.js?v=5.4.0";
import { initAccordions } from "./components/accordion.js?v=5.4.0";
import { initTabs } from "./components/tabs.js?v=5.4.0";
import { initCouponPrint, initPromoCopy } from "./components/coupon-print.js?v=5.4.0";
import { initLightbox } from "./components/lightbox.js?v=5.4.0";
import { initCatalogPage } from "./pages/catalog-page.js?v=5.4.0";
import { initProductDetailPage } from "./pages/product-detail.js?v=5.4.0";
import { initGlossaryPage } from "./pages/glossary.js?v=5.4.0";
import { initScrollReveal } from "./components/reveal.js?v=5.4.0";

/**
 * Application entry point executed once the DOM is ready.
 * @returns {void}
 */
function initApp() {
  initMobileMenu();
  initScrollUi();
  initAccordions();
  initTabs();
  initCouponPrint();
  initPromoCopy();
  initLightbox();
  initCatalogPage();
  initProductDetailPage();
  initGlossaryPage();
  initScrollReveal();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initApp);
} else {
  initApp();
}
