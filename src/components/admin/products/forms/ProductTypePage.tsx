import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { useAdminLog } from "@/hooks/useAdminLog";
import { availableProductForms, useProductForms, useProductFormElements } from "@/hooks/useProductForms";
import { orderedElements, masterElements, productFormPatch, productTabsPatch, valuesFromProduct, asObject, type FormValues } from "@/lib/productForms";
import { ProductFormFields } from "./ProductFormFields";
import { Loader2, Pencil, Plus, Trash2, ChevronLeft, ChevronRight, Settings2, Save, ArrowLeft } from "lucide-react";
import ProductsAdd from "@/components/admin/ProductsAdd";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { FileManagerPicker } from "@/components/admin/filemanager/FileManagerPicker";
import RelatedProductsTab from "@/components/admin/RelatedProductsTab";
import ProductVariantsTab from "@/components/admin/ProductVariantsTab";
import ProductReviewsTab from "@/components/admin/ProductReviewsTab";
import ProductDocumentsTab from "@/components/admin/ProductDocumentsTab";
import ProductSuppliersTab from "@/components/admin/ProductSuppliersTab";
import ProductActivityHistoryTab from "@/components/admin/ProductActivityHistoryTab";

const tabClass = "rounded-none border-b-2 border-transparent data-[state=active]:border-foreground data-[state=active]:bg-transparent data-[state=active]:shadow-none px-3 py-2 text-sm";

