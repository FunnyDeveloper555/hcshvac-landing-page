// New Installation Agreement: shared shapes, option lists and the rules that turn an
// agreement into its installation appointment. Used by the admin form, the customer
// signing page and the printed document.

export interface AgreementPerson { id: string; name: string; email?: string | null; phone?: string | null }
export interface AgreementManufacturer { name: string; warranty_url?: string | null }

export const DEFAULT_GUIDELINES = {
  coverage: "All new Furnace, Air Conditioner and Coil installations are accompanied by a 10 Year parts and 10 Year Labor warranty, conditional to the following terms.",
  maintenance: "Warranties: Requires annual “Cleaning and Inspection”. Records of the performed service must be kept during the warranty duration.",
  exclusions: "Warranty is Voided: Water or Flood Damage, Fire non-related to the equipment, Negligence/Neglect, Misuse, Direct or Non Direct Physical Damage, or Power Surge Non-Related to the equipment, Removal or Physical Changes made to the equipment by any other company or person.",
  cancellation: "Equipment is custom to each location serviced. Equipment is ordered immediately at time of contract signing. Cancellation of an installation requires a return of the equipment ordered back to the supplier location. There is a 20% restocking fee applied from the supplier on all equipment returned, plus delivery charges (generally $75.00) applied. This fee is assessed to the amount of this contract.",
  electronic_parts: "Electronic parts cannot be returned. Electronic parts can only be exchanged. Any electronic parts agreed upon for order are now property of the above named contract.",
};
export type AgreementGuidelines = typeof DEFAULT_GUIDELINES;
export function agreementGuidelines(a: Pick<InstallationAgreement, "status" | "guidelines">): AgreementGuidelines | null {
  if (!a.guidelines && a.status === "signed") return null;
  return { ...DEFAULT_GUIDELINES, ...a.guidelines };
}
export const agreementThankYou = (name?: string | null) =>
  `Thank you for Choosing ${/best comfort/i.test(name || "") ? "Best Comfort Heating and Cooling" : name || "our company"}, a service company of “Home Comfort Suppliers”.`;

export interface InstallationAgreement {
  id?: string;
  agreement_number?: string | null;
  company_id?: string | null;
  customer_id?: string | null;
  estimate_id?: string | null;
  estimate_number?: string | null;
  /** Generated when the agreement is created: this agreement is the bid. */
  bid_number?: string | null;
  service_call_number?: string | null;
  appointment_id?: string | null;
  customer_name: string;
  customer_phone?: string | null;
  customer_email?: string | null;
  customer_street?: string | null;
  customer_city_state_zip?: string | null;
  identifies_as?: string | null;
  start_date?: string | null;
  start_time?: string | null;
  expected_completion_date?: string | null;
  multiple_suppliers: boolean;
  installers: AgreementPerson[];
  needs: string[];
  we_will: string[];
  first_year: string[];
  manufacturers: AgreementManufacturer[];
  scope?: string | null;
  terms?: string | null;
  closing_statement?: string | null;
  guidelines?: AgreementGuidelines | null;
  rep_name?: string | null;
  status?: "draft" | "sent" | "signed";
  public_token?: string;
  sent_at?: string | null;
  signed_at?: string | null;
  signed_name?: string | null;
  created_at?: string;
  updated_at?: string;
}

export const IDENTIFIES_AS = [
  "Property Owner",
  "Contractor",
  "Power of Attorney",
  "Authorized to Make Physical Changes to the Location Stated Above",
];

export const DEFAULT_NEEDS = [
  "Clear the work area",
  "Clear a path to the equipment",
  "Equipment may be placed in the driveway",
  "Driveway access for the installation truck",
  "Adult (18+) on site during the installation",
  "Pets secured during the installation",
  "Access to the electrical panel",
  "Old equipment hauled away",
];

/** What the company commits to on every installation; ticked by default, staff can untick. */
export const DEFAULT_WE_WILL = [
  "Haul Away All Existing Equipment",
  "Assist you in registering your New Equipment with the Manufacturer",
  "Walk through each item and provide you with a full functionality introduction",
  "Gas Leak Check each connection",
  "Carbon Monoxide Check each section",
  "Seal all Internal to External Openings",
];

/** First-year follow-up included with the installation; ticked by default, staff can untick. */
export const DEFAULT_FIRST_YEAR = [
  "No Charge First Revisit Maintenance Service",
  "Recheck all Gas Connections",
  "Recheck all Carbon Monoxide Exhaust Connections",
  "Re-Inspect All Internal to External Openings made",
  "Reinspect the AC Pad for Level",
  "Recheck all Refrigerant Levels and Top off if needed",
  "Reinspect all Weld Connections made in the field application",
  "Inspect and report on the Comfort Accessories Needs and Current Conditions",
  "Check Amp Draw on all Motors &/or Pumps",
];

/** Date and time stamp shown on the form and printed on the agreement. */
export const formatStamp = (d?: string | null) =>
  d ? new Date(d).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }) : "";

export const INSTALL_VISIT_TYPE = "New Installation";

export const emptyAgreement = (): InstallationAgreement => ({
  customer_name: "", multiple_suppliers: false, installers: [], needs: [], manufacturers: [],
  we_will: [...DEFAULT_WE_WILL], first_year: [...DEFAULT_FIRST_YEAR],
  guidelines: { ...DEFAULT_GUIDELINES },
  identifies_as: IDENTIFIES_AS[0], status: "draft",
});

