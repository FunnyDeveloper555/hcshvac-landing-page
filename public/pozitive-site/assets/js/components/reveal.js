"use strict";

/**
 * Progressive scroll-reveal observer for marketing cards and sections.
 * Immediately shows all elements when prefers-reduced-motion is enabled.
 * @returns {void}
 */
export function initScrollReveal() {
  const nodes = document.querySelectorAll("[data-reveal]");
  if (!nodes.length) {
    return;
  }

  const prefersReduced =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (prefersReduced || !("IntersectionObserver" in window)) {
    nodes.forEach((el) => el.classList.add("reveal-up--visible"));
    return;
  }

  nodes.forEach((el) => el.classList.add("reveal-up"));

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("reveal-up--visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08, rootMargin: "0px 0px -30px 0px" }
  );

  nodes.forEach((el) => observer.observe(el));
}
