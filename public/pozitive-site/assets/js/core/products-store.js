"use strict";

import { API_ENDPOINTS } from "./config.js?v=5.4.0";
import { createEl } from "./dom.js?v=5.4.0";
import { readStorage, writeStorage } from "./utils.js?v=5.4.0";

const SVG_NS = "http://www.w3.org/2000/svg";
const ROLE_KEY = "hvac_user_role";
let cachedProducts = null;

/**
 * Loads the shared BE HVAC_PRODUCTS array via fetch with caching and route-safe fallback.
 * @returns {Promise<Array<Object>>}
 */
export async function loadProducts() {
  return Array.isArray(window.POZITIVE_PRODUCTS) ? window.POZITIVE_PRODUCTS : [];
}

/**
 * Returns the active portal role mode ("consumer" or "employee").
 * @returns {string}
 */
export function getRoleMode() {
  return "consumer";
}

/**
 * Persists the active portal role mode cleanly.
 * @param {string} role - "consumer" or "employee".
 * @returns {void}
 */
export function setRoleMode(role) {
  // Public website has no staff mode; staff use the authenticated CRM.
}

/**
 * Returns a local .webp fallback image path matched to a product category.
 * @param {Object} p - Product record.
 * @returns {string}
 */
export function getFallbackImage(p) {
  const cat = (p && p.category) || "";
  if (cat === "furnaces") return "/__l5e/assets-v1/614aecd4-6736-4933-86c4-02ebe6271cba/pozitive-product-furnace.webp";
  if (cat === "thermostats") return "/__l5e/assets-v1/7da4b47d-7e4c-49a7-a48a-7e8e185f3790/pozitive-product-thermostat.webp";
  if (cat === "filters") return "/__l5e/assets-v1/31501368-a549-4302-8c85-27667aec5a00/pozitive-product-uv-light.webp";
  if (cat === "parts") return "/__l5e/assets-v1/18508362-5592-4c5b-835f-b0b8ff17dc43/pozitive-product-air-handler.webp";
  return "/__l5e/assets-v1/9f56641c-9086-4884-914e-2a1470edb7e8/pozitive-product-ac.webp";
}

/**
 * Creates a sprite-backed SVG icon node via DOM APIs.
 * @param {string} iconId - Symbol id in sprite.svg.
 * @param {number} size - Width and height in pixels.
 * @param {string} [className=""] - Optional extra class name.
 * @returns {SVGSVGElement}
 */
export function createIcon(iconId, size, className = "") {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", className ? `icon ${className}` : "icon");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const use = document.createElementNS(SVG_NS, "use");
  use.setAttribute("href", `#${iconId}`);
  svg.append(use);
  return svg;
}

/**
 * Renders 5 star SVG icons reflecting a numeric rating.
 * @param {number} rating - Average or item rating (0-5).
 * @returns {HTMLSpanElement}
 */
export function createStarRow(rating) {
  const wrap = createEl("span", {
    className: "star-row",
    attrs: { "aria-label": `${Number(rating || 5).toFixed(1)} out of 5 stars` }
  });
  const filled = Math.round(Number(rating) || 5);
  for (let i = 1; i <= 5; i += 1) {
    wrap.append(createIcon("icon-star", 14, i <= filled ? "star-row__on" : "star-row__off"));
  }
  return wrap;
}

/**
 * Displays a brief accessible status toast without inline styles.
 * @param {string} message - Toast text.
 * @param {string} [tone="info"] - "info" | "success" | "warning".
 * @returns {void}
 */
export function showToast(message, tone = "info") {
  let host = document.querySelector('[data-js="toast-host"]');
  if (!host) {
    host = createEl("div", {
      className: "toast-host",
      attrs: { "data-js": "toast-host", "aria-live": "polite" }
    });
    document.body.append(host);
  }
  const item = createEl("div", { className: `toast-item toast-item--${tone}`, text: message });
  host.append(item);
  window.setTimeout(() => item.remove(), 3500);
}

/** @param {Object} p @returns {string} */
export function getProductSector(p) {
  return ((p.originalCategory || "").toLowerCase().includes("commercial")) ? "commercial" : "residential";
}

/** @param {Object} p @returns {string} */
export function getProductStage(p) {
  const s = ((p.specs && p.specs.stages) || "").toLowerCase();
  return s.includes("variable") ? "variable" : s.includes("two") ? "two" : "single";
}

/** @param {Object} p @returns {string} */
export function getProductAirflow(p) {
  const a = ((p.specs && p.specs.airflow) || "").toLowerCase();
  return /multi|convertible|universal/.test(a) ? "multipoise" : a.includes("downflow") ? "downflow" : "upflow";
}

/** @param {Object} p @returns {string} */
export function getProductWidth(p) {
  const m = ((p.specs && p.specs.dimensions) || "").match(/\d+\.?\d*"/);
  return m ? m[0] : '17.5"';
}

/** @param {string} w @returns {string} */
export function normalizeWidth(w) {
  return !w || w === "all" ? "" : String(w).replace(/[^0-9.]/g, "");
}

/** @param {Object} p @returns {number} */
export function getProductBtu(p) {
  const n = p.btu ? parseInt(String(p.btu).replace(/[^0-9]/g, ""), 10) : NaN;
  return !Number.isNaN(n) && n > 0 ? n : 40000;
}

/**
 * Checks if a product matches active catalog criteria.
 * @param {Object} p - Product record.
 * @param {Object} crit - Filter criteria.
 * @returns {boolean}
 */
export function matchesCriteria(p, crit) {
  if (crit.brand && crit.brand !== "all" && (p.brand || "").toLowerCase() !== crit.brand.toLowerCase()) return false;
  if (crit.sector && crit.sector !== "all" && getProductSector(p) !== crit.sector) return false;
  if (crit.category && crit.category !== "all") {
    if (crit.category === "furnaces") {
      const ok = p.category === "furnaces"
        || (p.category === "systems" && /furnace|boiler/i.test(p.name || ""))
        || /furnace/i.test(p.originalCategory || "");
      if (!ok) return false;
    } else if (crit.category === "commercial") {
      if (getProductSector(p) !== "commercial") return false;
    } else if (p.category !== crit.category) {
      return false;
    }
  }
  if (crit.stage && crit.stage !== "all" && getProductStage(p) !== crit.stage) return false;
  if (crit.airflow && crit.airflow !== "all") {
    const af = getProductAirflow(p);
    if (af !== "multipoise" && af !== crit.airflow) return false;
  }
  if (crit.afue && crit.afue !== "all") {
    const eff = (p.efficiency || "").toLowerCase();
    if (crit.afue === "80%" && !eff.includes("80%")) return false;
    if (crit.afue === "high" && (eff.includes("80%") || eff.includes("standard"))) return false;
  }
  if (crit.width && crit.width !== "all" && normalizeWidth(getProductWidth(p)) !== normalizeWidth(crit.width)) return false;
  if (crit.btu && crit.btu !== "all" && Math.abs(getProductBtu(p) - parseInt(crit.btu, 10)) > 5000) return false;
  return true;
}
