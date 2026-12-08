// Service Repair Estimate: shared shapes, the parts filter lists and the money rules.
// Used by the admin form, the customer document and the vendor price & availability flow.

export type OptionMode = "individual" | "bundle2" | "bundle3" | "maintenance";

export interface EstimateLine {
  id: string;
  qty: number;
  name: string;
  sku: string;
  description: string;
  /** Price for one; ignored on bundle options, where the bundle carries the price. */
  price: number | null;
  special_order: boolean;
  labor?: boolean;
  part_type?: string;
  brand?: string;
  specs?: string;
  product_id?: string | null;
}

export interface EstimateOption {
  id: string;
  mode: OptionMode;
  lines: EstimateLine[];
  /** One price for the whole bundle (bundle modes only). */
  bundle_price: number | null;
}

/** Staff-only details per line id; saved apart from the customer-safe options. */
export interface LineInternal { our_cost?: number | null; vendor?: string; noted_at?: string }
export interface EstimateInternal { lines?: Record<string, LineInternal> }

export interface EstimateCustomer {
  name?: string; account_number?: string; phone?: string; email?: string;
  ship_to?: { name?: string; street?: string; city_state_zip?: string };
  bill_to?: { name?: string; street?: string; city_state_zip?: string };
}
export interface EstimateHeader {
  date?: string; ticket_number?: string; ticket_type?: string; financial_terms?: string;
  location_type?: string; provided_by?: string; we_installed?: string;
}
export interface EstimateEquipment { model?: string; description?: string; category?: string }

export const MODE_LABEL: Record<OptionMode, string> = {
  individual: "Individual Line Item Estimate",
  bundle2: "2 Part Repair Bundle",
  bundle3: "3 Parts Repair Bundle",
  maintenance: "Maintenance with Crash Parts",
};
export const FINANCIAL_TERMS = ["C.O.D", "Net 15", "Net 30", "Financed", "Warranty", "No Charge"];

export const isBundle = (m: OptionMode) => m !== "individual";

