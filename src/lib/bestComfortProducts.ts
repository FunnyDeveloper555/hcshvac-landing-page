/** Turns Products module rows into the shape Best Comfort's uploaded template scripts expect (BOILER_PRODUCTS). */
import type { ProductRow } from "./blueFlameProducts";

export interface BestComfortRow extends ProductRow {
  selling_price?: number | null;
  parts_warranty?: string | null;
  labor_warranty?: string | null;
  refrigerant_type?: string | null;
  voltage?: string | null;
  specifications?: unknown;
}

type Tpl = Record<string, unknown>;

/** Category keys in the order the catalog's left menu lists them. */
export const BC_CATEGORIES: { key: string; title: string; icon: string; image: string }[] = [
  { key: "furnaces", title: "Gas Furnaces", icon: "#icon-fire", image: "/bestcomfort-site/images/product-furnace.svg" },
  { key: "air-conditioners", title: "Air Conditioners", icon: "#icon-sparkles", image: "/bestcomfort-site/images/product-ac-main.svg" },
  { key: "heat-pumps", title: "Heat Pumps", icon: "#icon-sliders", image: "/bestcomfort-site/images/product-heatpump.svg" },
  { key: "coils", title: "Evaporator Coils", icon: "#icon-droplet", image: "/bestcomfort-site/images/product-ac-main.svg" },
  { key: "air-handlers", title: "Air Handlers & Blowers", icon: "#icon-fan", image: "/bestcomfort-site/images/product-ac-main.svg" },
  { key: "boilers", title: "Boilers", icon: "#icon-fire", image: "/bestcomfort-site/images/boiler-img-1.jpg" },
  { key: "water-heaters", title: "Water Heaters", icon: "#icon-droplet", image: "/bestcomfort-site/images/boiler-img-1.jpg" },
  { key: "air-quality", title: "Air Quality", icon: "#icon-shield", image: "/bestcomfort-site/images/product-purifier.svg" },
  { key: "controls", title: "Thermostats & Controls", icon: "#icon-sliders", image: "/bestcomfort-site/images/product-ac-main.svg" },
  { key: "parts", title: "Parts & Accessories", icon: "#icon-tools", image: "/bestcomfort-site/images/product-ac-main.svg" },
  { key: "other", title: "Other Equipment", icon: "#icon-package", image: "/bestcomfort-site/images/product-ac-main.svg" },
];

const catInfo = (key: string) => BC_CATEGORIES.find((c) => c.key === key) ?? BC_CATEGORIES[BC_CATEGORIES.length - 1];

const specsOf = (r: BestComfortRow): Record<string, unknown> =>
  r.specifications && typeof r.specifications === "object" && !Array.isArray(r.specifications) ? (r.specifications as Record<string, unknown>) : {};

const text = (v: unknown) => (v == null ? "" : String(v).trim());

export function bestComfortCategory(r: BestComfortRow): string {
  const s = `${r.product_name || ""} ${r.category || ""}`.toLowerCase();
  if (r.is_part) return "parts";
  if (/boiler/.test(s)) return "boilers";
  if (/water heater|tankless/.test(s)) return "water-heaters";
  if (/furnace/.test(s)) return "furnaces";
  if (/heat pump/.test(s)) return "heat-pumps";
  if (/\bcoil\b/.test(s)) return "coils";
  if (/air handler|blower/.test(s)) return "air-handlers";
  if (/air condition|condenser|\bac\b/.test(s)) return "air-conditioners";
  if (/humidifier|u\.?v\.? light|air clean|purifier|air quality/.test(s)) return "air-quality";
  if (/thermostat|control/.test(s)) return "controls";
  return "other";
}

const withCommas = (n: number) => n.toLocaleString("en-US");

