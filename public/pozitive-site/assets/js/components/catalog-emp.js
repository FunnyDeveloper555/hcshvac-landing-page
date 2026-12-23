"use strict";

import { createEl } from "../core/dom.js?v=5.4.0";
import { createIcon } from "../core/products-store.js?v=5.4.0";

/**
 * Builds the Discontinued / Alternative overlay stamp element.
 * @param {Object} p - Product record.
 * @returns {HTMLDivElement|null}
 */
export function buildDiscontinuedStamp(p) {
  if (!p.isDiscontinued) return null;
  const wrap = createEl("div", {
    className: "stamp-wrap",
    attrs: { "data-js": "discontinued-stamp" }
  });
  wrap.append(createEl("span", { className: "stamp-red", text: "Discontinued" }));
  if (p.discontinuedType === "alternative") {
    wrap.append(createEl("span", { className: "stamp-alt", text: "See Alternative Replacement" }));
  }
  return wrap;
}

/**
 * Builds the clickable Alternative Item Number banner when present.
 * @param {Object} p - Product record.
 * @returns {HTMLAnchorElement|null}
 */
export function buildAltBanner(p) {
  if (!p.isDiscontinued || !p.alternativeItemNumber) return null;
  const target = p.alternativeProductId
    ? `./product-detail.html?id=${encodeURIComponent(p.alternativeProductId)}`
    : "./products.html";
  const link = createEl("a", { className: "alt-banner", attrs: { href: target } });
  link.append(
    createIcon("icon-chevron-right", 14),
    createEl("span", { text: `Alternative Item #: ${p.alternativeItemNumber} (View Replacement)` })
  );
  return link;
}

/**
 * Builds the Field Technician Work Order control panel for Employee View.
 * @param {Object} p - Product record.
 * @returns {HTMLDivElement}
 */
export function buildEmployeePanel(p) {
  const panel = createEl("div", { className: "emp-panel" });
  const head = createEl("div", { className: "emp-panel__head" });
  head.append(
    createEl("span", { text: "Field Tech Work Order Control" }),
    createEl("span", { text: "Shorewood Depot" })
  );

  const rowInstall = createEl("div", { className: "emp-panel__row" });
  rowInstall.append(
    createEl("span", { text: "Part Only Installed:" }),
    createEl("strong", { text: `$${Number(p.installedPrice || 505).toFixed(2)}` })
  );

  const rowOrder = createEl("div", { className: "emp-panel__row" });
  rowOrder.append(
    createEl("span", { text: "Special Order:" }),
    createEl("strong", { text: p.specialOrder ? "Yes (1-2 Days)" : "No (Truck Stock)" })
  );

  const vendors = createEl("div", { className: "emp-panel__vendors" });
  const list = (p.vendors && p.vendors.length) ? p.vendors : [
    { name: "Ferguson", location: "Naperville", url: "https://www.ferguson.com", hasLink: true },
    { name: "Johnstone Supply", location: "Joliet", hasLink: false }
  ];
  for (const v of list) {
    const vRow = createEl("div", { className: "emp-panel__row" });
    if (v.hasLink && v.url) {
      vRow.append(createEl("a", {
        text: `${v.name} (${v.location || "IL"})`,
        attrs: { href: v.url, target: "_blank", rel: "noopener noreferrer" }
      }));
    } else {
      vRow.append(createEl("span", { text: `${v.name}${v.location ? ` (${v.location})` : ""}` }));
    }
    vRow.append(createEl("span", { text: "Local Supply" }));
    vendors.append(vRow);
  }

  const btns = createEl("div", { className: "emp-panel__btns" });
  btns.append(
    createEl("button", { className: "emp-btn", text: "Modify Price", attrs: { type: "button", "data-js": "emp-modify-toggle", "data-id": p.id } }),
    createEl("a", { className: "emp-btn", text: "Call Client", attrs: { href: "tel:+18159095272" } }),
    createEl("button", { className: "emp-btn", text: "Truck Stock", attrs: { type: "button", "data-js": "emp-add-stock", "data-name": p.name } })
  );

  const modifyBox = createEl("div", { className: "emp-modify", attrs: { "data-js": "emp-modify-box", "data-id": p.id, hidden: "" } });
  modifyBox.append(
    createEl("input", {
      className: "emp-modify__input",
      attrs: { type: "number", step: "0.01", value: Number(p.price_from || 149.99).toFixed(2), "aria-label": "Modify unit price", "data-js": "emp-price-input" }
    }),
    createEl("button", { className: "emp-btn", text: "Save", attrs: { type: "button", "data-js": "emp-price-save", "data-id": p.id } })
  );

  const flags = createEl("div", { className: "emp-flags" });
  flags.append(createEl("button", {
    className: "emp-flag",
    text: `Discontinued: ${p.isDiscontinued ? "ON" : "OFF"}`,
    attrs: { type: "button", "data-js": "emp-flag", "data-flag": "discontinued", "data-id": p.id }
  }));
  if (p.alternativeItemNumber || p.discontinuedType === "alternative") {
    flags.append(createEl("button", {
      className: "emp-flag emp-flag--alt",
      text: `ALT #${p.alternativeItemNumber || "123ABC456"}`,
      attrs: { type: "button", "data-js": "emp-flag", "data-flag": "alt", "data-id": p.id }
    }));
  }

  panel.append(head, rowInstall, rowOrder, vendors, btns, modifyBox, flags);
  return panel;
}
