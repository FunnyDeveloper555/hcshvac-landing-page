import { createRoot } from "react-dom/client";
import { applyServiceDirectory, type WebsiteServiceDirectory, applyServiceGuides, type WebsiteServiceGuides, applyFlagship, type WebsiteFlagship, applyFaq, type WebsiteFaq, applyFooter, type WebsiteFooter, applyAboutUs, type WebsiteAboutUs, applyFinancing, type WebsiteFinancing, applyAirQuality, type WebsiteAirQuality } from "./lib/blueFlameWebsite";
import { applyHero, applyTopBar, applyTrustBar, type WebsiteTrustBar, applyCoreServices, type WebsiteCoreServices, blueFlameInPlacePage, rewriteBlueFlameAssets, type WebsiteTopBar, type WebsiteHero } from "./lib/blueFlameWebsite";

import { BEST_COMFORT_SETTINGS_SLUG, BEST_COMFORT_SLUG, bestComfortInPlacePage, rewriteBestComfortAssets } from "./lib/bestComfortWebsite";
import { applyBestComfortSettings, BEST_COMFORT_SETTING_COLUMNS, type BestComfortSettings } from "./lib/bestComfortSections";
import { injectBestComfortForms, injectBestComfortProducts, toBestComfortProduct } from "./lib/bestComfortProducts";
import { applyServicesPage, type WebsiteServicesPage } from "./lib/blueFlameServicesPage";
import { addCitiesLink, fillMassShell, loadTemplateMassPage, templateMassSite } from "./lib/templateMassPages";
import { injectBundles, injectProducts, toTemplateProduct, type ProductRow, type WebsiteBundle } from "./lib/blueFlameProducts";
import { applyPozitiveSettings, POZITIVE_SETTING_COLUMNS, type PozitiveSettings } from "./lib/pozitiveSections";
import { addPozitiveMassLink, injectPozitiveProducts, pozitiveInPlacePage, pozitivePreviewPrefix, rewritePozitiveLinks } from "./lib/pozitiveWebsite";

