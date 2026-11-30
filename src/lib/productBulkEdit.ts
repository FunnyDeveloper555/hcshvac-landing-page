import { asObject } from "./productForms";
import type { TablesUpdate } from "@/integrations/supabase/types";

export interface BulkCategory { id: string; name: string; parent_id: string | null }
export interface BulkVendor { id: string; vendor_name: string; state: string | null }
export interface BulkAssignment {
  company?: string;
  category?: string | null;
  vendorState?: string | null;
  vendor?: BulkVendor | null;
  /** Checked states; replaces the product's state list. Empty clears it. */
  vendorStates?: string[];
  /** Checked suppliers added to (or removed from) Suppliers & Pricing; existing prices stay. */
  suppliers?: { mode: "add" | "remove"; vendors: BulkVendor[] };
}

export function bulkCategoryPath(id: string, categories: BulkCategory[], separator = " / "): string {
  const names: string[] = [];
  const visited = new Set<string>();
  let current = categories.find(c => c.id === id);
  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    names.unshift(current.name);
    const parentId = current.parent_id;
    current = categories.find(c => c.id === parentId);
  }
  return names.join(separator);
}

export function bulkVendorOptions(vendors: BulkVendor[], state: string): BulkVendor[] {
  return vendors.filter(v => !state || state === "all" || (v.state || "").trim().toUpperCase() === state);
}

/** Omitted assignment keys never overwrite existing catalog data. */
export function productBulkAssignmentPatch(specifications: unknown, assignment: BulkAssignment, categories: BulkCategory[]): TablesUpdate<"products"> {
  const patch: TablesUpdate<"products"> = {};
  if (assignment.company !== undefined) patch.company_id = assignment.company;
  if (assignment.category !== undefined) {
    patch.category_id = assignment.category;
    patch.category = assignment.category ? bulkCategoryPath(assignment.category, categories, " - ") : null;
  }
  if (assignment.vendorState !== undefined || assignment.vendor !== undefined || assignment.vendorStates !== undefined || assignment.suppliers !== undefined) {
    const specs = { ...asObject(specifications) };
    if (assignment.vendorStates !== undefined) {
      const states = [...new Set(assignment.vendorStates.map(s => s.trim().toUpperCase()).filter(Boolean))].sort();
      specs.vendor_states = states;
      specs.vendor_state = states.join(", ");
    }
    if (assignment.suppliers !== undefined) {
      const costs = (Array.isArray(specs.vendor_costs) ? specs.vendor_costs : []).map(c => ({ ...asObject(c) }));
      const key = (n: unknown) => String(n || "").trim().toLowerCase();
      const picked = new Set(assignment.suppliers.vendors.map(v => key(v.vendor_name)));
      let next = costs;
      if (assignment.suppliers.mode === "remove") next = costs.filter(c => !picked.has(key(c.supplier_name)));
      else for (const v of assignment.suppliers.vendors) {
        if (!costs.some(c => key(c.supplier_name) === key(v.vendor_name))) next.push({ supplier_name: v.vendor_name, vendor_id: v.id, our_cost: null });
      }
      specs.vendor_costs = next;
      specs.vendor = String(next[0]?.supplier_name || "");
      specs.vendor_id = String(next[0]?.vendor_id || (next[0] ? specs.vendor_id || "" : ""));
      specs.our_cost = next[0]?.our_cost ?? null;
    }
    if (assignment.vendorState !== undefined) specs.vendor_state = assignment.vendorState || "";
    if (assignment.vendor !== undefined) {
      specs.vendor = assignment.vendor?.vendor_name || "";
      specs.vendor_id = assignment.vendor?.id || "";
    }
    // Vendor costs and all other custom/hidden attributes intentionally remain unchanged.
    patch.specifications = specs as TablesUpdate<"products">["specifications"];
  }
  return patch;
}