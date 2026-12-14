import type { EstimateCustomer } from "@/lib/serviceEstimate";

export interface ReceiptItem {
  id: string; product_id?: string; quantity: number; name: string; model: string; type: string; description: string; unit_price: number;
}
export interface ReceiptUnit {
  id: string; installation_record_id?: string; brand: string; type: string; model: string; serial: string; warranty_url: string;
}
export interface ReceiptData { install_date?: string; technician?: string; tax?: number; warranty?: string; paid?: number; payment_method?: string }
export interface InstallationReceipt {
  id?: string; receipt_number?: string | null; company_id?: string | null; appointment_id?: string | null; customer_id?: string | null;
  customer: EstimateCustomer; data: ReceiptData; items: ReceiptItem[]; units: ReceiptUnit[]; internal_notes?: string | null;
  status?: string; completed_at?: string | null; created_at?: string; updated_at?: string;
}
const cents = (n: number) => Math.round((n + Number.EPSILON) * 100);
export const receiptLineTotal = (i: ReceiptItem) => cents(i.quantity * i.unit_price) / 100;
export function receiptTotals(items: ReceiptItem[], tax = 0) {
  const subtotalCents = items.reduce((sum, i) => sum + cents(i.quantity * i.unit_price), 0);
  const taxCents = cents(tax);
  return { subtotal: subtotalCents / 100, tax: taxCents / 100, total: (subtotalCents + taxCents) / 100 };
}
export const newReceiptItem = (): ReceiptItem => ({ id: crypto.randomUUID(), quantity: 1, name: "", model: "", type: "", description: "", unit_price: 0 });
export const newReceiptUnit = (): ReceiptUnit => ({ id: crypto.randomUUID(), brand: "", type: "", model: "", serial: "", warranty_url: "" });
export function safeWarrantyUrl(value: string) {
  if (!value.trim()) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(value.trim()) ? value.trim() : `https://${value.trim()}`);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password && url.hostname.includes(".") ? url.href : null;
  } catch { return null; }
}
export function receiptProblems(r: InstallationReceipt) {
  const out: string[] = [];
  if (!r.customer.name?.trim()) out.push("Add the customer's name");
  if (!r.data.install_date) out.push("Add the installation date");
  if (!r.items.length) out.push("Add an installed item");
  r.items.forEach((i, n) => {
    if (!i.name.trim()) out.push(`Item ${n + 1}: add the item name`);
    if (!Number.isFinite(i.quantity) || i.quantity <= 0) out.push(`Item ${n + 1}: quantity must be greater than zero`);
    if (!Number.isFinite(i.unit_price) || i.unit_price < 0) out.push(`Item ${n + 1}: unit price cannot be negative`);
  });
  if (!Number.isFinite(r.data.tax ?? 0) || (r.data.tax ?? 0) < 0) out.push("Tax cannot be negative");
  r.units.forEach((u, n) => { if (u.warranty_url.trim() && !safeWarrantyUrl(u.warranty_url)) out.push(`Unit ${n + 1}: enter a valid warranty website address`); });
  return out;
}
export const receiptMoney = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
export const receiptStamp = (v?: string | null) => v ? new Date(v).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }) : "";