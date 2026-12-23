"use strict";

/**
 * Queries a single DOM element matching the selector.
 * @param {string} selector - Attribute or element selector.
 * @param {ParentNode} [scope=document] - Optional parent scope.
 * @returns {Element|null}
 */
export function qs(selector, scope = document) {
  return scope.querySelector(selector);
}

/**
 * Queries all DOM elements matching the selector.
 * @param {string} selector - Attribute or element selector.
 * @param {ParentNode} [scope=document] - Optional parent scope.
 * @returns {Element[]}
 */
export function qsa(selector, scope = document) {
  return Array.from(scope.querySelectorAll(selector));
}

/**
 * Safely sets plain text content on an element.
 * @param {Element|null} element - Target DOM node.
 * @param {string} text - Plain text string.
 * @returns {void}
 */
export function setText(element, text) {
  if (!element) return;
  element.textContent = text;
}

/**
 * Creates a DOM element with optional class name, plain text, and attributes.
 * @param {string} tag - HTML tag name.
 * @param {Object} [options] - Optional configuration.
 * @param {string} [options.className] - Space-separated CSS classes.
 * @param {string} [options.text] - Plain text content.
 * @param {Record<string, string>} [options.attrs] - Attribute map.
 * @returns {HTMLElement}
 */
export function createEl(tag, options = {}) {
  const el = document.createElement(tag);
  if (options.className) {
    el.className = options.className;
  }
  if (typeof options.text === "string") {
    el.textContent = options.text;
  }
  if (options.attrs) {
    for (const [key, val] of Object.entries(options.attrs)) {
      el.setAttribute(key, val);
    }
  }
  return el;
}
