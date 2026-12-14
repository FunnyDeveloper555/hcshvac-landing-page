import { describe, expect, it } from "vitest";
import { serviceReceiptProblems, serviceReceiptTotals } from "../src/lib/fieldServiceReceipt";
import type { InstallationReceipt } from "../src/lib/installationReceipt";
const receipt = (): InstallationReceipt => ({ customer: { name: "Test Customer" }, data: { install_date: "2026-12-14", paid: 7450, payment_method: "Discover / Visa" }, items: [{ id: "1", quantity: 1, name: "Service", model: "", type: "", description: "", unit_price: 14900 }], units: [] });
describe("field service receipt", () => {
  it("matches the template's paid amount and balance", () => {
    expect(serviceReceiptTotals(receipt())).toEqual({ subtotal: 14900, tax: 0, total: 14900, paid: 7450, balance: 7450 });
  });
  it("calculates tax and fractional payment in cents", () => {
    const r = receipt(); r.items[0].unit_price = 466.67; r.items[0].quantity = 3; r.data.tax = 10.25; r.data.paid = 200.10;
    expect(serviceReceiptTotals(r)).toEqual({ subtotal: 1400.01, tax: 10.25, total: 1410.26, paid: 200.10, balance: 1210.16 });
  });
  it("requires service details rather than installation units", () => {
    expect(serviceReceiptProblems({ customer: {}, data: {}, items: [], units: [] })).toEqual(["Add the customer's name", "Add the service date", "Add a service item"]);
    expect(serviceReceiptProblems(receipt())).toEqual([]);
  });
  it("rejects invalid paid amounts", () => {
    const r = receipt(); r.data.paid = -1;
    expect(serviceReceiptProblems(r)).toContain("Paid amount cannot be negative");
    r.data.paid = Number.NaN;
    expect(serviceReceiptProblems(r)).toContain("Paid amount cannot be negative");
  });
  it("requires the method only when recording a payment", () => {
    const r = receipt(); r.data.payment_method = "";
    expect(serviceReceiptProblems(r)).toContain("Add the payment method for the recorded payment");
    r.data.paid = 0; expect(serviceReceiptProblems(r)).toEqual([]);
  });
  it("retains an overpayment as a credit balance", () => {
    const r = receipt(); r.data.paid = 15000;
    expect(serviceReceiptTotals(r).balance).toBe(-100);
  });
});
