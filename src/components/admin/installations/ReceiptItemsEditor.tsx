import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Trash2 } from "lucide-react";
import { newReceiptItem, ReceiptItem, receiptLineTotal, receiptMoney } from "@/lib/installationReceipt";

export default function ReceiptItemsEditor({ items, onChange, companyId, heading = "Items installed" }: { heading?: string; items: ReceiptItem[]; onChange: (items: ReceiptItem[]) => void; companyId?: string | null }) {
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => { const t = setTimeout(() => setQ(search.trim()), 300); return () => clearTimeout(t); }, [search]);
  const { data: products = [], isFetching, isError } = useQuery({
    queryKey: ["receipt-products", q, companyId], enabled: q.length >= 2, staleTime: 30000,
    queryFn: async () => {
      const s = q.replace(/[,()%]/g, "");
      let query = supabase.from("products").select("id, product_name, model_number, spec_type, selling_price, invoice_line_description").or(`product_name.ilike.%${s}%,model_number.ilike.%${s}%`).order("product_name").range(0, 9);
      if (companyId) query = query.eq("company_id", companyId);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
  });
  const patch = (id: string, p: Partial<ReceiptItem>) => onChange(items.map((i) => i.id === id ? { ...i, ...p } : i));
  return <section className="space-y-3 border-t pt-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">{heading}</h2><Button type="button" variant="outline" size="sm" onClick={() => onChange([...items, newReceiptItem()])}><Plus className="mr-1 h-4 w-4" />Add Item</Button></div>
    <Input aria-label="Search products" placeholder="Search products by name or model" value={search} onChange={(e) => setSearch(e.target.value)} />
    {q.length >= 2 && <div className="divide-y rounded-md border">{isFetching ? <p className="p-3 text-sm text-muted-foreground">Loading products…</p> : isError ? <p className="p-3 text-sm text-destructive">Products could not be loaded.</p> : !products.length ? <p className="p-3 text-sm text-muted-foreground">No matching products.</p> : products.map((p) => <div key={p.id} className="flex items-center justify-between gap-2 p-2 text-sm"><div>{p.product_name}<span className="ml-2 text-muted-foreground">{p.model_number}</span>{p.selling_price == null && <p className="text-xs text-muted-foreground">No selling price — enter a unit price after adding.</p>}</div><Button type="button" size="sm" variant="outline" onClick={() => { onChange([...items, { ...newReceiptItem(), product_id: p.id, name: p.product_name, model: p.model_number || "", type: p.spec_type || "", description: p.invoice_line_description || "", unit_price: p.selling_price ?? 0 }]); setSearch(""); setQ(""); }}>Add</Button></div>)}</div>}
    {items.map((i, n) => <div key={i.id} className="rounded-md border p-3" data-testid="receipt-item">
      <div className="mb-2 flex items-center justify-between"><b className="text-sm">Item {n + 1}</b><Button type="button" variant="ghost" size="icon" aria-label={`Remove item ${n + 1}`} title="Remove item" onClick={() => onChange(items.filter((x) => x.id !== i.id))}><Trash2 className="h-4 w-4 text-destructive" /></Button></div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2"><Label htmlFor={`item-name-${i.id}`}>Item name</Label><Input id={`item-name-${i.id}`} maxLength={200} value={i.name} onChange={(e) => patch(i.id, { name: e.target.value })} /></div>
        <div><Label htmlFor={`item-model-${i.id}`}>SKU / model</Label><Input id={`item-model-${i.id}`} maxLength={100} value={i.model} onChange={(e) => patch(i.id, { model: e.target.value })} /></div>
        <div><Label htmlFor={`item-type-${i.id}`}>Type</Label><Input id={`item-type-${i.id}`} maxLength={100} value={i.type} onChange={(e) => patch(i.id, { type: e.target.value })} /></div>
        <div><Label htmlFor={`item-qty-${i.id}`}>Quantity</Label><Input id={`item-qty-${i.id}`} type="number" min="0.01" step="any" value={i.quantity} onChange={(e) => patch(i.id, { quantity: Number(e.target.value) })} /></div>
        <div><Label htmlFor={`item-price-${i.id}`}>Unit price ($)</Label><Input id={`item-price-${i.id}`} type="number" min="0" step="0.01" value={i.unit_price} onChange={(e) => patch(i.id, { unit_price: Number(e.target.value) })} /></div>
        <div className="sm:col-span-2"><Label>Line total</Label><p className="py-2 font-semibold">{receiptMoney(receiptLineTotal(i))}</p></div>
        <div className="sm:col-span-2 lg:col-span-4"><Label htmlFor={`item-desc-${i.id}`}>Description</Label><Textarea id={`item-desc-${i.id}`} rows={2} maxLength={2000} value={i.description} onChange={(e) => patch(i.id, { description: e.target.value })} /></div>
      </div>
    </div>)}
    {!items.length && <p className="text-sm text-muted-foreground">No items added.</p>}
  </section>;
}