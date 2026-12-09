import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ArrowLeft, Loader2, Plus, Send } from "lucide-react";
import { toast } from "sonner";
import {
  EstimateEquipment, EstimateLine, LineInternal, PartsCategory, SourcingPart, money, specFiltersFor, specSummary,
} from "@/lib/serviceEstimate";

interface VendorCost { vendor_id: string; name: string; cost: number | null; date?: string | null; sku?: string }

const asNum = (v: unknown) => { const n = Number(String(v ?? "").replace(/[$,\s]/g, "")); return Number.isFinite(n) && n > 0 ? n : null; };

/** Parts Filter: pick the part type, narrow it by its specifications, then add it to the estimate or ask vendors for price & availability. */
export default function PartsFilterDialog({
  open, onOpenChange, line, equipment, matrix, ensureSaved, onApply, onSent,
}: {
  /** The columns of part types to choose from. */
  matrix: PartsCategory[];
  open: boolean;
  onOpenChange: (o: boolean) => void;
  line: EstimateLine | null;
  equipment: EstimateEquipment;
  /** Saves the estimate first and returns its id. */
  ensureSaved: () => Promise<string | null>;
  onApply: (patch: Partial<EstimateLine>, internal?: LineInternal) => void;
  onSent: () => void;
}) {
  const [partType, setPartType] = useState("");
  const [other, setOther] = useState("");
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [f, setF] = useState({ item_name: "", brand: "", sku: "", mpn: "", description: "" });
  const [productId, setProductId] = useState<string | null>(null);
  const [costs, setCosts] = useState<VendorCost[]>([]);
  const [vendorIds, setVendorIds] = useState<string[]>([]);
  const [method, setMethod] = useState<"text" | "email" | "both">("text");
  const [includeCustomer, setIncludeCustomer] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!open || !line) return;
    setPartType(line.part_type || "");
    setOther(""); setPicked({}); setSearch(""); setProductId(line.product_id || null); setCosts([]); setVendorIds([]);
    setF({ item_name: line.name, brand: line.brand || "", sku: line.sku, mpn: "", description: line.description });
  }, [open, line?.id]);

  const filters = useMemo(() => specFiltersFor(partType), [partType]);
  const specs = specSummary(partType, picked);

  const { data: vendors = [] } = useQuery({
    queryKey: ["parts-filter-vendors"], enabled: open,
    queryFn: async () => (await supabase.from("vendors").select("id, vendor_name").order("vendor_name").limit(300)).data || [],
  });

  const term = search.trim().replace(/[%,()]/g, "");
  const { data: catalog = [], isFetching } = useQuery({
    queryKey: ["parts-filter-catalog", term], enabled: open && !!partType,
    queryFn: async () => {
      let q = supabase.from("products")
        .select("id, product_name, model_number, brand_name, selling_price, part_category, part_subcategory, invoice_line_description, specifications, price_updated_at")
        .eq("is_part", true).limit(200);
      if (term) q = q.or(`product_name.ilike.%${term}%,model_number.ilike.%${term}%`);
      return (await q).data || [];
    },
  });

  const matches = useMemo(() => {
    const base = partType.replace(/\(.*?\)/g, "").trim().toLowerCase();
    const wanted = Object.values(picked).map((v) => v.toLowerCase());
    return catalog.filter((p: any) => {
      const hay = `${p.product_name} ${p.part_category || ""} ${p.part_subcategory || ""} ${JSON.stringify(p.specifications || {})}`.toLowerCase();
      return (!base || hay.includes(base)) && wanted.every((w) => hay.includes(w));
    }).slice(0, 20);
  }, [catalog, partType, picked]);

  const choose = (p: any) => {
    const s = (p.specifications || {}) as Record<string, any>;
    const vc: VendorCost[] = (Array.isArray(s.vendor_costs) ? s.vendor_costs : []).filter((c: any) => c?.vendor_id).map((c: any) => ({
      vendor_id: c.vendor_id, name: c.supplier_name || "Vendor", cost: asNum(c.our_cost),
      date: p.price_updated_at ? new Date(p.price_updated_at).toLocaleDateString("en-US") : null, sku: s.vendor_sku_item_number,
    }));
    setProductId(p.id); setCosts(vc); setVendorIds(vc.map((c) => c.vendor_id));
    setF({ item_name: p.product_name, brand: p.brand_name || "", sku: s.vendor_sku_item_number || p.model_number || "", mpn: p.model_number || "", description: p.invoice_line_description || p.product_name });
  };

  const product: any = catalog.find((p: any) => p.id === productId);
  const description = () => f.description.trim() || [f.brand, partType, specs].filter(Boolean).join(" ");
  const patch = (): Partial<EstimateLine> => ({
    name: f.item_name.trim() || partType, sku: (f.sku || f.mpn).trim(), description: description(),
    part_type: partType, brand: f.brand.trim() || undefined, specs: specs || undefined, product_id: productId,
    ...(product?.selling_price ? { price: Number(product.selling_price) } : {}),
  });

  const add = () => {
    if (!f.item_name.trim() && !partType) return toast.error("Pick the part type or type the item name");
    const best = costs.filter((c) => c.cost).sort((a, b) => (a.cost! - b.cost!))[0];
    onApply(patch(), best ? { our_cost: best.cost, vendor: best.name, noted_at: new Date().toISOString() } : undefined);
    onOpenChange(false);
  };

  const send = async () => {
    if (!line) return;
    if (!f.item_name.trim() && !partType) return toast.error("Pick the part type or type the item name");
    if (!vendorIds.length) return toast.error("Tick at least one vendor");
    setSending(true);
    try {
      onApply(patch());
      const estimateId = await ensureSaved();
      if (!estimateId) return;
      const part: SourcingPart = {
        item_name: f.item_name.trim() || partType, brand: f.brand.trim() || undefined, sku: f.sku.trim() || undefined, mpn: f.mpn.trim() || undefined,
        specs: specs || undefined, part_type: partType || undefined, qty: line.qty || 1,
        applies_to: [equipment.model, equipment.description].filter(Boolean).join(" — ") || undefined,
      };
      const vendor_costs: Record<string, { cost: number; date?: string }> = {};
      costs.forEach((c) => { if (c.cost && vendorIds.includes(c.vendor_id)) vendor_costs[c.vendor_id] = { cost: c.cost, date: c.date || undefined }; });
      const { data, error } = await supabase.functions.invoke("sourcing-pa-send", {
        body: { estimate_id: estimateId, line_id: line.id, vendor_ids: vendorIds, method, include_customer: includeCustomer, origin: window.location.origin, part, vendor_costs },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      const results: { vendor: string; channel: string; status: string; error?: string }[] = data?.results || [];
      const ok = results.filter((r) => r.status === "sent").length;
      const failed = results.filter((r) => r.status !== "sent");
      if (ok) toast.success(`Sent ${ok} price & availability request${ok === 1 ? "" : "s"}`);
      if (failed.length) toast.error(failed.map((r) => `${r.vendor} (${r.channel}): ${r.error || "not sent"}`).join("\n"));
      onSent();
      if (ok && !failed.length) onOpenChange(false);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSending(false);
    }
  };

  const toggleVendor = (id: string, on: boolean) => setVendorIds((p) => (on ? [...new Set([...p, id])] : p.filter((x) => x !== id)));
  const tagged = costs.map((c) => c.vendor_id);
  const otherVendors = vendors.filter((v: any) => !tagged.includes(v.id));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-6xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{partType ? `Sub Menu Filter — ${partType}` : "Parts Filter"}</DialogTitle>
          <DialogDescription>
            {partType ? "Narrow the part, then add it to the estimate or ask vendors for price & availability." : "Pick the kind of part you need."}
          </DialogDescription>
        </DialogHeader>

        {!partType ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
              {matrix.map((c) => (
                <div key={c.category} className="rounded-md border p-2">
                  <div className="mb-2 text-sm font-semibold">{c.category}</div>
                  <div className="flex flex-col gap-1">
                    {c.parts.map((p) => (
                      <button key={p} type="button" onClick={() => { setPartType(p); if (!f.item_name) setF((x) => ({ ...x, item_name: p })); }}
                        className="rounded px-2 py-1 text-left text-sm hover:bg-accent hover:text-accent-foreground">
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <div className="grow">
                <Label htmlFor="pf-other">Another kind of part</Label>
                <Input id="pf-other" value={other} maxLength={80} onChange={(e) => setOther(e.target.value)} placeholder="Type the part type" />
              </div>
              <Button type="button" variant="outline" disabled={!other.trim()} onClick={() => { setPartType(other.trim()); if (!f.item_name) setF((x) => ({ ...x, item_name: other.trim() })); }}>Use this</Button>
            </div>
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-4">
              <Button type="button" variant="ghost" size="sm" onClick={() => { setPartType(""); setPicked({}); }}>
                <ArrowLeft className="mr-1 h-4 w-4" /> All part types
              </Button>

              <div className="space-y-2 rounded-md border p-3">
                <Label htmlFor="pf-search">Enter OEM part number or SKU</Label>
                <Input id="pf-search" value={search} maxLength={60} onChange={(e) => setSearch(e.target.value)} placeholder="Part number or SKU" />
                {equipment.model && (
                  <Button type="button" variant="outline" size="sm" onClick={() => setSearch(equipment.model!)}>
                    Use logged model number {equipment.model}
                  </Button>
                )}
              </div>

              {filters.map((flt) => (
                <div key={flt.key}>
                  <div className="mb-1 text-sm font-medium">{flt.label}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {flt.options.map((o) => {
                      const on = picked[flt.key] === o;
                      return (
                        <Button key={o} type="button" size="sm" variant={on ? "default" : "outline"} aria-pressed={on} className="h-7 px-2 text-xs"
                          onClick={() => setPicked((p) => { const n = { ...p }; if (on) delete n[flt.key]; else n[flt.key] = o; return n; })}>
                          {o}
                        </Button>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div>
                <div className="mb-1 flex items-center gap-2 text-sm font-medium">Search Results {isFetching && <Loader2 className="h-3.5 w-3.5 animate-spin" />}</div>
                {matches.length === 0 ? (
                  <p className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">
                    No matching part in the Products list yet. Type the part on the right — it can still go on the estimate and out to vendors.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {matches.map((p: any) => (
                      <button key={p.id} type="button" onClick={() => choose(p)}
                        className={`w-full rounded-md border p-2 text-left text-sm hover:bg-accent ${productId === p.id ? "border-primary bg-accent" : ""}`}>
                        <div className="font-medium">{p.product_name}</div>
                        <div className="text-xs text-muted-foreground">{[p.brand_name, p.model_number, p.part_subcategory].filter(Boolean).join(" · ")}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-4">
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Label htmlFor="pf-name">Item name</Label>
                  <Input id="pf-name" value={f.item_name} maxLength={200} onChange={(e) => setF({ ...f, item_name: e.target.value })} />
                </div>
                <div>
                  <Label htmlFor="pf-brand">Brand name</Label>
                  <Input id="pf-brand" value={f.brand} maxLength={120} onChange={(e) => setF({ ...f, brand: e.target.value })} />
                </div>
                <div>
                  <Label htmlFor="pf-sku">SKU</Label>
                  <Input id="pf-sku" value={f.sku} maxLength={120} onChange={(e) => setF({ ...f, sku: e.target.value })} />
                </div>
                <div>
                  <Label htmlFor="pf-mpn">Manufacturer part number</Label>
                  <Input id="pf-mpn" value={f.mpn} maxLength={120} onChange={(e) => setF({ ...f, mpn: e.target.value })} />
                </div>
                <div>
                  <Label>Specifications</Label>
                  <div className="flex h-9 items-center rounded-md border bg-muted/40 px-2 text-sm">{specs || "—"}</div>
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="pf-desc">Short description</Label>
                  <Input id="pf-desc" value={f.description} maxLength={300} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder={description()} />
                </div>
              </div>

              <div className="rounded-md border p-3">
                <div className="mb-2 text-sm font-semibold">Choose Vendor</div>
                {vendors.length === 0 && <p className="text-sm text-muted-foreground">No vendors to show. Vendor profiles are visible to administrators.</p>}
                {costs.length > 0 && (
                  <div className="mb-3 space-y-1.5">
                    <div className="text-xs font-medium uppercase text-muted-foreground">Tagged vendors for this part</div>
                    {costs.map((c) => (
                      <label key={c.vendor_id} className="flex items-start gap-2 rounded border p-2 text-sm">
                        <Checkbox className="mt-0.5" checked={vendorIds.includes(c.vendor_id)} onCheckedChange={(v) => toggleVendor(c.vendor_id, !!v)} />
                        <span>
                          <span className="font-medium">{c.name}</span>
                          {c.sku && <span className="block text-xs text-muted-foreground">SKU: {c.sku}</span>}
                          <span className="block text-xs text-destructive">
                            Last known our cost{c.date ? ` (${c.date})` : ""}: {c.cost ? money(c.cost) : "not on file"}
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                )}
                <div className="grid max-h-44 gap-1 overflow-y-auto sm:grid-cols-2">
                  {otherVendors.map((v: any) => (
                    <label key={v.id} className="flex items-center gap-2 text-sm">
                      <Checkbox checked={vendorIds.includes(v.id)} onCheckedChange={(c) => toggleVendor(v.id, !!c)} /> {v.vendor_name}
                    </label>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-4">
                  <RadioGroup value={method} onValueChange={(m) => setMethod(m as typeof method)} className="flex gap-4">
                    {([["text", "SMS Text"], ["email", "Email"], ["both", "Both"]] as const).map(([v, l]) => (
                      <label key={v} className="flex items-center gap-1.5 text-sm"><RadioGroupItem value={v} /> {l}</label>
                    ))}
                  </RadioGroup>
                  {vendorIds.length > 0 && <Badge variant="secondary">{vendorIds.length} checked</Badge>}
                </div>
                <label className="mt-2 flex items-center gap-2 text-sm">
                  <Checkbox checked={includeCustomer} onCheckedChange={(c) => setIncludeCustomer(!!c)} />
                  Show the vendor the customer name, address and phone
                </label>
              </div>

              <div className="flex flex-wrap justify-end gap-2">
                <Button type="button" variant="outline" onClick={add}><Plus className="mr-1 h-4 w-4" /> Add to estimate</Button>
                <Button type="button" onClick={send} disabled={sending}>
                  {sending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                  Send Sourcing P&amp;A
                </Button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