async function loadBundles(): Promise<WebsiteBundle[]> {
  try {
    const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    const h = { apikey: key, Authorization: `Bearer ${key}` };
    const base = import.meta.env.VITE_SUPABASE_URL;
    const c = await (await fetch(`${base}/rest/v1/companies?slug=eq.blueflameheatingcooling&select=id`, { headers: h })).json();
    const cid = c?.[0]?.id;
    const scope = cid ? `&or=(company_id.is.null,company_id.eq.${cid})` : "&company_id=is.null";
    const rows = await (await fetch(`${base}/rest/v1/product_bundles?select=name,description,image_url,price_override,total_listed&is_showing=eq.true${scope}&order=name.asc`, { headers: h })).json();
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

async function loadProducts(): Promise<ProductRow[] | null> {
  try {
    const url = `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/products?select=*,product_variants(id,sku,variant_name,price,is_active)&status=in.(active_showing,discontinued_showing)&order=display_order.asc.nullslast,product_name.asc`;
    const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    const r = await fetch(url, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    const rows = await r.json();
    return Array.isArray(rows) ? rows : null;
  } catch {
    return null;
  }
}

const blueFlamePage = blueFlameInPlacePage(window.location.hostname, window.location.pathname);
const bestComfortPage = bestComfortInPlacePage(window.location.hostname, window.location.pathname);
const pozitivePage = pozitiveInPlacePage(window.location.hostname, window.location.pathname);
// City/service ("mass") pages on the uploaded websites, shown inside that website's own header and footer.
const pozitivePrefix = pozitivePreviewPrefix(window.location.pathname);
const massPath = pozitivePrefix ? window.location.pathname.slice(pozitivePrefix.length) : window.location.pathname;
const massSite = blueFlamePage || bestComfortPage || pozitivePage ? null : templateMassSite(pozitivePrefix ? "pozitivehvac.hcshvac.com" : window.location.hostname, massPath);

function startApp() {
  Promise.all([import("./App.tsx"), import("./index.css")]).then(([{ default: App }]) => {
    const root = document.getElementById("root");
    if (root) createRoot(root).render(<App />);
  });
}

async function loadSettings(): Promise<{ top_bar?: WebsiteTopBar; hero?: WebsiteHero; trust_bar?: WebsiteTrustBar; core_services?: WebsiteCoreServices; service_directory?: WebsiteServiceDirectory; service_guides?: WebsiteServiceGuides; flagship?: WebsiteFlagship; faq?: WebsiteFaq; footer?: WebsiteFooter; about_us?: WebsiteAboutUs; financing?: WebsiteFinancing; air_quality?: WebsiteAirQuality; services_page?: WebsiteServicesPage } | null> {
  try {
    const url = `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/companies?slug=eq.blueflameheatingcooling&select=top_bar,hero,trust_bar,core_services,service_directory,service_guides,flagship,faq,footer,about_us,financing,air_quality,services_page`;
    const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    const r = await fetch(url, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    const rows = await r.json();
    return rows?.[0] ?? null;
  } catch {
    return null;
  }
}

/** Best Comfort's saved Page Builder sections. */
async function loadBestComfortSettings(): Promise<BestComfortSettings | null> {
  try {
    const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    const url = `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/companies?slug=eq.${BEST_COMFORT_SETTINGS_SLUG}&select=${BEST_COMFORT_SETTING_COLUMNS}`;
    const rows = await (await fetch(url, { headers: { apikey: key, Authorization: `Bearer ${key}` } })).json();
    return rows?.[0] ?? null;
  } catch {
    return null;
  }
}

async function loadPozitiveSettings(): Promise<PozitiveSettings | null> {
  try {
    const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    const r = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/rest/v1/companies?slug=eq.pozitivehvac&select=${POZITIVE_SETTING_COLUMNS}`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    if (!r.ok) return null;
    const rows = await r.json(); return Array.isArray(rows) ? rows[0] ?? null : null;
  } catch { return null; }
}

if (pozitivePage) {
  const needsProducts = /\/(products|product-detail)\.html$/.test(pozitivePage);
  const publicProducts = async (): Promise<ProductRow[]> => {
    const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    const rows: ProductRow[] = [];
    // Public fields only, including every showing product even when the catalog exceeds the API cap.
    const fields = "id,product_name,brand_name,category,spot_text,spot_images,status,is_part,afue,seer_rating,tons_btu,model_number,poise,stages,width_size,promo_title,promo_description,is_promo_active,bullet_points,selling_price,product_variants(id,sku,variant_name,price,is_active)";
    for (;;) {
      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/rest/v1/products?select=${fields}&status=in.(active_showing,discontinued_showing)&order=id.asc&offset=${rows.length}&limit=500`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
      if (!response.ok) throw new Error("Public catalog unavailable");
      const batch = await response.json();
      if (!Array.isArray(batch)) throw new Error("Public catalog unavailable");
      if (!batch.length) return rows;
      rows.push(...batch);
    }
  };
  Promise.all([fetch(pozitivePage).then((r) => { if (!r.ok) throw new Error("Website page unavailable"); return r.text(); }), needsProducts ? publicProducts().catch(() => []) : Promise.resolve([]), loadPozitiveSettings()]).then(([raw, products, cfg]) => {
    const html = rewritePozitiveLinks(addPozitiveMassLink(applyPozitiveSettings(injectPozitiveProducts(raw, products), cfg), pozitivePrefix), pozitivePrefix);
    document.open(); document.write(html); document.close();
  }).catch(() => startApp());
} else if (blueFlamePage) {
  // Show the uploaded Blue Flame page at the clean address (e.g. "/" or "/about.html"),
  // with the Page Builder settings applied.
  const needsProducts = /\/(products|product-detail)\.html$/.test(blueFlamePage);
  Promise.all([fetch(blueFlamePage).then((r) => r.text()), loadSettings(), needsProducts ? loadProducts() : Promise.resolve(null), /\/products\.html$/.test(blueFlamePage) ? loadBundles() : Promise.resolve([])]).then(([raw, cfg, products, bundles]) => {
    const html = injectBundles(products ? injectProducts(raw, products.map((p) => toTemplateProduct(p))) : raw, bundles);
    document.open();
    document.write(addCitiesLink(applyServicesPage(applyAirQuality(applyFinancing(applyAboutUs(applyFooter(applyFaq(applyFlagship(applyServiceGuides(applyServiceDirectory(applyCoreServices(applyTrustBar(applyHero(applyTopBar(rewriteBlueFlameAssets(html), cfg?.top_bar), cfg?.hero), cfg?.trust_bar), cfg?.core_services), cfg?.service_directory), cfg?.service_guides), cfg?.flagship), cfg?.faq), cfg?.footer), cfg?.about_us), cfg?.financing), cfg?.air_quality), cfg?.services_page), "blueflame"));
    document.close();
  });
} else if (bestComfortPage) {
  // Show the uploaded Best Comfort page at the clean address (e.g. "/" or "/about.html").
  // Products come from the Products module; quote/booking forms send requests into the CRM;
  // the company's Page Builder sections are applied on top of the template.
  const needsProducts = /\/(products|product-detail)\.html$/.test(bestComfortPage);
  Promise.all([fetch(bestComfortPage).then((r) => r.text()), needsProducts ? loadProducts() : Promise.resolve(null), loadBestComfortSettings()]).then(([raw, products, cfg]) => {
    const withProducts = products ? injectBestComfortProducts(raw, products.map((p) => toBestComfortProduct(p))) : raw;
    const html = injectBestComfortForms(withProducts, { url: import.meta.env.VITE_SUPABASE_URL, key: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, company: BEST_COMFORT_SLUG });
    document.open();
    document.write(addCitiesLink(applyBestComfortSettings(rewriteBestComfortAssets(html), cfg), "bestcomfort"));
    document.close();
  });
} else if (massSite) {
  const api = { url: import.meta.env.VITE_SUPABASE_URL, key: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY };
  const { pathname, search, origin } = window.location;
  Promise.all([
    loadTemplateMassPage(massSite, massPath, search, origin, api),
    massSite.skin === "pozitive" ? loadPozitiveSettings() : massSite.skin === "blueflame" ? loadSettings() : loadBestComfortSettings(),
  ]).then(([page, cfg]) => {
    // Not a mass page of this company: show what this address showed before.
    if (!page) return startApp();
    if (pozitivePrefix + page.path !== pathname) window.history.replaceState(null, "", pozitivePrefix + page.path + search);
    const withSettings = massSite.skin === "pozitive" ? rewritePozitiveLinks(addPozitiveMassLink(applyPozitiveSettings(page.shell, cfg as PozitiveSettings | null), pozitivePrefix), pozitivePrefix) : massSite.skin === "blueflame"
      ? applyFooter(applyTopBar(rewriteBlueFlameAssets(page.shell), (cfg as { top_bar?: WebsiteTopBar } | null)?.top_bar), (cfg as { footer?: WebsiteFooter } | null)?.footer)
      : applyBestComfortSettings(rewriteBestComfortAssets(page.shell), cfg as BestComfortSettings | null);
    // The template's own links ("index.html", "contact.html") resolve from the site root here.
    document.open();
    document.write(massSite.skin === "pozitive" ? rewritePozitiveLinks(fillMassShell(withSettings, page.body), pozitivePrefix) : fillMassShell(addCitiesLink(withSettings, massSite.skin), page.body));
    document.close();
  });
} else {
  startApp();
}
