"use strict";

import { qs, setText, createEl } from "../core/dom.js?v=5.4.0";
import { getFallbackImage } from "../core/products-store.js?v=5.4.0";
import { buildAltBanner, buildDiscontinuedStamp, buildEmployeePanel } from "../components/catalog-emp.js?v=5.4.0";
import { renderCatalogCards } from "./catalog-cards.js?v=5.4.0";
import { getProductEditorial } from "./pdp-editorial.js?v=5.4.0";
import { renderReviews } from "./pdp-reviews.js?v=5.4.0";

/**
 * Renders gallery thumbnails, stamps, and optional alternative item banner.
 * @param {Element} root - Page root.
 * @param {Object} p - Product record.
 * @returns {void}
 */
export function renderPdpMedia(root, p) {
  const thumbs = (p.thumbnails && p.thumbnails.length) ? p.thumbnails : [
    { img: p.primaryImage || getFallbackImage(p), label: "Primary", caption: p.primaryCaption || p.name }
  ];
  const mainImg = qs('[data-js="pdp-main-img"]', root);
  if (mainImg instanceof HTMLImageElement) {
    mainImg.src = thumbs[0].img || getFallbackImage(p);
    mainImg.alt = p.name;
    mainImg.addEventListener("error", () => { mainImg.src = getFallbackImage(p); }, { once: true });
  }
  setText(qs('[data-js="pdp-view-status"]', root), `View: ${thumbs[0].label} - ${thumbs[0].caption || p.name}`);

  const stage = qs('[data-js="pdp-stage"]', root);
  if (stage) {
    const oldStamp = qs('[data-js="discontinued-stamp"]', stage);
    if (oldStamp) oldStamp.remove();
    const stamp = buildDiscontinuedStamp(p);
    if (stamp) stage.append(stamp);
  }

  const thumbsHost = qs('[data-js="pdp-thumbs"]', root);
  if (thumbsHost) {
    thumbsHost.textContent = "";
    thumbs.forEach((t, idx) => {
      const btn = createEl("button", {
        className: idx === 0 ? "pdp-thumb pdp-thumb--active" : "pdp-thumb",
        attrs: { type: "button", "data-js": "pdp-thumb", "data-index": String(idx), "aria-pressed": String(idx === 0) }
      });
      const img = createEl("img", {
        className: "pdp-thumb__img",
        attrs: { src: t.img || getFallbackImage(p), alt: t.label || p.name, width: "120", height: "80", loading: "lazy" }
      });
      img.addEventListener("error", () => { img.src = getFallbackImage(p); }, { once: true });
      btn.append(img, createEl("span", { className: "pdp-thumb__label", text: t.label || `View ${idx + 1}` }));
      thumbsHost.append(btn);
    });
  }

  const altSlot = qs('[data-js="pdp-alt-slot"]', root);
  if (altSlot) {
    altSlot.textContent = "";
    const banner = buildAltBanner(p);
    if (banner) altSlot.append(banner);
  }
}

/**
 * Renders the variants/pricing box, promo banner, summary, and employee panel.
 * @param {Element} root - Page root.
 * @param {Object} p - Product record.
 * @param {string} role - "consumer" or "employee".
 * @returns {void}
 */