export function ConfiguredProductEditor({ typeName, id, onSaved }: { typeName: string; id?: string; onSaved: () => void }) {
  const formsQuery = useProductForms(); const customQuery = useProductFormElements(); const client = useQueryClient();
  const config = availableProductForms(formsQuery.data).find(f => f.name === typeName);
  const elements = orderedElements(masterElements(customQuery.data), config?.fields || []);
  const [values, setValues] = useState<FormValues>({ status: "active_not_showing" }); const [busy, setBusy] = useState(false);
  const [params, setParams] = useSearchParams(); const tab = params.get("tab") || "properties";
  const [imagePicker, setImagePicker] = useState(false); const [newTag, setNewTag] = useState("");
  const { toast } = useToast(); const { logAction } = useAdminLog();
  const productQuery = useQuery({ queryKey: ["form-product", id], enabled: !!id, staleTime: 30_000, queryFn: async () => {
    const { data, error } = await supabase.from("products").select("*").eq("id", id || "").single(); if (error) throw error; return data;
  } });
  useEffect(() => { if (productQuery.data) setValues(valuesFromProduct(productQuery.data)); }, [productQuery.data]);
  const companiesQuery = useQuery({ queryKey: ["products-companies"], staleTime: 30_000, queryFn: async () => {
    const { data, error } = await supabase.from("companies").select("id,name").eq("is_active", true).order("name"); if (error) throw error; return data || [];
  } });
  const categoriesQuery = useQuery({ queryKey: ["product-categories"], staleTime: 30_000, queryFn: async () => {
    const { data, error } = await supabase.from("product_categories").select("id,parent_id,name,level,display_order").eq("is_active", true).order("display_order"); if (error) throw error; return data || [];
  } });
  const set = (key: string, value: unknown) => setValues(previous => ({ ...previous, [key]: value }));
  const categoryPath = (categoryId: string): string => {
    const names: string[] = []; const visited = new Set<string>(); let current = categoriesQuery.data?.find(c => c.id === categoryId);
    while (current && !visited.has(current.id)) { visited.add(current.id); names.unshift(current.name); current = categoriesQuery.data?.find(c => c.id === current?.parent_id); }
    return names.join(" / ");
  };
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!values.company_id || !String(values.product_name || "").trim()) { toast({ title: "Company and Product Name are required", variant: "destructive" }); return; }
    setBusy(true);
    try {
      // Tab fields (summary, repair tags, promotions) save together with the configured layout.
      const payload = { ...productFormPatch(typeName, elements, values, productQuery.data?.specifications), ...productTabsPatch(values) };
      const result = id ? await supabase.from("products").update(payload).eq("id", id).select("id").single() : await supabase.from("products").insert(payload).select("id").single();
      if (result.error) throw result.error;
      await logAction(id ? "update" : "create", "product", result.data.id, { name: String(values.product_name), product_type: typeName });
      await client.invalidateQueries({ queryKey: ["type-products"] }); await client.invalidateQueries({ queryKey: ["form-product"] });
      toast({ title: id ? "Product updated" : "Product created" }); onSaved();
    } catch (error) { toast({ title: "Unable to save product", description: error instanceof Error ? error.message : String(asObject(error).message || error), variant: "destructive" }); } finally { setBusy(false); }
  };
  if (formsQuery.isLoading || customQuery.isLoading || (id && productQuery.isLoading)) return <Loader2 className="h-6 w-6 animate-spin" />;
  if (formsQuery.error || customQuery.error || productQuery.error || companiesQuery.error || categoriesQuery.error) return <p className="text-destructive">Unable to load this product form. Please refresh and try again.</p>;
  const images = [values.main_image, ...(Array.isArray(values.thumbnail_images) ? values.thumbnail_images : [])].filter(Boolean).map(String);
  const setImages = (list: string[]) => setValues(previous => ({ ...previous, main_image: list[0] || "", thumbnail_images: list.slice(1) }));
  const tags = Array.isArray(values.repair_tags) ? values.repair_tags.map(String) : [];
  const addTag = () => { const tag = newTag.trim(); if (tag && !tags.includes(tag)) set("repair_tags", [...tags, tag]); setNewTag(""); };
  const text = (key: string) => String(values[key] ?? "");
  const saveBar = <div className="sticky bottom-0 z-10 flex gap-2 border-t bg-background py-3"><Button type="submit" disabled={busy}><Save className="h-4 w-4 mr-2" />{busy ? "Saving…" : id ? "Update Product" : "Create Product"}</Button><Button type="button" variant="outline" onClick={onSaved}>Cancel</Button></div>;
  const formClass = "space-y-5 compact-form mt-3";
  return <div className="space-y-3">
    <h3 className="text-xl font-semibold">{id ? "Edit" : "Add"} {typeName}</h3>
    <Tabs value={tab} onValueChange={next => setParams(previous => { const copy = new URLSearchParams(previous); copy.set("tab", next); return copy; }, { replace: true })}>
      <TabsList className="w-full justify-start h-auto flex-wrap gap-0 bg-transparent border-b rounded-none p-0">
        <TabsTrigger value="properties" className={tabClass}>Properties</TabsTrigger>
        <TabsTrigger value="summary" className={tabClass}>Summary</TabsTrigger>
        {id && <TabsTrigger value="history" className={tabClass}>History</TabsTrigger>}
        <TabsTrigger value="repair-tags" className={tabClass}>Repair Tags</TabsTrigger>
        <TabsTrigger value="inventory" className={tabClass}>Inventory</TabsTrigger>
        <TabsTrigger value="promotionals" className={tabClass}>Promotional's</TabsTrigger>
        {id && <TabsTrigger value="documents" className={tabClass}>Product PDF's</TabsTrigger>}
        {id && <TabsTrigger value="suppliers" className={tabClass}>Financing Vendors</TabsTrigger>}
        {id && <TabsTrigger value="variants" className={tabClass}>Variants/SKUs</TabsTrigger>}
        {id && <TabsTrigger value="related" className={tabClass}>Related Products</TabsTrigger>}
        {id && <TabsTrigger value="reviews" className={tabClass}>Reviews</TabsTrigger>}
      </TabsList>

      <TabsContent value="properties"><form onSubmit={save} className={formClass}>
        <section className="grid md:grid-cols-3 xl:grid-cols-4 gap-4">
          <div className="space-y-2"><Label htmlFor="form-status">Item Status</Label><Select value={String(values.status || "active_not_showing")} onValueChange={v => set("status", v)}><SelectTrigger id="form-status"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="active_showing">Item Active (Showing)</SelectItem><SelectItem value="active_not_showing">Item Active (Not Showing)</SelectItem><SelectItem value="discontinued_showing">Item Discontinued (Showing)</SelectItem><SelectItem value="deactivated">Deactivated (Not Showing)</SelectItem></SelectContent></Select></div>
          <div className="space-y-2"><Label htmlFor="form-company">Company *</Label><Select value={String(values.company_id || "__none")} onValueChange={v => set("company_id", v === "__none" ? "" : v)}><SelectTrigger id="form-company"><SelectValue placeholder="Select company" /></SelectTrigger><SelectContent><SelectItem value="__none">Select company</SelectItem>{companiesQuery.data?.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-2"><Label htmlFor="form-category">Product Filter Category</Label><Select value={String(values.category_id || "__none")} onValueChange={v => set("category_id", v === "__none" ? "" : v)}><SelectTrigger id="form-category"><SelectValue placeholder="Select category" /></SelectTrigger><SelectContent><SelectItem value="__none">—</SelectItem>{categoriesQuery.data?.map(c => <SelectItem key={c.id} value={c.id}>{categoryPath(c.id)}</SelectItem>)}</SelectContent></Select></div>
        </section>
        <ProductFormFields elements={elements} values={values} onChange={setValues} typeName={typeName} />
        {saveBar}
      </form></TabsContent>

      <TabsContent value="summary"><form onSubmit={save} className={formClass}>
        <section className="border rounded-lg p-4 space-y-2"><h3 className="font-semibold text-lg">Product Summary</h3>
          <Label htmlFor="tab-spot-text">Spot Text / Short Description</Label>
          <Textarea id="tab-spot-text" rows={4} placeholder="Short description or promotional text" value={text("spot_text")} onChange={e => set("spot_text", e.target.value)} /></section>
        <section className="border rounded-lg p-4 space-y-3"><h3 className="font-semibold text-lg">Product Images</h3>
          <div className="flex flex-wrap gap-3">{images.map((url, i) => <div key={`${url}-${i}`} className="relative w-28 aspect-square border rounded-md overflow-hidden bg-muted"><img src={url} alt={`${typeName} image ${i + 1}`} className="h-full w-full object-contain" /><Button type="button" size="icon" variant="secondary" className="absolute top-1 right-1 h-6 w-6" aria-label={`Remove image ${i + 1}`} title="Remove image" onClick={() => setImages(images.filter((_, n) => n !== i))}><Trash2 className="h-3 w-3" /></Button></div>)}</div>
          <Button type="button" size="sm" variant="outline" onClick={() => setImagePicker(true)}><Plus className="h-4 w-4 mr-1" />Add Image</Button>
          <FileManagerPicker open={imagePicker} onOpenChange={setImagePicker} accept="image/*" onSelect={url => { setImages([...images, url]); setImagePicker(false); }} /></section>
        <section className="border rounded-lg p-4 space-y-2"><Label htmlFor="tab-stick-count">Stick Count</Label><Input id="tab-stick-count" type="number" placeholder="0" className="max-w-xs" value={text("stick_count")} onChange={e => set("stick_count", e.target.value)} /></section>
        {saveBar}
      </form></TabsContent>

      {id && <TabsContent value="history"><ProductActivityHistoryTab productId={id} /></TabsContent>}

      <TabsContent value="repair-tags"><form onSubmit={save} className={formClass}>
        <section className="border rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between"><h3 className="font-semibold text-lg">Repair Tags</h3><div className="flex items-center gap-2"><Label htmlFor="tab-repair-eligible">Repair Eligible</Label><Switch id="tab-repair-eligible" checked={values.is_repair_eligible === true} onCheckedChange={v => set("is_repair_eligible", v)} /></div></div>
          {values.is_repair_eligible === true && <>
            <div className="flex gap-2"><Input aria-label="New repair tag" placeholder="e.g. Condenser Repair, Coil Replacement" value={newTag} onChange={e => setNewTag(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addTag(); } }} /><Button type="button" size="sm" variant="outline" onClick={addTag}><Plus className="h-4 w-4 mr-1" />Add</Button></div>
            <div className="flex flex-wrap gap-2">{tags.map(tag => <span key={tag} className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-sm">{tag}<button type="button" aria-label={`Remove ${tag}`} className="text-muted-foreground hover:text-foreground" onClick={() => set("repair_tags", tags.filter(t => t !== tag))}><Trash2 className="h-3 w-3" /></button></span>)}</div>
          </>}
        </section>
        {saveBar}
      </form></TabsContent>

      <TabsContent value="inventory"><section className="border rounded-lg p-4 space-y-2 mt-3"><h3 className="font-semibold text-lg">Inventory</h3><p className="text-sm text-muted-foreground">Track stock levels, warehouse locations, and inventory movements for this product.</p><p className="text-center py-8 text-muted-foreground">Inventory tracking coming soon. Stock levels will be managed here.</p></section></TabsContent>

      <TabsContent value="promotionals"><form onSubmit={save} className={formClass}>
        <section className="border rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between"><h3 className="font-semibold text-lg">Promotional Content</h3><div className="flex items-center gap-2"><Label htmlFor="tab-promo-active">Active</Label><Switch id="tab-promo-active" checked={values.is_promo_active === true} onCheckedChange={v => set("is_promo_active", v)} /></div></div>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2"><Label htmlFor="tab-promo-title">Promo Title</Label><Input id="tab-promo-title" placeholder="e.g. Summer Special" value={text("promo_title")} onChange={e => set("promo_title", e.target.value)} /></div>
            <div className="space-y-2"><Label htmlFor="tab-promo-image">Promo Image URL</Label><Input id="tab-promo-image" placeholder="URL for promotional image" value={text("promo_image_url")} onChange={e => set("promo_image_url", e.target.value)} /></div>
          </div>
          <div className="space-y-2"><Label htmlFor="tab-promo-description">Promo Description</Label><Textarea id="tab-promo-description" rows={3} placeholder="Promotional details" value={text("promo_description")} onChange={e => set("promo_description", e.target.value)} /></div>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2"><Label htmlFor="tab-promo-start">Start Date</Label><Input id="tab-promo-start" type="date" value={text("promo_start_date").slice(0, 10)} onChange={e => set("promo_start_date", e.target.value)} /></div>
            <div className="space-y-2"><Label htmlFor="tab-promo-end">End Date</Label><Input id="tab-promo-end" type="date" value={text("promo_end_date").slice(0, 10)} onChange={e => set("promo_end_date", e.target.value)} /></div>
          </div>
        </section>
        {saveBar}
      </form></TabsContent>

      {id && <TabsContent value="documents"><div className="mt-3"><ProductDocumentsTab productId={id} /></div></TabsContent>}
      {id && <TabsContent value="suppliers"><div className="mt-3"><ProductSuppliersTab productId={id} /></div></TabsContent>}
      {id && <TabsContent value="variants"><div className="mt-3"><ProductVariantsTab productId={id} /></div></TabsContent>}
      {id && <TabsContent value="related"><div className="mt-3"><RelatedProductsTab productId={id} companyId={String(values.company_id || "")} /></div></TabsContent>}
      {id && <TabsContent value="reviews"><div className="mt-3"><ProductReviewsTab productId={id} /></div></TabsContent>}
    </Tabs>
  </div>;
}

export default function ProductTypePage() {
  const { typeName = "Furnace" } = useParams(); const [params, setParams] = useSearchParams(); const navigate = useNavigate();
  const [page, setPage] = useState(0); const [search, setSearch] = useState(""); const [querySearch, setQuerySearch] = useState("");
  const { toast } = useToast(); const { logAction } = useAdminLog(); const client = useQueryClient();
  const forms = useProductForms(); const form = availableProductForms(forms.data).find(f => f.name === typeName);
  const id = params.get("id") || undefined; const editing = params.has("new") || !!id;
  useEffect(() => { setPage(0); setSearch(""); setQuerySearch(""); }, [typeName]);
  const products = useQuery({ queryKey: ["type-products", typeName, page, querySearch], staleTime: 30_000, queryFn: async () => {
    let query = supabase.from("products").select("id,product_name,model_number,brand_name,status,selling_price", { count: "exact" }).eq("spec_type", typeName);
    if (querySearch) query = query.ilike("product_name", `%${querySearch.replace(/[%_]/g, "")}%`);
    const { data, error, count } = await query.order("product_name").range(page * 25, page * 25 + 24); if (error) throw error; return { rows: data || [], count: count || 0 };
  } });
  const remove = async (productId: string, name: string) => {
    if (!window.confirm(`Delete ${name}? This cannot be undone.`)) return;
    const { error } = await supabase.from("products").delete().eq("id", productId);
    if (error) { toast({ title: "Unable to delete", description: error.message, variant: "destructive" }); return; }
    await logAction("delete", "product", productId, { name }); await client.invalidateQueries({ queryKey: ["type-products"] });
  };
  if (!form) return <div className="space-y-3"><h2 className="text-xl font-semibold">Product type not found</h2><Button onClick={() => navigate("/admin/products/form-maker")}>Open Form Maker</Button></div>;
  return <div className="space-y-5"><header className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-bold">{typeName}</h2><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => navigate("/admin/products/form-maker")}><Settings2 className="h-4 w-4 mr-2" />Form Maker</Button>{editing ? <Button variant="outline" onClick={() => setParams({})}><ArrowLeft className="h-4 w-4 mr-2" />Back to List</Button> : <Button onClick={() => setParams({ new: "1" })}><Plus className="h-4 w-4 mr-2" />Add {typeName}</Button>}</div></header>
    {editing ? <ConfiguredProductEditor key={`${typeName}-${id || "new"}`} typeName={typeName} id={id} onSaved={() => setParams({})} /> : <>
      <form onSubmit={e => { e.preventDefault(); setQuerySearch(search.trim()); setPage(0); }} className="flex gap-2 max-w-lg"><Input aria-label="Search products by name" placeholder="Search products" value={search} onChange={e => setSearch(e.target.value)} /><Button variant="outline" type="submit">Search</Button></form>
      {products.error ? <div className="space-y-2"><p className="text-destructive">Unable to load products.</p><Button onClick={() => products.refetch()}>Retry</Button></div> : <div className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Model</TableHead><TableHead>Brand</TableHead><TableHead>Status</TableHead><TableHead>Selling Price</TableHead><TableHead>Actions</TableHead></TableRow></TableHeader><TableBody>
        {products.isLoading ? <TableRow><TableCell colSpan={6}>Loading…</TableCell></TableRow> : !products.data?.rows.length ? <TableRow><TableCell colSpan={6} className="text-muted-foreground">No products found.</TableCell></TableRow> : products.data.rows.map(p => <TableRow key={p.id}><TableCell className="font-medium">{p.product_name}</TableCell><TableCell>{p.model_number || "—"}</TableCell><TableCell>{p.brand_name || "—"}</TableCell><TableCell>{p.status.replace(/_/g, " ")}</TableCell><TableCell>{p.selling_price == null ? "—" : `$${p.selling_price.toFixed(2)}`}</TableCell><TableCell><div className="flex gap-1"><Button size="icon" variant="ghost" title="Edit product" aria-label={`Edit ${p.product_name}`} onClick={() => setParams({ id: p.id })}><Pencil className="h-4 w-4" /></Button><Button size="icon" variant="ghost" title="Delete product" aria-label={`Delete ${p.product_name}`} onClick={() => remove(p.id, p.product_name)}><Trash2 className="h-4 w-4" /></Button></div></TableCell></TableRow>)}
      </TableBody></Table></div>}
      <footer className="flex items-center justify-between gap-3"><span className="text-sm text-muted-foreground">{products.data?.count || 0} products · Page {page + 1}</span><div className="flex gap-2"><Button size="icon" variant="outline" aria-label="Previous page" title="Previous page" disabled={page === 0} onClick={() => setPage(p => p - 1)}><ChevronLeft className="h-4 w-4" /></Button><Button size="icon" variant="outline" aria-label="Next page" title="Next page" disabled={(page + 1) * 25 >= (products.data?.count || 0)} onClick={() => setPage(p => p + 1)}><ChevronRight className="h-4 w-4" /></Button></div></footer>
    </>}
  </div>;
}

/** Keep legacy editors for untouched types; configured forms apply at every catalog edit entry. */
export function FormAwareProductEntry() {
  const [params] = useSearchParams(); const id = params.get("id"); const type = params.get("type"); const forms = useProductForms(); const navigate = useNavigate();
  const query = useQuery({ queryKey: ["form-entry-type", id], enabled: !!id, staleTime: 30_000, queryFn: async () => {
    const { data, error } = await supabase.from("products").select("spec_type").eq("id", id || "").single(); if (error) throw error; return data;
  } });
  if (forms.isLoading || (id && query.isLoading)) return <Loader2 className="h-6 w-6 animate-spin" />;
  if (forms.error || query.error) return <p className="text-destructive">Unable to load product settings. Please refresh.</p>;
  const typeName = query.data?.spec_type || type;
  const saved = forms.data?.find(f => f.name === typeName);
  return saved && typeName ? <ConfiguredProductEditor key={id || typeName} id={id || undefined} typeName={typeName} onSaved={() => navigate("/admin/products/list")} /> : <ProductsAdd />;
}