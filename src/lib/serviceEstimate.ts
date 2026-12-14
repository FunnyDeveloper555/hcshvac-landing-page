// Service Repair Estimate: shared shapes, the parts filter lists and the money rules.
// Used by the admin form, the customer document and the vendor price & availability flow.

export type OptionMode = "individual" | "bundle2" | "bundle3" | "maintenance";
export type EstimateKind = "repair" | "installation";
export const KIND_LABEL: Record<EstimateKind, string> = { repair: "Service Repair Estimate", installation: "Installation Estimate" };
export const kindOf = (v?: string | null): EstimateKind => (v === "installation" ? "installation" : "repair");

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
export type ReportType = "job_notes" | "field" | "escalation" | "transfer";
/** Technician Field Notes from the paper pad; staff-only, never sent to the customer. */
export interface TechReport { type?: ReportType | ""; notes?: string; to?: string; reason?: string; next_step?: string }
export interface EstimateInternal { lines?: Record<string, LineInternal>; report?: TechReport }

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
export function estimateSummary(options: EstimateOption[], chosenId?: string | null, deposit?: number | null, extras = 0) {
  const chosen = options.find((o) => o.id === chosenId) || options[0];
  const total = cents((chosen ? optionTotal(chosen) : 0) + Math.max(0, num(extras)));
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

/** A slot is filled (green) once it names an item; until then it is still needed (red). */
export const slotFilled = (l: EstimateLine) => !!l.name.trim();

/** How many item slots an option has, how many are filled and how many are still to pick. Labor is not a slot. */
export function optionProgress(o: EstimateOption) {
  const slots = o.lines.filter((l) => !l.labor);
  const added = slots.filter(slotFilled).length;
  return { slots: slots.length, added, remaining: slots.length - added };
}
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** "2 items have been added, 1 selection remaining" */
export function progressText(o: EstimateOption) {
  const p = optionProgress(o);
  const added = `${plural(p.added, "item has", "items have")} been added`;
  return p.remaining ? `${added}, ${plural(p.remaining, "selection", "selections")} remaining` : `${added} — complete`;
}

export function estimateSendBlockers(e: { customer: EstimateCustomer; options: EstimateOption[]; field?: EstimateField | null }): string[] {
  const m: string[] = [...fieldProblems(e.field)];
  if (!e.customer.email?.trim()) m.push("The customer needs an email address");
  if (!e.options.length) m.push("Add at least one estimate option");
  e.options.forEach((o, i) => {
    const left = optionProgress(o).remaining;
    if (!o.lines.some((l) => !l.labor && l.name.trim())) m.push(`Option ${i + 1} has no item`);
    else if ((o.mode === "bundle2" || o.mode === "bundle3") && left > 0) m.push(`Option ${i + 1} still needs ${left} selection${left === 1 ? "" : "s"}`);
    else if (optionTotal(o) <= 0) m.push(`Option ${i + 1} has no price`);
  });
  return m;
}

/** What still stops a customer approving online: an option picked (when there is a choice), a full name and the agreement tick. */
export function approvalProblem(a: { options: EstimateOption[]; optionId?: string | null; name: string; agreed: boolean }): string | null {
  if (!a.options.length) return "This estimate has nothing to approve yet";
  if (a.options.length > 1 && !a.options.some((o) => o.id === a.optionId)) return "Choose the option you want";
  if (a.name.trim().length < 2) return "Type your full name";
  if (!a.agreed) return "Tick the box to authorize the work";
  return null;
}

/** Badge wording for an estimate's status. */
export const statusLabel = (s?: string | null) => (s === "declined" ? "Declined" : s === "approved" ? "Approved" : s === "sent" ? "Sent" : "Draft");

export function decisionProblem(a: { decision: "approve" | "decline"; options: EstimateOption[]; optionId?: string | null; name: string; agreed: boolean }): string | null {
  if (a.name.trim().length > 120) return "Full name must be 120 characters or fewer";
  if (a.decision === "approve") return approvalProblem(a);
  if (a.name.trim().length < 2) return "Type your full name";
  if (!a.agreed) return "Tick the box to confirm your decision";
  return null;
}

// ---------- Field service sections (from the paper field forms) ----------
// Each section shows, prints and charges only when the technician's choices call for it.

export type VisitNature = "heating" | "cooling" | "both" | "estimate" | "inspection" | "warranty";
export const VISIT_NATURES: { value: VisitNature; label: string }[] = [
  { value: "heating", label: "Heating System" }, { value: "cooling", label: "Cooling System" },
  { value: "both", label: "Heating and Cooling" }, { value: "estimate", label: "Estimate" },
  { value: "inspection", label: "Inspection Report" }, { value: "warranty", label: "Warranty Service" },
];
export const natureLabel = (v?: string | null) => VISIT_NATURES.find((n) => n.value === v)?.label || "";

export const HEATING_SPECS: [string, string][] = [
  ["existing_width", "Existing Width"], ["required_width", "Required Width"], ["btu", "BTU's"], ["flow", "Poise/Flow"],
  ["afue", "AFUE %"], ["stages", "Stages"], ["blower", "Blower Size"], ["location", "Location"], ["voltage", "Voltage"], ["brand", "Brand"],
];
export const COOLING_SPECS: [string, string][] = [
  ["seer", "SEER"], ["tons", "Tons"], ["coil", "Coil"], ["freon", "Freon"], ["line_set", "Line Set"], ["voltage", "Voltage"], ["brand", "Brand"],
];
/** What a technician must stay conscious of; ticked as the basis when equipment is condemned. */
export const HAZARDS = ["Fire", "Flood", "Electrical", "Carbon Monoxide", "Structural Integrity", "Environmental", "Gas Leak"];
export const REFRIGERANTS = ["R22", "R410a", "R32", "R454b", "Other"];
export const PAYMENT_TERMS: { value: string; label: string; pct: number }[] = [
  { value: "100", label: "100%", pct: 100 }, { value: "50", label: "50% & 50%", pct: 50 }, { value: "33", label: "33%'s", pct: 100 / 3 },
];
export const termsLabel = (v?: string | null) => PAYMENT_TERMS.find((t) => t.value === v)?.label || "";
export const REPORT_TYPES: { value: ReportType; label: string }[] = [
  { value: "job_notes", label: "Job Notes" }, { value: "field", label: "Field Report" },
  { value: "escalation", label: "Escalation Report" }, { value: "transfer", label: "Transfer Report" },
];

export interface EstimateField {
  nature?: VisitNature | "";
  visit_date?: string; return_date?: string;
  heating?: Record<string, string>; cooling?: Record<string, string>;
  condemn?: { yes?: boolean; hazards?: string[]; statement?: string };
  refrigerant?: { added?: boolean; type?: string; lbs?: number | null; price_per_lb?: number | null; leak?: boolean };
  labor_hours?: number | null; labor_rate?: number | null;
  service_call?: number | null; diagnostic_fee?: number | null;
  terms?: string;
  report_basis?: string; report?: string;
}

/** Which sections the chosen nature of visit opens. Nothing shows until a nature is picked. */
export function fieldSections(f?: EstimateField | null) {
  const n = f?.nature || "";
  return {
    heating: n === "heating" || n === "both" || n === "estimate" || n === "warranty",
    cooling: n === "cooling" || n === "both" || n === "estimate" || n === "warranty",
    condemn: !!n && n !== "inspection",
    refrigerant: n === "cooling" || n === "both" || n === "warranty",
    inspection: n === "inspection",
    charges: !!n && n !== "inspection",
  };
}

/** Charges added on top of whichever option is chosen: refrigerant by the pound, hourly labor, service call and diagnostic fee. */
export function fieldCharges(f?: EstimateField | null): { lines: { label: string; amount: number }[]; total: number } {
  const show = fieldSections(f);
  const lines: { label: string; amount: number }[] = [];
  const add = (label: string, amount: number) => { if (amount > 0) lines.push({ label, amount: cents(amount) }); };
  const r = f?.refrigerant;
  if (show.refrigerant && r?.added) add(`${r.type || "Refrigerant"} — ${num(r.lbs)} lbs @ ${money(num(r.price_per_lb))} per lb`, Math.max(0, num(r.lbs)) * Math.max(0, num(r.price_per_lb)));
  if (show.charges) {
    add(`Labor — ${num(f?.labor_hours)} hrs @ ${money(num(f?.labor_rate))} per hour`, Math.max(0, num(f?.labor_hours)) * Math.max(0, num(f?.labor_rate)));
    add("Service Call", num(f?.service_call));
    add("Diagnostic Fee", num(f?.diagnostic_fee));
  }
  return { lines, total: cents(lines.reduce((t, l) => t + l.amount, 0)) };
}

/** Deposit the chosen payment terms ask for: 100% is the whole total, 50% half, 33%'s a third. */
export function termsDeposit(total: number, terms?: string | null): number | null {
  const t = PAYMENT_TERMS.find((x) => x.value === terms);
  return t ? cents(Math.max(0, num(total)) * t.pct / 100) : null;
}

/** What must be filled in before a section that was opened can go to the customer. */
export function fieldProblems(f?: EstimateField | null): string[] {
  const show = fieldSections(f);
  const m: string[] = [];
  if (show.condemn && f?.condemn?.yes && !f.condemn.statement?.trim()) m.push("Write the basis for condemning the equipment");
  if (show.refrigerant && f?.refrigerant?.added && !(num(f.refrigerant.lbs) > 0)) m.push("Enter the pounds of refrigerant added");
  if (show.inspection && !f?.report?.trim()) m.push("Write the inspection report");
  return m;
}

/** The filled-in specs of a group, in the paper form's order. */
export const filledSpecs = (defs: [string, string][], values?: Record<string, string>) =>
  defs.filter(([k]) => values?.[k]?.trim()).map(([k, label]) => [label, values![k].trim()] as [string, string]);

/** The client's own disclosure wording, printed only when the matching section is used. */
export const CONDEMN_DISCLOSURE = {
  title: "Condemning of your System/s",
  intro: "{company} may have elected to “Condemn” your current heating or cooling system. The technician that has opted this action will thoroughly explain to you, the equipment owner, the formal basis of their decision.",
  points: [
    "Holds a License, Bond, and Insurance",
    "Legally liable as the last professional service agent for the continual operation of your equipment",
    "Obligated by law to perform only service set by the manufacturer’s intended purpose and guideline",
    "Obligated by law to ensure safety, manufacturer’s set specifications, licensed guidelines, insurance guidelines, and State and Federal regulations are followed",
  ],
  close: "{company} cannot and will not compromise the safety or integrity of the owner’s equipment, or reputation of the company, for short term or long term insufficient solutions.",
};
export const LEAK_DISCLOSURE = {
  title: "Leak within a Central Cooling System",
  intro: "Leaks within your cooling system can be hard to find. When a system is suspected of a leak the field technician must perform a basic leak determination inspection, attempt to find the leak in any obvious locations, and pressure test the system to time out the leak size and loss of volume.",
  two_lb: "2 lbs of Freon dispensing: for systems that generally require 10 lbs of Freon or less. This can be installed only one time on a system where the leak is believed repaired, or where further proof is needed that there is a leak and not a low initial charge. A service tech is not allowed to return and continue to charge a system they know or suspect to leak.",
};

// ---------- Parts filter ----------

export interface PartsCategory { category: string; parts: string[] }

/** Built-in repair list from the client's drawing; staff edit the live copy under Services → Estimate Parts Lists. */
export const PARTS_MATRIX: PartsCategory[] = [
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

const INSTALL_AC_SWAPS: Record<string, string> = {
  "R410a Freon": 'Line Set 3/8"', "R32": 'Line Set 3/4"', "R454b": 'Line Set 7/8"', "Refrigerant (Other)": "Tubing Insulation",
  "Contactor Relay": "Pea Gravel (Bag)", "Control Board": "Crushed Stone (Bag)", "Timer Board": "Sand (Bag)",
};
/** Installation estimates use the same columns with line sets, insulation and ground materials under Air Conditioning. */
export const INSTALLATION_MATRIX: PartsCategory[] = PARTS_MATRIX.map((c) =>
  c.category === "Air Conditioning" ? { ...c, parts: c.parts.map((p) => INSTALL_AC_SWAPS[p] || p) } : c);

export const defaultMatrix = (kind: EstimateKind) => (kind === "installation" ? INSTALLATION_MATRIX : PARTS_MATRIX);

export interface PartOptionRow { id: string; kind: string; category: string; category_order: number; name: string; sort_order: number }
/** Saved rows grouped into columns, in the order staff set. */
export function groupPartOptions(rows: PartOptionRow[]): (PartsCategory & { order: number; rows: PartOptionRow[] })[] {
  const out: (PartsCategory & { order: number; rows: PartOptionRow[] })[] = [];
  [...rows].sort((a, b) => a.category_order - b.category_order || a.sort_order - b.sort_order || a.name.localeCompare(b.name)).forEach((r) => {
    let c = out.find((x) => x.category === r.category);
    if (!c) { c = { category: r.category, parts: [], order: r.category_order, rows: [] }; out.push(c); }
    c.parts.push(r.name); c.rows.push(r);
  });
  return out;
}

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
  if (/freon|r32|r454b|refrigerant|pad|bracket|brick|filter|bulb|line set|insulation|gravel|stone|sand/.test(p)) return [];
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