export function renderPdpBuyBox(root, p, role) {
  const variantsHost = qs('[data-js="pdp-variants"]', root);
  if (variantsHost) {
    variantsHost.textContent = "";
    const head = createEl("div", { className: "pdp-variants__head" });
    const hasVars = p.variants && p.variants.length > 0;
    const basePrice = hasVars ? p.variants[0].price : p.price_from;
    const priceLabel = basePrice ? `$${Number(basePrice).toFixed(2)}` : "Call for Custom Quote";
    const priceCls = role === "employee"
      ? "pdp-price pdp-price--tech"
      : p.isDiscontinued ? "pdp-price pdp-price--strike" : "pdp-price";

    head.append(
      createEl("span", { className: "pdp-variants__label", text: hasVars ? "Select Model / Size Variant" : (role === "employee" ? "Technician Trade Cost" : "Reference Unit Price") }),
      createEl("span", { className: priceCls, text: role === "employee" && basePrice ? `${priceLabel} (Tech Cost)` : priceLabel, attrs: { "data-js": "pdp-live-price" } })
    );
    variantsHost.append(head);

    if (hasVars) {
      const pills = createEl("div", { className: "pdp-capacity__pills" });
      p.variants.forEach((v, idx) => {
        pills.append(createEl("button", {
          className: idx === 0 ? "pdp-capacity__pill pdp-capacity__pill--active" : "pdp-capacity__pill",
          text: `${v.name} - $${Number(v.price).toFixed(2)}`,
          attrs: { type: "button", "data-js": "pdp-variant", "data-sku": v.sku, "data-price": String(v.price), "data-stock": v.stock_status || "in_stock", "aria-pressed": String(idx === 0) }
        }));
      });
      const skuLine = createEl("p", {
        className: "pdp-variants__sku",
        text: `Selected SKU: ${p.variants[0].sku} | Status: ${(p.variants[0].stock_status || "in_stock").replace("_", " ")}`,
        attrs: { "data-js": "pdp-sku" }
      });
      variantsHost.append(pills, skuLine);
    }
  }

  const promo = qs('[data-js="pdp-promo"]', root);
  if (promo) {
    promo.textContent = "";
    promo.hidden = !p.promo_title;
    if (p.promo_title) {
      promo.append(createEl("strong", { text: p.promo_title }), createEl("span", { text: p.promo_description || "" }));
    }
  }

  const editorial = getProductEditorial(p);
  setText(qs('[data-js="pdp-summary"]', root), editorial.shortDesc);
  const badgesHost = qs('[data-js="pdp-key-badges"]', root);
  if (badgesHost) {
    badgesHost.textContent = "";
    for (const b of editorial.badges) badgesHost.append(createEl("span", { className: "pdp-promo-tag", text: b }));
  }

  const empSlot = qs('[data-js="pdp-emp-slot"]', root);
  if (empSlot) {
    empSlot.textContent = "";
    if (role === "employee") empSlot.append(buildEmployeePanel(p));
  }
}

/**
 * Renders 4 KPIs, 2 spec cards, editorial guide, reviews, and related products.
 * @param {Element} root - Page root.
 * @param {Object} p - Product record.
 * @param {Array<Object>} allProducts - Full catalog array.
 * @param {string} role - Active role mode.
 * @returns {void}
 */
export function renderPdpSections(root, p, allProducts, role) {
  const ph = p.placeholders || {};
  setText(qs('[data-js="ph-1"]', root), ph.TextPlaceHolder1 || p.efficiency || "High Efficiency");
  setText(qs('[data-js="ph-2"]', root), ph.TextPlaceHolder2 || p.btu || "Illinois Climate Ready");
  setText(qs('[data-js="ph-3"]', root), ph.TextPlaceHolder3 || "Factory Limited Warranty");
  setText(qs('[data-js="ph-4"]', root), ph.TextPlaceHolder4 || p.spot_text || "Certified Shorewood Install");

  const specs = p.specs || {};
  const fillSpecCard = (sel, rows) => {
    const el = qs(sel, root);
    if (!el) return;
    el.textContent = "";
    for (const [k, v] of rows) {
      const row = createEl("div", { className: "pdp-spec-row" });
      row.append(createEl("span", { className: "pdp-spec-row__key", text: k }), createEl("span", { className: "pdp-spec-row__val", text: v }));
      el.append(row);
    }
  };

  fillSpecCard('[data-js="pdp-spec-1"]', [
    ["Airflow / Design", specs.airflow || "Standard"],
    ["Operating Sound", specs.soundLevel || "Quiet Operation"],
    ["Capacity Stages", specs.stages || "Standard Stage"],
    ["Dimensions", specs.dimensions || "Standard Cabinet"],
    ["Series #", p.series || "Standard"],
    ["Heating / Cooling Capacity", p.btu || "Sized via Manual J"]
  ]);
  fillSpecCard('[data-js="pdp-spec-2"]', [
    ["Brand Certified", `${p.brand} Genuine Factory Equipment`],
    ["Category Classification", p.originalCategory || p.category],
    ["Efficiency Rating", p.efficiency || "High Efficiency"],
    ["Warranty / Compliance", ph.TextPlaceHolder3 || "Extended Warranty Available"],
    ["Illinois Rebates", "ComEd & Nicor Gas Eligibility Review"],
    ["Shorewood Dispatch", "(815) 909-5272 - Shorewood, IL"]
  ]);

  const editorial = getProductEditorial(p);
  const articleHost = qs('[data-js="pdp-article"]', root);
  if (articleHost) {
    articleHost.textContent = "";
    for (const sec of editorial.sections) {
      const block = createEl("div", { className: "pdp-article-block" });
      block.append(createEl("h3", { className: "pdp-article-block__title", text: sec.heading }), createEl("p", { text: sec.text }));
      articleHost.append(block);
    }
  }

  renderReviews(root, p);
  renderCatalogCards(qs('[data-js="pdp-related"]', root), allProducts.filter((item) => item.id !== p.id).slice(0, 3), role, "cards");
}
