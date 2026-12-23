"use strict";

/**
 * Attaches an event listener to a target node.
 * @param {EventTarget|null} target - DOM element or window/document.
 * @param {string} eventName - Event type (e.g., "click", "input").
 * @param {EventListenerOrEventListenerObject} handler - Event callback.
 * @returns {void}
 */
export function on(target, eventName, handler) {
  if (!target) return;
  target.addEventListener(eventName, handler);
}

/**
 * Registers a delegated event listener on a stable container element.
 * @param {Element|null} container - Ancestor container node.
 * @param {string} eventName - Event type to listen for.
 * @param {string} selector - Descendant selector matched via closest().
 * @param {(event: Event, matchedTarget: Element) => void} handler - Callback.
 * @returns {void}
 */
export function delegate(container, eventName, selector, handler) {
  if (!container) return;
  container.addEventListener(eventName, (event) => {
    const matched = event.target instanceof Element ? event.target.closest(selector) : null;
    if (matched && container.contains(matched)) {
      handler(event, matched);
    }
  });
}
