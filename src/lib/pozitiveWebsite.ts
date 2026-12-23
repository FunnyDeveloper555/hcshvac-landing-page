/** Pozitive's uploaded website stays isolated from React and the authenticated CRM. */
import { toTemplateProduct, type ProductRow } from "./blueFlameProducts";

export const POZITIVE_SLUG = "pozitivehvac";
export const POZITIVE_SITE = "/pozitive-site";
const pages = new Set(["index.html", "about.html", "contact.html", "financing.html", "glossary.html", "privacy-policy.html", "product-detail.html", "products.html", "services.html", "sitemap.html", "special-offers.html", "support.html"]);
export const isPozitiveHost = (hostname: string) => ["pozitivehvac.hcshvac.com", "pozitivehvac.com", "www.pozitivehvac.com"].includes(hostname.toLowerCase());
export const pozitivePreviewPrefix = (pathname: string) => pathname === `/company/${POZITIVE_SLUG}` || pathname.startsWith(`/company/${POZITIVE_SLUG}/`) ? `/company/${POZITIVE_SLUG}` : "";

export function pozitiveInPlacePage(hostname: string, pathname: string): string | null {
  const prefix = pozitivePreviewPrefix(pathname);
  if (!prefix && !isPozitiveHost(hostname)) return null;
  const path = prefix ? pathname.slice(prefix.length) : pathname;
  const page = !path || path === "/" ? "index.html" : path.replace(/^\/(?:pages\/)?/, "");
  return pages.has(page) ? `${POZITIVE_SITE}/${page === "index.html" ? page : `pages/${page}`}` : null;
}

/** Links use the live host root or the company preview path, never another company's website. */
export function rewritePozitiveLinks(html: string, prefix = ""): string {
  return html.replace(/href="\/(?!pozitive-site\/)([^"]*)"/g, (match, path = "") => prefix && (`/${path}` === prefix || `/${path}`.startsWith(`${prefix}/`)) ? match : `href="${prefix}/${path}"`);
}

export function pozitiveProduct(row: ProductRow & { selling_price?: number | null }) {
  const product = toTemplateProduct(row);
  const price = Number(row.selling_price);
  return { ...product, price_from: price > 0 ? price : product.price_from, vendors: [] };
}

export function injectPozitiveProducts(html: string, rows: ProductRow[]) {
  const data = JSON.stringify(rows.map(pozitiveProduct)).replace(/</g, "\\u003c");
  return html.replace("</head>", `<script>window.POZITIVE_PRODUCTS=${data};</script></head>`);
}

export function addPozitiveMassLink(html: string, prefix = "") {
  const link = `<li class="site-nav__item" data-js="nav-item"><div class="site-nav__row"><a class="site-nav__link" href="${prefix}/mass-pages" data-js="nav-link">Mass Pages</a></div></li>`;
  return html.replace(/(<ul class="site-nav__list">)/, `$1${link}`);
}
