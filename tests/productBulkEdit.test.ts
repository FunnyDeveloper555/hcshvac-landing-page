import { expect, test } from "bun:test";
import { bulkCategoryPath, bulkVendorOptions, productBulkAssignmentPatch } from "../src/lib/productBulkEdit";

const categories = [{ id: "root", name: "HVAC Equipment Residential", parent_id: null }, { id: "furnace", name: "Furnace Only", parent_id: "root" }];
const vendors = [{ id: "il-vendor", vendor_name: "Illinois Supplier", state: "il" }, { id: "wi-vendor", vendor_name: "Wisconsin Supplier", state: "WI" }];

test("bulk Company writes only company_id when other controls are unchecked", () => {
  expect(productBulkAssignmentPatch({ vendor: "Previous", our_cost: 1200 }, { company: "selected-company" }, categories)).toEqual({ company_id: "selected-company" });
});
test("bulk Product Filter Category saves its ID and full catalog hierarchy", () => {
  expect(productBulkAssignmentPatch({}, { category: "furnace" }, categories)).toEqual({ category_id: "furnace", category: "HVAC Equipment Residential - Furnace Only" });
  expect(bulkCategoryPath("furnace", categories)).toBe("HVAC Equipment Residential / Furnace Only");
});
test("bulk Vendor State saves the state without replacing the vendor or private cost", () => {
  expect(productBulkAssignmentPatch({ vendor: "Previous", our_cost: 1200, custom: "keep" }, { vendorState: "IL" }, categories)).toEqual({ specifications: { vendor: "Previous", vendor_state: "IL", our_cost: 1200, custom: "keep" } });
});
test("bulk Vendor/Supplier assigns the selected vendor without changing unchecked state or costs", () => {
  expect(productBulkAssignmentPatch({ vendor_state: "WI", vendor_costs: [{ supplier_name: "Previous", our_cost: 1200 }] }, { vendor: vendors[0] }, categories)).toEqual({ specifications: { vendor: "Illinois Supplier", vendor_id: "il-vendor", vendor_state: "WI", vendor_costs: [{ supplier_name: "Previous", our_cost: 1200 }] } });
});
test("Vendor State filters supplier choices and All includes both states", () => {
  expect(bulkVendorOptions(vendors, "IL")).toEqual([vendors[0]]);
  expect(bulkVendorOptions(vendors, "all")).toEqual(vendors);
});
test("clearing category, state or vendor is explicit and null specifications are safe", () => {
  expect(productBulkAssignmentPatch(null, { category: null, vendorState: null, vendor: null }, categories)).toEqual({ category_id: null, category: null, specifications: { vendor_state: "", vendor: "", vendor_id: "" } });
  expect(productBulkAssignmentPatch(null, {}, categories)).toEqual({});
});test("bulk Vendor State saves every checked state", () => {
  expect(productBulkAssignmentPatch({ keep: 1 }, { vendorStates: ["wi", "IL", "IL"] }, categories)).toEqual({ specifications: { keep: 1, vendor_states: ["IL", "WI"], vendor_state: "IL, WI" } });
});
test("adding checked suppliers keeps existing supplier prices", () => {
  const patch = productBulkAssignmentPatch({ vendor_costs: [{ supplier_name: "Illinois Supplier", our_cost: 900 }] }, { suppliers: { mode: "add", vendors } }, categories);
  expect((patch.specifications as any).vendor_costs).toEqual([{ supplier_name: "Illinois Supplier", our_cost: 900 }, { supplier_name: "Wisconsin Supplier", vendor_id: "wi-vendor", our_cost: null }]);
  expect((patch.specifications as any).our_cost).toBe(900);
});
test("removing checked suppliers leaves the others and their prices", () => {
  const patch = productBulkAssignmentPatch({ vendor_costs: [{ supplier_name: "Illinois Supplier", our_cost: 900 }, { supplier_name: "Other", our_cost: 700 }] }, { suppliers: { mode: "remove", vendors: [vendors[0]] } }, categories);
  expect((patch.specifications as any).vendor_costs).toEqual([{ supplier_name: "Other", our_cost: 700 }]);
});
