import { asObject } from "./productForms";
import type { TablesUpdate } from "@/integrations/supabase/types";

export interface BulkCategory { id: string; name: string; parent_id: string | null }
export interface BulkVendor { id: string; vendor_name: string; state: string | null }
export interface BulkAssignment {
  company?: string;
  category?: string | null;
  vendorState?: string | null;
  vendor?: BulkVendor | null;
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
  if (assignment.vendorState !== undefined || assignment.vendor !== undefined) {
    const specs = { ...asObject(specifications) };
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