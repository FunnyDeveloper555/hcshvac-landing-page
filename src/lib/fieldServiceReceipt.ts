import { InstallationReceipt, receiptProblems, receiptTotals } from "./installationReceipt";

/** Payments are recorded by staff, not charged by this form. */
export function serviceReceiptTotals(r: InstallationReceipt) {
  const totals = receiptTotals(r.items, r.data.tax);
  const paid = Math.round(((r.data.paid ?? 0) + Number.EPSILON) * 100) / 100;
  return { ...totals, paid, balance: Math.round((totals.total - paid) * 100) / 100 };
}
export function serviceReceiptProblems(r: InstallationReceipt) {
  const problems = receiptProblems({ ...r, units: [] }).map((p) => p === "Add the installation date" ? "Add the service date" : p === "Add an installed item" ? "Add a service item" : p);
  if (!Number.isFinite(r.data.paid ?? 0) || (r.data.paid ?? 0) < 0) problems.push("Paid amount cannot be negative");
  if ((r.data.paid ?? 0) > 0 && !r.data.payment_method?.trim()) problems.push("Add the payment method for the recorded payment");
  return problems;
}
