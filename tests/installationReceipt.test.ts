import { describe, expect, it } from "vitest";
import { receiptLineTotal, receiptProblems, receiptTotals, safeWarrantyUrl } from "../src/lib/installationReceipt";

const item = { id: "1", name: "Bryant Furnace", model: "987MA48080V21", type: "Gas Furnace", description: "", quantity: 1, unit_price: 8200 };
describe("installation receipt", () => {
  it("calculates the template's three installed items", () => {
    expect(receiptTotals([item, { ...item, id: "2", unit_price: 5800 }, { ...item, id: "3", unit_price: 900 }])).toEqual({ subtotal: 14900, tax: 0, total: 14900 });
  });
  it("rounds each line to cents before adding tax", () => {
    expect(receiptLineTotal({ ...item, quantity: 3, unit_price: 466.67 })).toBe(1400.01);
    expect(receiptTotals([{ ...item, quantity: 3, unit_price: 466.67 }], 10.25).total).toBe(1410.26);
  });
  it("requires a customer, installation date and item before completion", () => {
    expect(receiptProblems({ customer: {}, data: {}, items: [], units: [] })).toEqual(["Add the customer's name", "Add the installation date", "Add an installed item"]);
    expect(receiptProblems({ customer: { name: "Ethan Meadows" }, data: { install_date: "2026-12-11" }, items: [item], units: [] })).toEqual([]);
  });
  it("rejects invalid quantities and negative charges", () => {
    expect(receiptProblems({ customer: { name: "Ethan" }, data: { install_date: "2026-12-11", tax: -1 }, items: [{ ...item, quantity: 0, unit_price: -1 }], units: [] })).toEqual(["Item 1: quantity must be greater than zero", "Item 1: unit price cannot be negative", "Tax cannot be negative"]);
  });
  it("allows only website links for warranty registration", () => {
    expect(safeWarrantyUrl("www.bryant.com/register")).toBe("https://www.bryant.com/register");
    expect(safeWarrantyUrl("javascript:alert(1)")).toBeNull();
    expect(safeWarrantyUrl("https://user:password@example.com")).toBeNull();
  });
});