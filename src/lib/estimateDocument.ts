import { EstimateLine, estimateTotals, legacyEstimateLines, lineTotal, packageProducts } from "@/lib/bundles";
import { monthlyPayment } from "@/lib/bundleMath";
import { PUBLIC_SPECS } from "@/lib/bestComfortProducts";
import { formatAfue } from "@/lib/productSpecs";
import { customerSnapshot } from "@/lib/installationAgreement";

// deno-lint-ignore no-explicit-any
type Any = any;
export interface SpecRow { label: string; value: string }
export interface EquipmentCard { key: string; name: string; part: string; image: string | null; badge: string; qty: number; keySpecs: SpecRow[]; specs: SpecRow[]; warranty: string }
export interface FinanceCard { name: string; term: string; apr: number; monthly: number }

const WARRANTY_KEYS = ["manufacturer_warranty", "parts_warranty", "labor_warranty"];
const text = (v: unknown): string =>
  (Array.isArray(v) ? v.map(text).filter(Boolean).join(", ") : v === true ? "Yes" : v === false || v == null ? "" : String(v))
    .trim().replace(/,+$/, "");
const shown = (v: string) => !!v && !/^n\/?a$/i.test(v);

/** Deposit shown on the form: the amount staff typed, otherwise half the total as in the form template. */
export function estimateDeposit(total: number, deposit?: number | string | null): number {
  const typed = deposit === "" || deposit == null ? NaN : Number(deposit);
  const d = Number.isFinite(typed) && typed >= 0 ? Math.min(typed, total) : total / 2;
  return Math.round(d * 100) / 100;
}

/** One equipment card per product. Only the public spec whitelist is read, so costs and vendors never print. */
export function equipmentCard(p: Any, qty = 1, key = ""): EquipmentCard {
  const sp: Record<string, unknown> = p?.specifications && typeof p.specifications === "object" ? p.specifications : {};
  const val = (k: string) => (k === "afue" ? formatAfue(text(sp[k])) : text(sp[k]));
  const rows = PUBLIC_SPECS.filter(([k]) => !WARRANTY_KEYS.includes(k)).map(([k, label]) => ({ label, value: val(k) })).filter((r) => shown(r.value));
  const afue = val("afue");
  const images = Array.isArray(p?.spot_images) ? p.spot_images : [];
  return {
    key: key || String(p?.id || p?.product_name || ""),
    name: p?.product_name || "",
    part: p?.model_number || "",
    image: typeof images[0] === "string" && images[0] ? images[0] : null,
    badge: shown(afue) ? `${afue} AFUE` : text(p?.spec_type || p?.category),
    qty,
    keySpecs: rows.slice(0, 4),
    specs: rows.slice(4),
    warranty: WARRANTY_KEYS.map(val).filter(shown).join(", "),
  };
}

/** Everything the printable Estimate Form shows, built from a saved estimate's snapshot. */
export function estimateDocModel(data: Record<string, Any> | null | undefined) {
  const d = data || {};
  const lines: EstimateLine[] = legacyEstimateLines(d);
  const totals = estimateTotals(lines, Number(d.discount || 0));
  const fin = (amount: number, plans: Any[] | undefined): FinanceCard[] => (Array.isArray(plans) ? plans : []).map((p) => ({
    name: p.label || `${p.months} months`, term: `${p.months} months`, apr: Number(p.apr || 0), monthly: monthlyPayment(amount, Number(p.apr || 0), Number(p.months || 0)),
  }));
  const equipment: EquipmentCard[] = lines.flatMap((l) => {
    const products = l.items && l.package ? packageProducts(l.items, l.package) : l.product ? [l.product] : [];
    return products.map((p: Any, i: number) => equipmentCard(p, l.type === "product" ? l.qty || 1 : 1, `${l.id}-${i}`));
  });
  return {
    customer: customerSnapshot(d.customer),
    equipment,
    items: lines.map((l) => ({ id: l.id, title: l.title, description: l.description || "", qty: l.qty || 1, total: lineTotal(l), finance: fin(lineTotal(l), l.finance) })),
    totals: { subtotal: totals.subtotal, discount: totals.discount, total: totals.total },
    deposit: estimateDeposit(totals.total, d.deposit),
    financing: fin(totals.total, d.totalFinance),
    warrantyText: String(d.warrantyText || "").trim(),
  };
}
export type EstimateDocModel = ReturnType<typeof estimateDocModel>;
