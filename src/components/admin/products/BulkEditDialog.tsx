import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FileManagerPicker } from "@/components/admin/filemanager/FileManagerPicker";
import { useToast } from "@/hooks/use-toast";
import { useAdminLog } from "@/hooks/useAdminLog";
import { generatedProductName } from "@/lib/productForms";
import { bulkCategoryPath, bulkVendorOptions, productBulkAssignmentPatch } from "@/lib/productBulkEdit";
import { Loader2, Plus, X } from "lucide-react";

const WARRANTY_OPTIONS = ["1 Year", "5 Year", "10 Year", "5 Years Non Registered", "10 Years When Registered", "Lifetime"];
const US_STATE_CODES = "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" ");
const STATUS_OPTIONS = [
  { value: "active_showing", label: "Item Active (Showing)" },
  { value: "active_not_showing", label: "Item Active (Not Showing)" },
  { value: "discontinued_showing", label: "Item Discontinued (Showing)" },
  { value: "deactivated", label: "Deactivated (Not Showing)" },
];
type Key = "company" | "category" | "vendorState" | "vendor" | "image" | "parts" | "labor" | "bullets" | "desc" | "status" | "name";

function Row({ on, toggle, k, label, children }: { on: Record<Key, boolean>; toggle: (k: Key) => void; k: Key; label: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-md border px-2.5 py-1.5 space-y-2">
      <label className="flex items-center gap-2 font-medium cursor-pointer"><Checkbox aria-label={`Change ${label}`} checked={on[k]} onCheckedChange={() => toggle(k)} />{label}</label>
      {on[k] && children}
    </div>
  );
}

interface Props { open: boolean; onOpenChange: (o: boolean) => void; products: any[]; onApplied: () => void }

