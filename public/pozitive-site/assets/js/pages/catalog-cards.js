"use strict";

import { createEl } from "../core/dom.js?v=5.4.0";
import {
  createIcon,
  getFallbackImage,
  getProductAirflow,
  getProductSector,
  getProductStage,
  getProductWidth
} from "../core/products-store.js?v=5.4.0";
import { buildAltBanner, buildEmployeePanel } from "../components/catalog-emp.js?v=5.4.0";

/**
 * Renders Stitch 2-Column Equipment Showroom cards (default) or horizontal spec rows.
 * @param {Element|null} container - Grid container element.
 * @param {Array<Object>} items - Page slice of products.
 * @param {string} roleMode - "consumer" or "employee".
 * @param {string} viewMode - "cards" or "rows".
 * @returns {void}
 */
export function renderCatalogCards(container, items, roleMode, viewMode) {
  if (!container) return;
  container.textContent = "";
  container.classList.toggle("showroom-grid--cards", viewMode === "cards");

  for (const p of items) {
    const href = `./product-detail.html?id=${encodeURIComponent(p.id)}`;
    const card = createEl("article", { className: "showroom-card" });
    const top = createEl("div", { className: "showroom-card__top" });

    const media = createEl("a", { className: "showroom-card__media", attrs: { href } });
    const img = createEl("img", {
      className: "showroom-card__img",
      attrs: { src: p.primaryImage || getFallbackImage(p), alt: p.name, width: "480", height: "320", loading: "lazy" }
    });
    img.addEventListener("error", () => { img.src = getFallbackImage(p); }, { once: true });
    media.append(img);

    const badgeText = p.isDiscontinued ? "Discontinued" : (p.efficiency || p.tag || "OEM");
    const badgeClass = p.isDiscontinued || p.promo_title
      ? "showroom-card__tag showroom-card__tag--promo"
      : badgeText === "OEM" ? "showroom-card__tag showroom-card__tag--dark" : "showroom-card__tag";
    media.append(createEl("span", { className: badgeClass, text: badgeText }));

    const body = createEl("div", { className: "showroom-card__body" });
    const metaRow = createEl("div", { className: "showroom-card__meta-row" });
    metaRow.append(createEl("span", { className: "showroom-card__kicker", text: `${p.brand} \u2022 ${getProductSector(p)}` }));

    const revCount = Number(p.reviewCount) || (Array.isArray(p.reviews) ? p.reviews.length : 0);
    if (revCount > 0 && Number(p.avgRating) > 0) {
      const rating = createEl("span", { className: "showroom-card__rating" });
      const starWrap = createEl("span", { className: "showroom-card__rating-star" });
      starWrap.append(createIcon("icon-star", 14));
      rating.append(
        starWrap,
        createEl("span", { text: Number(p.avgRating).toFixed(1) }),
        createEl("span", { className: "showroom-card__rating-count", text: `(${revCount})` })
      );
      metaRow.append(rating);
    }

    const title = createEl("h3", { className: "showroom-card__title" });
    title.append(createEl("a", { className: "showroom-card__title-link", text: p.name, attrs: { href } }));
    const spot = createEl("p", { className: "showroom-card__spot", text: p.spot_text || p.primaryCaption || "" });

    const specs = createEl("div", { className: "showroom-card__specs" });
    const stageText = getProductStage(p) === "two"
      ? "Two Stage"
      : getProductStage(p) === "variable" ? "Variable" : "Single Stage";
    const pairs = [
      ["Stage", stageText],
      ["Airflow", getProductAirflow(p) === "downflow" ? "Downflow" : "Upflow"],
      ["Cabinet", getProductWidth(p)],
      ["Capacity", p.btu || "Standard"]
    ];
    for (const [k, v] of pairs) {
      const cell = createEl("div", { className: "showroom-card__spec" });
      cell.append(createEl("span", { text: `${k}:` }), createEl("strong", { text: v }));
      specs.append(cell);
    }

    body.append(metaRow, title, spot, specs);
    const alt = buildAltBanner(p);
    if (alt) body.append(alt);

    top.append(media, body);

    const rail = createEl("footer", { className: "showroom-card__rail" });
    const rawPrice = p.price_from ? `$${Number(p.price_from).toFixed(2)}` : "Call for Quote";
    const priceClass = roleMode === "employee"
      ? "showroom-card__price showroom-card__price--tech"
      : p.isDiscontinued ? "showroom-card__price showroom-card__price--strike" : "showroom-card__price";
    const priceCol = createEl("div", { className: "showroom-card__price-col" });
    priceCol.append(
      createEl("span", { className: priceClass, text: p.price_from ? `From ${rawPrice}` : rawPrice }),
      createEl("span", {
        className: "showroom-card__price-sub",
        text: roleMode === "employee" ? "Tech Wholesale" : "Shorewood Certified Install"
      })
    );

    const btns = createEl("div", { className: "showroom-card__btns" });
    btns.append(createEl("a", { className: "btn btn--violet showroom-card__btn", text: "Inspect Dossier", attrs: { href } }));
    rail.append(priceCol, btns);

    card.append(top, rail);
    if (roleMode === "employee") {
      const empWrap = createEl("div", { className: "showroom-card__emp-wrap" });
      empWrap.append(buildEmployeePanel(p));
      card.append(empWrap);
    }
    container.append(card);
  }
}

/**
 * Renders pagination buttons when totalPages > 1.
 * @param {Element|null} container - Pagination container.
 * @param {number} currentPage - Active page index (1-based).
 * @param {number} totalPages - Total page count.
 * @returns {void}
 */
export function renderPagination(container, currentPage, totalPages) {
  if (!container) return;
  container.textContent = "";
  if (totalPages <= 1) return;
  for (let i = 1; i <= totalPages; i += 1) {
    container.append(createEl("button", {
      className: i === currentPage ? "page-btn page-btn--active" : "page-btn",
      text: String(i),
      attrs: {
        type: "button",
        "data-js": "page-btn",
        "data-page": String(i),
        ...(i === currentPage ? { "aria-current": "page" } : {})
      }
    }));
  }
}