/** Template colours per company website (from the uploaded form set); primary_color is the fallback. */
const THEMES: Record<string, { brand: string; accent: string }> = {
  affordablehvacsservices: { brand: "#15803d", accent: "#ca8a04" },
  bestcomforthvac: { brand: "#0f766e", accent: "#e11d48" },
  bestcomforthvacchicago: { brand: "#18181b", accent: "#ef4444" },
  blueflameheatingcooling: { brand: "#1d4ed8", accent: "#38bdf8" },
  completeheatingcooling: { brand: "#334155", accent: "#f97316" },
  jerrysheatingcooling: { brand: "#0b2545", accent: "#c8102e" },
  pozitivehvac: { brand: "#047857", accent: "#06b6d4" },
  repairsboilers: { brand: "#991b1b", accent: "#d97706" },
  waterhotagain: { brand: "#0284c7", accent: "#ea580c" },
};
export const agreementTheme = (slug?: string | null, primary?: string | null) =>
  THEMES[slug || ""] || { brand: /^#[0-9a-f]{6}$/i.test(primary || "") ? primary! : "#0b2545", accent: "#c8102e" };

export const customerSnapshot = (c: any) => {
  // The installation address is the ship-to location; bill-to is the fallback.
  const k = c?.ship_to_address ? "ship_to" : "bill_to";
  const name = [c?.[`${k}_first_name`] || c?.bill_to_first_name, c?.[`${k}_last_name`] || c?.bill_to_last_name].filter(Boolean).join(" ")
    || c?.[`${k}_business_name`] || c?.bill_to_business_name || "";
  return {
    customer_id: c?.id || null,
    customer_name: name,
    customer_phone: c?.phone || null,
    customer_email: c?.email || null,
    customer_street: [c?.[`${k}_address`], c?.[`${k}_suite_number`]].filter(Boolean).join(" ") || null,
    customer_city_state_zip: [c?.[`${k}_city`], [c?.[`${k}_state`], c?.[`${k}_zip_code`]].filter(Boolean).join(" ")].filter(Boolean).join(", ") || null,
  };
};

/** Every product snapshot inside a saved estimate (single products and bundle slots). */
const estimateProducts = (data: any): any[] => {
  const out: any[] = [];
  const slot = (s: any) => { if (s?.product) out.push(s.product); (s?.comesWith || []).forEach((p: any) => p && out.push(p)); };
  for (const l of Array.isArray(data?.lines) ? data.lines : []) {
    if (l?.product) out.push(l.product);
    const it = l?.items;
    if (it) {
      [it.furnace, it.condenser, it.coil, it.wh40, it.wh50].forEach(slot);
      [...(it.comfort || []), ...(it.addons || [])].forEach((p: any) => p && out.push(p));
    }
  }
  return out;
};

/** Manufacturer names used in an estimate, without duplicates, in first-seen order. */
export function manufacturersFromEstimate(data: any): string[] {
  const seen = new Map<string, string>();
  for (const p of estimateProducts(data)) {
    const b = String(p?.brand || p?.brand_name || "").trim();
    if (b && !seen.has(b.toLowerCase())) seen.set(b.toLowerCase(), b);
  }
  return [...seen.values()];
}

export const scopeFromEstimate = (data: any): string =>
  (Array.isArray(data?.lines) ? data.lines : []).map((l: any) => [l?.qty > 1 ? `${l.qty} ×` : "", l?.title].filter(Boolean).join(" ")).filter(Boolean).join("\n");

/** What is still missing before the agreement can be sent to the customer. */
export function sendBlockers(a: InstallationAgreement): string[] {
  const m: string[] = [];
  if (!a.company_id) m.push("Choose the company");
  if (!a.customer_name.trim()) m.push("Select the customer");
  if (!a.customer_email?.trim()) m.push("The customer needs an email address");
  if (!a.start_date) m.push("Set the installation date");
  if (!a.start_time) m.push("Set the installation time");
  if (a.start_date && a.expected_completion_date && a.expected_completion_date < a.start_date) m.push("Expected completion cannot be before the start date");
  return m;
}

/** The appointment built from the agreement's tentative start; installers may still be empty. */
export function agreementAppointment(a: InstallationAgreement) {
  const notes = [
    `New Installation Agreement ${a.agreement_number || ""}`.trim(),
    a.bid_number ? `Bid ${a.bid_number}` : "",
    a.estimate_number ? `Estimate ${a.estimate_number}` : "",
    a.service_call_number ? `Service call ${a.service_call_number}` : "",
    a.expected_completion_date ? `Expected completion ${a.expected_completion_date}` : "",
    a.installers.length ? "" : "Installers not assigned yet",
  ].filter(Boolean).join(" · ");
  return {
    company_id: a.company_id || null,
    customer_name: a.customer_name,
    customer_email: a.customer_email || null,
    customer_phone: a.customer_phone || "",
    customer_address: [a.customer_street, a.customer_city_state_zip].filter(Boolean).join(", ") || null,
    scheduled_date: a.start_date as string,
    scheduled_time: a.start_time as string,
    visit_type: INSTALL_VISIT_TYPE,
    notes,
    assigned_team: a.installers.map((i) => ({ id: i.id, name: i.name, email: i.email || "", phone: i.phone || "" })),
    assigned_employee_id: a.installers[0]?.id || null,
  };
}

export const formatLongDate = (d?: string | null) =>
  d ? new Date(`${d.slice(0, 10)}T12:00:00`).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }) : "";