let seq = 0;
export const newId = () => `${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const blankLine = (patch: Partial<EstimateLine> = {}): EstimateLine => ({
  id: newId(), qty: 1, name: "", sku: "", description: "", price: null, special_order: false, ...patch,
});
export const laborLine = (): EstimateLine =>
  blankLine({ name: "FR-Labor", sku: "FR-B-Lab-1", description: "Flat Rate Bundled Labor Included", labor: true });

/** A new option laid out the way the chosen kind of estimate needs. */
export function newOption(mode: OptionMode): EstimateOption {
  const lines =
    mode === "individual" ? [blankLine()]
    : mode === "bundle2" ? [blankLine(), blankLine(), laborLine()]
    : mode === "bundle3" ? [blankLine(), blankLine(), blankLine(), laborLine()]
    : [blankLine({ name: "Maintenance", sku: "MAINT-1", description: "Maintenance Service" }), blankLine(), laborLine()];
  return { id: newId(), mode, lines, bundle_price: null };
}

const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const cents = (n: number) => Math.round(n * 100) / 100;

/** Quantity multiplied by the price of one. */
export const lineTotal = (l: EstimateLine) => cents(Math.max(0, num(l.qty)) * Math.max(0, num(l.price)));

/** Individual options add up their lines; a bundle is its one bundle price. */
export const optionTotal = (o: EstimateOption) =>
  isBundle(o.mode) ? cents(Math.max(0, num(o.bundle_price))) : cents(o.lines.reduce((t, l) => t + lineTotal(l), 0));

/** What the Price and Total boxes show for a line. */
export function lineLabels(o: EstimateOption, l: EstimateLine): { price: string; total: string } {
  if (isBundle(o.mode)) return l.labor ? { price: "N/A", total: "N/A" } : { price: "INCLUDED", total: "INCLUDED" };
  return { price: money(num(l.price)), total: money(lineTotal(l)) };
}

/** Summary box: the chosen option (the first one until one is picked), deposit, balance and final due. */
export function estimateSummary(options: EstimateOption[], chosenId?: string | null, deposit?: number | null) {
  const chosen = options.find((o) => o.id === chosenId) || options[0];
  const total = chosen ? optionTotal(chosen) : 0;
  const dep = cents(Math.min(total, Math.max(0, num(deposit))));
  const balance = cents(total - dep);
  return { chosenId: chosen?.id || null, total, deposit: dep, balance, finalDue: balance };
}

export const money = (n: number) => num(n).toLocaleString("en-US", { style: "currency", currency: "USD" });

/** Nothing staff-only may sit inside the customer-safe options. */
export const cleanOptions = (options: EstimateOption[]): EstimateOption[] =>
  options.map((o) => ({
    id: o.id, mode: o.mode, bundle_price: isBundle(o.mode) ? o.bundle_price : null,
    lines: o.lines.map((l) => ({
      id: l.id, qty: Math.max(1, Math.round(num(l.qty)) || 1), name: l.name.trim(), sku: l.sku.trim(), description: l.description.trim(),
      price: isBundle(o.mode) ? null : l.price, special_order: !!l.special_order, labor: !!l.labor,
      part_type: l.part_type || undefined, brand: l.brand || undefined, specs: l.specs || undefined, product_id: l.product_id || null,
    })),
  }));

export function estimateSendBlockers(e: { customer: EstimateCustomer; options: EstimateOption[] }): string[] {
  const m: string[] = [];
  if (!e.customer.email?.trim()) m.push("The customer needs an email address");
  if (!e.options.length) m.push("Add at least one estimate option");
  e.options.forEach((o, i) => {
    if (!o.lines.some((l) => !l.labor && l.name.trim())) m.push(`Option ${i + 1} has no item`);
    else if (optionTotal(o) <= 0) m.push(`Option ${i + 1} has no price`);
  });
  return m;
}

// ---------- Parts filter ----------

export const PARTS_MATRIX: { category: string; parts: string[] }[] = [
  { category: "Air Conditioning", parts: [
    "Capacitor (Start)", "Capacitor (Start/Run)", "Breaker (Electrical Panel)", "Fan Motor",
    "Reversing Valve", "Heating Element", "Filter Dryer", "Compressor",
    '3/8" SVC Valve', '3/4" SVC Valve', '7/8" SVC Valve', "R22 Freon",
    "R410a Freon", "R32", "R454b", "Refrigerant (Other)",
    "Leveling Pad", "Mounting Brackets", "Mounting Bricks", "Disconnect Box",
    "Contactor Relay", "Control Board", "Timer Board", "Body Part/Panel",
  ] },
  { category: "Furnace", parts: [
    "Blower Motor", "Capacitor", "Control Board", "Flame Sensor",
    "Ignitor (Carbide)", "Ignitor (Nitride)", "Ignitor (Spark)", "Gas Valve",
    "Limit Switch", "Roll Out Switch", "Draft Motor", "Trap (Condensate)",
    "Thermal Couple", "Transformer", "Fan Control Relay",
  ] },
  { category: "Air Handler", parts: ["Blower Motor", "Control Board", "Transformer"] },
  { category: "Boiler/Water Heater", parts: [
    "Pressure Valve 15psi", "Pressure Valve 30psi", "Pressure Valve 150psi", "Circulation Pump",
    "Back Flow Preventer", "Auto Feeder", "Gas Valve (H2O Htr)", '3/4" Tank Drain Valve',
    "Heating Elements (H2O Htr)", "Sequencer", "Transformer", "Fan Control Relay",
    "Aqua Stat Relay", "Low Water Cut Off",
  ] },
  { category: "Special Order Parts", parts: ["Wiring Harness", "Blower Housing", "Condensate Trap", "Flue Assembly", "Heat Exchanger"] },
  { category: "Air Quality Equipment/Parts", parts: ["Furnace Filter", "Humidifier Filter", "U.V Bulb", "Humidifier", "U.V Light", "Thermostat/s", "Dehumidifier"] },
];

export const EQUIPMENT_BRANDS = [
  "American Standard/Trane", "Amana/Goodman", "Bryant/Carrier/ICP", "Ducane/Lennox",
  "Evcon/York", "Frigidaire", "Heil (Carrier, ICP Family)", "Lennox",
];
const VOLTAGES = ["120v", "208/230v", "208/230/3", "277/440v/3"];
const MFD = ["3", "5", "7.5", "10", "15", "20", "25", "30", "35", "40", "45", "50", "55", "60", "65", "70", "75", "80", "85", "90", "95", "100"];

export interface SpecFilter { key: string; label: string; options: string[]; suffix?: string }

/** The sub-menu filters shown for a part type. */
export function specFiltersFor(part: string): SpecFilter[] {
  const p = part.toLowerCase();
  if (p.includes("capacitor")) return [
    { key: "mfd", label: "MFD", options: MFD, suffix: " MFD" },
    { key: "design", label: "Design", options: ["Round", "Oval"] },
    { key: "part_brand", label: "Part Brand", options: ["Titan", "Packard", "Mars", "Source 1"] },
  ];
  if (/motor|pump/.test(p)) return [
    { key: "voltage", label: "Voltage", options: VOLTAGES },
    { key: "frame", label: "Frame Size", options: ["42", "48Y"] },
    { key: "rpm", label: "RPM's", options: ["1380", "1550"], suffix: " RPM" },
    { key: "equipment_brand", label: "Equipment Brand", options: EQUIPMENT_BRANDS },
  ];
  if (/freon|r32|r454b|refrigerant|pad|bracket|brick|filter|bulb/.test(p)) return [];
  return [
    { key: "voltage", label: "Voltage", options: VOLTAGES },
    { key: "equipment_brand", label: "Equipment Brand", options: EQUIPMENT_BRANDS },
  ];
}

/** "45 MFD · Round · Titan" from the picked filters, in the filter order. */
export const specSummary = (part: string, picked: Record<string, string>) =>
  specFiltersFor(part).filter((f) => picked[f.key]).map((f) => `${picked[f.key]}${f.suffix || ""}`).join(" · ");

// ---------- Vendor price & availability ----------

export interface SourcingPart {
  item_name: string; brand?: string; sku?: string; mpn?: string; specs?: string;
  part_type?: string; qty?: number; applies_to?: string;
  last_cost?: number | null; last_cost_date?: string | null;
}

export const AVAILABILITY = [
  { value: "in_stock", label: "Available In Stock" },
  { value: "not_in_stock", label: "Available, Not In Stock" },
  { value: "special_order", label: "Not Available (Special Order)" },
  { value: "discontinued_alt", label: "Discontinued (See Alternative)" },
  { value: "discontinued", label: "Discontinued (No Alternative Known)" },
] as const;
export type Availability = (typeof AVAILABILITY)[number]["value"];

export interface SourcingResponse {
  availability: Availability;
  cost?: number | null;
  available_date?: string;
  alt_kind?: "OEM" | "After Market" | "";
  alt_sku?: string;
  alt_available?: "yes" | "no" | "";
  alt_when?: string;
  other_locations?: string[];
  notes?: string;
  completed_by: string;
  branch: string;
}

export const availabilityLabel = (v?: string | null) => AVAILABILITY.find((a) => a.value === v)?.label || "";

/** One line for the estimate screen: what the vendor answered. */
export function responseSummary(r?: SourcingResponse | null): string {
  if (!r) return "";
  return [
    availabilityLabel(r.availability),
    r.cost != null && r.cost > 0 ? `cost ${money(r.cost)}` : "",
    r.available_date ? `can have ${r.available_date}` : "",
    r.availability === "discontinued_alt" && r.alt_sku ? `alternative ${[r.alt_kind, r.alt_sku].filter(Boolean).join(" ")}${r.alt_available === "no" && r.alt_when ? ` (can have ${r.alt_when})` : ""}` : "",
    r.other_locations?.length ? `also at ${r.other_locations.join(", ")}` : "",
  ].filter(Boolean).join(" · ");
}