export default function BulkEditDialog({ open, onOpenChange, products, onApplied }: Props) {
  const { toast } = useToast();
  const { logAction } = useAdminLog();
  const client = useQueryClient();
  const [on, setOn] = useState<Record<Key, boolean>>({ company: false, category: false, vendorState: false, vendor: false, image: false, parts: false, labor: false, bullets: false, desc: false, status: false, name: false });
  const [company, setCompany] = useState("");
  const [category, setCategory] = useState("");
  const [vendorFilter, setVendorFilter] = useState("all");
  const [states, setStates] = useState<string[]>([]);
  const [supplierIds, setSupplierIds] = useState<string[]>([]);
  const [supplierMode, setSupplierMode] = useState<"add" | "remove">("add");
  const toggleIn = (list: string[], v: string) => list.includes(v) ? list.filter(x => x !== v) : [...list, v];
  const companiesQuery = useQuery({ queryKey: ["products-companies"], enabled: open, staleTime: 30_000, queryFn: async () => {
    const { data, error } = await supabase.from("companies").select("id,name").eq("is_active", true).order("name"); if (error) throw error; return data || [];
  } });
  const categoriesQuery = useQuery({ queryKey: ["product-categories"], enabled: open, staleTime: 30_000, queryFn: async () => {
    const { data, error } = await supabase.from("product_categories").select("id,parent_id,name,level,display_order").eq("is_active", true).order("display_order"); if (error) throw error; return data || [];
  } });
  const vendorsQuery = useQuery({ queryKey: ["form-maker-vendors"], enabled: open, staleTime: 30_000, queryFn: async () => {
    const { data, error } = await supabase.from("vendors").select("id,vendor_name,state").order("vendor_name"); if (error) throw error; return data || [];
  } });
  const categories = categoriesQuery.data || [];
  const vendors = vendorsQuery.data || [];
  const stateOptions = [...new Set([...US_STATE_CODES, ...vendors.map(v => (v.state || "").trim().toUpperCase()).filter(Boolean)])].sort();
  const filteredVendors = bulkVendorOptions(vendors, vendorFilter);
  const optionsLoading = companiesQuery.isLoading || categoriesQuery.isLoading || vendorsQuery.isLoading;
  const optionsError = companiesQuery.error || categoriesQuery.error || vendorsQuery.error;
  const [imageMode, setImageMode] = useState<"replace" | "remove">("replace");
  const [image, setImage] = useState("");
  const [picker, setPicker] = useState(false);
  const [parts, setParts] = useState("");
  const [labor, setLabor] = useState("");
  const [bullets, setBullets] = useState<string[]>([""]);
  const [desc, setDesc] = useState("");
  const [status, setStatus] = useState("active_showing");
  const [saving, setSaving] = useState(false);
  const toggle = (k: Key) => setOn(p => ({ ...p, [k]: !p[k] }));
  const anyOn = Object.values(on).some(Boolean);
  const invalidAssignment = (on.company && !company) || (on.category && !category) || (on.vendor && supplierIds.length === 0);

  const apply = async () => {
    if (!anyOn || invalidAssignment || saving || optionsLoading || optionsError) return;
    setSaving(true);
    let failed = 0;
    for (const p of products) {
      // Read the latest specifications so a bulk vendor change cannot erase a recent form edit.
      let specifications = p.specifications;
      if (on.vendorState || on.vendor) {
        const { data, error } = await supabase.from("products").select("specifications").eq("id", p.id).single();
        if (error) { failed++; continue; }
        specifications = data.specifications;
      }
      const patch: Record<string, unknown> = productBulkAssignmentPatch(specifications, {
        ...(on.company ? { company } : {}),
        ...(on.category ? { category: category === "__clear" ? null : category } : {}),
        ...(on.vendorState ? { vendorStates: states } : {}),
        ...(on.vendor ? { suppliers: { mode: supplierMode, vendors: vendors.filter(v => supplierIds.includes(v.id)) } } : {}),
      }, categories);
      if (on.image) {
        const rest = Array.isArray(p.spot_images) ? (p.spot_images as string[]).slice(1) : [];
        patch.spot_images = imageMode === "remove" ? [] : image ? [image, ...rest] : p.spot_images;
      }
      if (on.parts) patch.parts_warranty = parts;
      if (on.labor) patch.labor_warranty = labor;
      if (on.bullets) patch.bullet_points = bullets.map(b => b.trim()).filter(Boolean);
      if (on.desc) patch.spot_text = desc;
      if (on.status) patch.status = status;
      if (on.name) {
        const sp = p.specifications && typeof p.specifications === "object" ? p.specifications : {};
        const name = generatedProductName(p.spec_type || p.category || "", { ...sp, afue: p.afue, brand_name: p.brand_name, model_number: p.model_number, stages: p.stages, poise: p.poise, location_type: sp.location_type, refrigerant_type: p.refrigerant_type, tons_btu: p.tons_btu, seer_rating: p.seer_rating });
        if (name) patch.product_name = name;
      }
      const { error } = await supabase.from("products").update(patch as any).eq("id", p.id).select("id").single();
      if (error) failed++; else await logAction("update", "product", p.id, { bulk_edit: Object.keys(patch).join(", ") });
    }
    await client.invalidateQueries({ queryKey: ["form-product"] });
    await client.invalidateQueries({ queryKey: ["type-products"] });
    setSaving(false);
    toast({ title: failed ? "Some products failed" : "Bulk edit saved", description: `${products.length - failed} updated${failed ? `, ${failed} failed` : ""}`, variant: failed ? "destructive" : undefined });
    onApplied(); onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={o => { if (!saving) onOpenChange(o); }}>
      <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto compact-form p-4 gap-2">
        <DialogHeader><DialogTitle>Bulk Edit {products.length} Selected Products</DialogTitle></DialogHeader>
        <p className="text-sm text-muted-foreground">Check each item you want to change. Unchecked items stay as they are.</p>
        {optionsError && <p role="alert" className="text-sm text-destructive">Unable to load product choices. <Button variant="link" size="sm" onClick={() => { companiesQuery.refetch(); categoriesQuery.refetch(); vendorsQuery.refetch(); }}>Retry</Button></p>}
        <fieldset disabled={saving} className="min-w-0">
        <div className="grid md:grid-cols-2 gap-x-4 gap-y-2">
          <Row on={on} toggle={toggle} k="company" label="Company *">
            <Select value={company} onValueChange={setCompany}><SelectTrigger aria-label="Bulk company" disabled={companiesQuery.isLoading}><SelectValue placeholder="Select company" /></SelectTrigger><SelectContent>{companiesQuery.data?.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select>
          </Row>
          <Row on={on} toggle={toggle} k="category" label="Product Filter Category">
            <Select value={category} onValueChange={setCategory}><SelectTrigger aria-label="Bulk category" disabled={categoriesQuery.isLoading}><SelectValue placeholder="Select category" /></SelectTrigger><SelectContent><SelectItem value="__clear">Clear category</SelectItem>{categories.map(c => <SelectItem key={c.id} value={c.id}>{bulkCategoryPath(c.id, categories)}</SelectItem>)}</SelectContent></Select>
          </Row>
          <Row on={on} toggle={toggle} k="vendorState" label="Vendor State">
            <div className="flex gap-2 mb-1"><Button type="button" size="sm" variant="outline" onClick={() => setStates([...US_STATE_CODES])}>All 50 + DC</Button><Button type="button" size="sm" variant="outline" onClick={() => setStates([])}>None</Button><span className="text-xs text-muted-foreground self-center">{states.length} checked{states.length === 0 ? " (clears state)" : ""}</span></div>
            <div className="grid grid-cols-6 sm:grid-cols-9 gap-1 max-h-32 overflow-y-auto border rounded p-1" aria-label="Vendor states">
              {US_STATE_CODES.map(s => <label key={s} className="flex items-center gap-1 text-xs"><Checkbox aria-label={`State ${s}`} checked={states.includes(s)} onCheckedChange={() => { setStates(l => toggleIn(l, s)); }} />{s}</label>)}
            </div>
          </Row>
          <Row on={on} toggle={toggle} k="vendor" label="Vendor / Supplier">
            <div className="grid sm:grid-cols-2 gap-2 mb-1">
              <Select value={supplierMode} onValueChange={v => setSupplierMode(v as "add" | "remove")}><SelectTrigger aria-label="Supplier action"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="add">Add checked suppliers</SelectItem><SelectItem value="remove">Remove checked suppliers</SelectItem></SelectContent></Select>
              <Select value={vendorFilter} onValueChange={setVendorFilter}><SelectTrigger aria-label="Filter vendors by state"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All states</SelectItem>{stateOptions.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select>
            </div>
            <div className="max-h-40 overflow-y-auto border rounded p-1 space-y-0.5" aria-label="Vendor suppliers">
              {filteredVendors.map(v => {
                const prices = products.map(p => { const c = (Array.isArray((p.specifications as any)?.vendor_costs) ? (p.specifications as any).vendor_costs : []).find((x: any) => String(x?.supplier_name || "").trim().toLowerCase() === v.vendor_name.trim().toLowerCase()); return c?.our_cost; }).filter((x: any) => x !== null && x !== undefined && x !== "").map(Number);
                const price = prices.length === 0 ? "No price yet" : Math.min(...prices) === Math.max(...prices) ? `$${prices[0].toFixed(2)}` : `$${Math.min(...prices).toFixed(2)} – $${Math.max(...prices).toFixed(2)}`;
                return <label key={v.id} className="flex items-center gap-2 text-xs"><Checkbox aria-label={`Supplier ${v.vendor_name}`} checked={supplierIds.includes(v.id)} onCheckedChange={() => setSupplierIds(l => toggleIn(l, v.id))} /><span className="flex-1">{v.vendor_name}{v.state ? ` (${v.state})` : ""}</span><span className="text-muted-foreground">{price}</span></label>;
              })}
              {filteredVendors.length === 0 && <p className="text-xs text-muted-foreground">No suppliers for this state.</p>}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">Prices shown are each supplier's Our Cost on the selected products. Existing prices are kept; set new prices on each product's Suppliers &amp; Pricing.</p>
          </Row>
          <Row on={on} toggle={toggle} k="image" label="Edit Image of Selected">
            <div className="flex flex-wrap items-center gap-3">
              <Select value={imageMode} onValueChange={v => setImageMode(v as any)}>
                <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="replace">Set main image</SelectItem><SelectItem value="remove">Remove all images</SelectItem></SelectContent>
              </Select>
              {imageMode === "replace" && <>
                {image && <img src={image} alt="" className="h-14 w-14 rounded object-cover border" />}
                <Button type="button" variant="outline" onClick={() => setPicker(true)}>Choose New Image from Library</Button>
              </>}
            </div>
          </Row>
          <Row on={on} toggle={toggle} k="parts" label="Manufacturer's Parts Warranty">
            <Select value={parts} onValueChange={setParts}><SelectTrigger><SelectValue placeholder="Select warranty" /></SelectTrigger>
              <SelectContent>{WARRANTY_OPTIONS.map(w => <SelectItem key={w} value={w}>{w}</SelectItem>)}</SelectContent></Select>
          </Row>
          <Row on={on} toggle={toggle} k="labor" label="Labor Warranty">
            <Select value={labor} onValueChange={setLabor}><SelectTrigger><SelectValue placeholder="Select warranty" /></SelectTrigger>
              <SelectContent>{WARRANTY_OPTIONS.map(w => <SelectItem key={w} value={w}>{w}</SelectItem>)}</SelectContent></Select>
          </Row>
          <Row on={on} toggle={toggle} k="bullets" label="Edit Bullet Points of All Selected (replaces existing)">
            {bullets.map((b, i) => (
              <div key={i} className="flex gap-2">
                <Input value={b} onChange={e => setBullets(bs => bs.map((x, j) => j === i ? e.target.value : x))} placeholder={`Bullet ${i + 1}`} />
                <Button type="button" size="icon" variant="ghost" onClick={() => setBullets(bs => bs.length > 1 ? bs.filter((_, j) => j !== i) : [""])}><X className="h-4 w-4" /></Button>
              </div>
            ))}
            <Button type="button" size="sm" variant="outline" onClick={() => setBullets(bs => [...bs, ""])}><Plus className="h-4 w-4 mr-1" />Add Another</Button>
          </Row>
          <Row on={on} toggle={toggle} k="desc" label="Product Summary / Short Description">
            <Textarea rows={4} value={desc} onChange={e => setDesc(e.target.value)} placeholder="Short description or promotional text" />
          </Row>
          <Row on={on} toggle={toggle} k="status" label="Item Status">
            <Select value={status} onValueChange={setStatus}><SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{STATUS_OPTIONS.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent></Select>
          </Row>
          <Row on={on} toggle={toggle} k="name" label="Regenerate Product Names">
            <p className="text-sm text-muted-foreground">Furnaces use: AFUE% Brand Model Location Stages Poise Furnace (e.g. "96% Goodman GR9S960403AN Residential Single Stage Up-Flow Furnace").</p>
          </Row>
        </div>
        </fieldset>
        <DialogFooter>
          <Button variant="outline" disabled={saving} onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={!anyOn || saving || invalidAssignment || optionsLoading || !!optionsError || (on.image && imageMode === "replace" && !image)} onClick={apply}>
            {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Submit
          </Button>
        </DialogFooter>
        <FileManagerPicker open={picker} onOpenChange={setPicker} accept="image/*" title="Choose Product Image" onSelect={url => { setImage(url); setPicker(false); }} />
      </DialogContent>
    </Dialog>
  );
}