/** One capacity label per product, e.g. "60,000 BTU" or "3 Ton", so the menu can group sizes. */
export function bestComfortCapacity(r: BestComfortRow): string {
  const sp = specsOf(r);
  const input = Number(text(sp.input_btu_s).replace(/[^\d.]/g, ""));
  if (input >= 1000) return `${withCommas(input)} BTU`;
  const src = `${text(sp.btu_s)} ${r.tons_btu || ""} ${r.product_name || ""}`;
  const tons = src.match(/(\d+(?:\.\d+)?)\s*-?\s*tons?\b/i) || (text(sp.tonnage) ? [null, text(sp.tonnage)] : null);
  if (tons && Number(tons[1]) > 0) return `${Number(tons[1])} Ton`;
  const btu = src.match(/(\d{1,3}(?:,\d{3})+|\d{4,7})\s*(?:btu|\()/i);
  if (btu) return `${withCommas(Number(btu[1].replace(/,/g, "")))} BTU`;
  return "";
}

/** Customer-facing specification rows only — internal cost/vendor details never reach the website. */
export const PUBLIC_SPECS: [string, string][] = [
  ["series_number", "Series Number"], ["afue", "Efficiency (AFUE)"], ["input_btu_s", "Heating Input BTU"],
  ["output_btu_s", "Heating Output BTU"], ["btu_s", "Cooling Capacity BTU"], ["tonnage", "Capacity (Tons)"],
  ["stages", "Gas Valve Stages"], ["blower_type", "Blower Motor Type"], ["blower_speed_type", "Blower Speed Type"],
  ["blower_tons", "Blower Capacity (Tons)"], ["nominal_cfm", "Nominal Airflow CFM"], ["communicating", "Communicating Controls"],
  ["poise", "Location / Configuration Position"], ["location_type", "Location Type"], ["energy_supply_type", "Fuel Supply Type"],
  ["voltage", "Electrical Voltage"], ["minimum_circuit_amps", "Minimum Circuit Amps (Electrical)"],
  ["height", "Cabinet Height"], ["width", "Cabinet Width"], ["depth", "Cabinet Depth"], ["weight", "Shipping Weight"],
  ["refrigerant_type", "Refrigerant Type"], ["a2l_compliant", "A2L Compliant"], ["vent_size", "Vent Size"],
  ["low_nox", "Low NOx Certified"], ["energy_star", "Energy Star Certified"],
  ["parts_warranty", "Parts Warranty"], ["labor_warranty", "Labor Warranty"], ["manufacturer_warranty", "Manufacturer Warranty"],
];

/** For text the template also writes with textContent: drop tag brackets, keep readable characters. */
const clean = (s: string) => s.replace(/[<>]/g, "");
const cleanAttr = (s: string) => clean(s).replace(/"/g, "\u2033");
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

export function toBestComfortProduct(r: BestComfortRow): Tpl {
  const sp = specsOf(r);
  const key = bestComfortCategory(r);
  const cat = catInfo(key);
  const imgs = Array.isArray(r.spot_images) ? (r.spot_images as unknown[]).filter((u): u is string => typeof u === "string" && /^https?:\/\//.test(u)) : [];
  const variants = (r.product_variants || []).filter((v) => v.is_active !== false);
  const prices = [Number(r.selling_price), ...variants.map((v) => Number(v.price))].filter((n) => n > 0);
  const afue = text(r.afue || sp.afue);
  const seer = text(r.seer_rating);
  const efficiency = afue ? `${afue.replace(/\s*afue$/i, "")} AFUE` : seer ? (/seer/i.test(seer) ? seer : `${seer} SEER`) : "";
  const btu = bestComfortCapacity(r);
  const model = text(r.model_number || sp.series_number);
  const stages = text(r.stages || sp.stages);
  const refrigerant = text(r.refrigerant_type || sp.refrigerant_type);
  const warranty = text(r.parts_warranty || sp.parts_warranty);
  const promo = r.is_promo_active !== false && r.promo_title ? r.promo_title : "";
  const features = (r.bullet_points || []).map(text).filter(Boolean).map(esc);

  const values: Record<string, string> = { ...Object.fromEntries(Object.entries(sp).map(([k, v]) => [k, text(v)])) };
  if (afue) values.afue = afue;
  if (stages) values.stages = stages;
  if (refrigerant) values.refrigerant_type = refrigerant;
  if (r.voltage) values.voltage = text(r.voltage);
  if (r.poise) values.poise = text(r.poise);
  if (r.parts_warranty) values.parts_warranty = text(r.parts_warranty);
  if (r.labor_warranty) values.labor_warranty = text(r.labor_warranty);
  const techSpecs = [
    ...(model ? [{ label: "Model Number", val: esc(model) }] : []),
    ...(r.brand_name ? [{ label: "Brand Name", val: esc(r.brand_name) }] : []),
    ...(seer ? [{ label: "Efficiency (SEER)", val: esc(seer) }] : []),
    ...PUBLIC_SPECS.filter(([k]) => values[k] && !/^n\/?a$/i.test(values[k])).map(([k, label]) => ({ label, val: esc(values[k]) })),
  ];
  const bento = [
    efficiency && { label: "EFFICIENCY RATING", value: esc(efficiency), sub: text(sp.energy_star) === "Yes" ? "ENERGY STAR® Certified" : "Rated Efficiency", color: "var(--green)", icon: "icon-fire" },
    btu && { label: "CAPACITY", value: esc(btu), sub: cat.title, color: "var(--cyan)", icon: "icon-bolt" },
    stages && { label: "STAGES", value: esc(stages), sub: "Operation", color: "var(--text-white)", icon: "icon-sliders" },
    refrigerant && { label: "REFRIGERANT", value: esc(refrigerant), sub: "Refrigerant Type", color: "var(--cyan-bright)", icon: "icon-shield" },
    warranty && { label: "WARRANTY", value: esc(warranty), sub: "Parts Warranty", color: "var(--cyan-bright)", icon: "icon-shield" },
  ].filter(Boolean).slice(0, 4);

  const description = text(r.spot_text) || text(r.promo_description) || "";
  return {
    id: r.id,
    isBundle: false,
    unitType: `Single Standalone Unit • ${cat.title}`,
    name: cleanAttr(r.product_name || "Product"),
    brand: r.brand_name || "",
    category: key,
    categoryName: cat.title,
    description: clean(description),
    image: imgs[0] || cat.image,
    gallery: imgs.length ? imgs : [cat.image],
    badge: esc(promo || stages || cat.title),
    tag: esc(efficiency || cat.title),
    tagClass: "badge-cyan",
    efficiency: clean(efficiency),
    btu,
    model: clean(model),
    price_from: prices.length ? Math.min(...prices) : 0,
    monthly_financing: 0,
    rebateAmount: 0,
    warranty: warranty ? clean(`${warranty} Parts Warranty`) : "",
    a2lReady: /yes/i.test(text(sp.a2l_compliant)) || /454|r-?32\b/i.test(refrigerant),
    energyStar: text(sp.energy_star) === "Yes",
    features,
    specs: model ? { Model: clean(model) } : {},
    componentSpecs: techSpecs.length ? { main: { title: `${cat.title} Specs`, model: esc(model), bento, techSpecs } } : undefined,
  };
}

/** Left-menu data for the catalog: one branch per category present, sizes underneath, brands under each size. */
export function bestComfortCatalogMenu(products: Tpl[]) {
  const present = BC_CATEGORIES.filter((c) => products.some((p) => p.category === c.key));
  const sizeValue = (s: string) => (/ton/i.test(s) ? Number(s.replace(/[^\d.]/g, "")) * 12000 : Number(s.replace(/[^\d.]/g, "")));
  const meta = Object.fromEntries(BC_CATEGORIES.map((c) => [c.key, { title: c.title, icon: c.icon }]));
  const tree = present.map((c) => {
    const sizes = [...new Set(products.filter((p) => p.category === c.key).map((p) => String(p.btu || "")).filter(Boolean))].sort((a, b) => sizeValue(a) - sizeValue(b));
    return { id: `node-cat-${c.key}`, category: c.key, title: c.title, icon: c.icon, subsections: [{ id: `node-${c.key}-all`, title: `All ${c.title}`, btus: ["", ...sizes] }] };
  });
  return { meta, tree };
}

export interface BestComfortSite { url: string; key: string; company: string }

/** Replace the template's demo catalog script with live products and the catalog menu built from them. */
export function injectBestComfortProducts(html: string, products: Tpl[]): string {
  const { meta, tree } = bestComfortCatalogMenu(products);
  const json = (v: unknown) => JSON.stringify(v).replace(/</g, "\\u003c");
  return html.replace(
    /<script src="[^"]*js\/products-data\.js[^"]*"><\/script>/,
    () => `<script>window.BOILER_PRODUCTS = ${json(products)}; window.BC_CATEGORY_META = ${json(meta)}; window.BC_CATEGORY_TREE = ${json(tree)};</script>`,
  );
}

/** Give the page's forms a way to send requests into the CRM (company appointments flagged for staff follow-up). */
export function injectBestComfortForms(html: string, site: BestComfortSite): string {
  const cfg = JSON.stringify(site).replace(/</g, "\\u003c");
  const script = `<script>window.bcSubmitRequest = function (payload) {
  var c = ${cfg};
  return fetch(c.url + "/rest/v1/rpc/submit_website_request", {
    method: "POST",
    headers: { apikey: c.key, Authorization: "Bearer " + c.key, "Content-Type": "application/json" },
    body: JSON.stringify(Object.assign({ _company_slug: c.company }, payload))
  }).then(function (r) { if (!r.ok) throw new Error("Request failed"); return r.json(); });
};</script>`;
  return html.replace(/<\/head>/i, `${script}</head>`);
}
