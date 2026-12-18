import { createRoot } from "react-dom/client";
import { applyServiceDirectory, type WebsiteServiceDirectory, applyServiceGuides, type WebsiteServiceGuides, applyFlagship, type WebsiteFlagship, applyFaq, type WebsiteFaq, applyFooter, type WebsiteFooter, applyAboutUs, type WebsiteAboutUs, applyFinancing, type WebsiteFinancing, applyAirQuality, type WebsiteAirQuality } from "./lib/blueFlameWebsite";
import { applyHero, applyTopBar, applyTrustBar, type WebsiteTrustBar, applyCoreServices, type WebsiteCoreServices, blueFlameInPlacePage, rewriteBlueFlameAssets, type WebsiteTopBar, type WebsiteHero } from "./lib/blueFlameWebsite";

import { BEST_COMFORT_SETTINGS_SLUG, BEST_COMFORT_SLUG, bestComfortInPlacePage, rewriteBestComfortAssets } from "./lib/bestComfortWebsite";
import { applyBestComfortSettings, BEST_COMFORT_SETTING_COLUMNS, type BestComfortSettings } from "./lib/bestComfortSections";
import { injectBestComfortForms, injectBestComfortProducts, toBestComfortProduct } from "./lib/bestComfortProducts";
import { applyServicesPage, type WebsiteServicesPage } from "./lib/blueFlameServicesPage";
import { addCitiesLink, fillMassShell, loadTemplateMassPage, templateMassSite } from "./lib/templateMassPages";
import { injectBundles, injectProducts, toTemplateProduct, type ProductRow, type WebsiteBundle } from "./lib/blueFlameProducts";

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
// City/service ("mass") pages on the uploaded websites, shown inside that website's own header and footer.
const massSite = blueFlamePage || bestComfortPage ? null : templateMassSite(window.location.hostname, window.location.pathname);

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

if (blueFlamePage) {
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
    loadTemplateMassPage(massSite, pathname, search, origin, api),
    massSite.skin === "blueflame" ? loadSettings() : loadBestComfortSettings(),
  ]).then(([page, cfg]) => {
    // Not a mass page of this company: show what this address showed before.
    if (!page) return startApp();
    if (page.path !== pathname) window.history.replaceState(null, "", page.path + search);
    const withSettings = massSite.skin === "blueflame"
      ? applyFooter(applyTopBar(rewriteBlueFlameAssets(page.shell), (cfg as { top_bar?: WebsiteTopBar } | null)?.top_bar), (cfg as { footer?: WebsiteFooter } | null)?.footer)
      : applyBestComfortSettings(rewriteBestComfortAssets(page.shell), cfg as BestComfortSettings | null);
    // The template's own links ("index.html", "contact.html") resolve from the site root here.
    document.open();
    document.write(fillMassShell(addCitiesLink(withSettings, massSite.skin), page.body));
    document.close();
  });
} else {
  startApp();
}
