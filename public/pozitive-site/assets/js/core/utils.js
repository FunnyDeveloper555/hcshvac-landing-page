"use strict";

/**
 * Reads a query string parameter safely from window.location.search.
 * @param {string} key - Query parameter name.
 * @param {string} [fallback=""] - Default value if absent.
 * @returns {string}
 */
export function getQueryParam(key, fallback = "") {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get(key) || fallback;
  } catch {
    return fallback;
  }
}

/**
 * Reads a JSON value from localStorage safely.
 * @param {string} key - Storage key.
 * @param {*} [fallback=null] - Default fallback.
 * @returns {*}
 */
export function readStorage(key, fallback = null) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Writes a JSON value to localStorage safely.
 * @param {string} key - Storage key.
 * @param {*} value - Serializable value.
 * @returns {void}
 */
export function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* Ignore storage write restrictions */
  }
}
