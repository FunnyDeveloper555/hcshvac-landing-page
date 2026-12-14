import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CheckCircle2, ExternalLink, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAdminLog } from "@/hooks/useAdminLog";
import { customerForAppointment, shipBillBlocks } from "@/lib/appointmentCustomer";
import { InstallationReceipt, newReceiptUnit, receiptMoney, receiptProblems, receiptStamp, receiptTotals } from "@/lib/installationReceipt";
import { serviceReceiptProblems, serviceReceiptTotals } from "@/lib/fieldServiceReceipt";
import ReceiptItemsEditor from "./ReceiptItemsEditor";

const empty = (): InstallationReceipt => ({ customer: {}, data: { install_date: new Date().toLocaleDateString("en-CA"), tax: 0 }, items: [], units: [], status: "draft" });
export default function InstallationReceiptForm({ service = false }: { service?: boolean }) {
  const table = service ? "field_service_receipts" : "installation_receipts";
  const listPath = service ? "/admin/service-receipts" : "/admin/installations/receipts";
  const printPath = service ? "/field-service-receipt" : "/installation-receipt";
  const problemsFor = service ? serviceReceiptProblems : receiptProblems;
  const [params, setParams] = useSearchParams();
  const editId = params.get("edit");
  const appointmentId = params.get("appointment");
  const [r, setR] = useState<InstallationReceipt>(empty);
  const latest = useRef(r);
  const [initializing, setInitializing] = useState(!!appointmentId && !editId);
  const started = useRef(false);
  const qc = useQueryClient();
  const { logAction } = useAdminLog();
  const change = (fn: (p: InstallationReceipt) => InstallationReceipt) => { latest.current = fn(latest.current); setR(latest.current); };
  const { data: companies = [] } = useQuery({ queryKey: ["receipt-companies"], staleTime: 30000, queryFn: async () => { const { data, error } = await supabase.from("companies").select("id, name").order("name"); if (error) throw error; return data || []; } });
  const { data: loaded, isLoading, isError } = useQuery({ queryKey: [table, editId], enabled: !!editId, staleTime: 30000,
    queryFn: async () => { if (!editId) return null; const { data, error } = await supabase.from(table).select("*").eq("id", editId).maybeSingle(); if (error) throw error; return data; } });
  useEffect(() => { if (loaded && loaded.id !== latest.current.id) change(() => ({ ...empty(), ...loaded, customer: (loaded.customer || {}) as InstallationReceipt["customer"], data: (loaded.data || {}) as InstallationReceipt["data"], items: Array.isArray(loaded.items) ? loaded.items as unknown as InstallationReceipt["items"] : [], units: "units" in loaded && Array.isArray(loaded.units) ? loaded.units as unknown as InstallationReceipt["units"] : [] })); }, [loaded]);

  const persist = async (status?: "draft" | "completed") => {
    const cur = latest.current;
    if (cur.status === "completed" && status !== "draft") throw new Error("Reopen the receipt as a draft before editing it");
    if (status === "completed") { const problems = problemsFor(cur); if (problems.length) throw new Error(problems.join(". ")); }
    const payload = { company_id: cur.company_id || null, appointment_id: cur.appointment_id || null, customer_id: cur.customer_id || null,
      customer: cur.customer as Json, data: cur.data as Json, items: cur.items as unknown as Json, ...(!service ? { units: cur.units as unknown as Json } : {}), internal_notes: cur.internal_notes?.trim() || null,
      status: status || "draft", completed_at: status === "completed" ? new Date().toISOString() : null };
    const { data: user } = await supabase.auth.getUser();
    const res = cur.id ? await supabase.from(table).update(payload).eq("id", cur.id).select().single() : await supabase.from(table).insert({ ...payload, created_by: user.user?.id || null }).select().single();
    if (res.error) throw res.error;
    const saved = res.data;
    change((p) => ({ ...p, id: saved.id, receipt_number: saved.receipt_number, status: saved.status, completed_at: saved.completed_at, created_at: saved.created_at, updated_at: saved.updated_at }));
    await logAction(cur.id ? "update" : "create", service ? "field_service_receipt" : "installation_receipt", saved.id, { receipt_number: saved.receipt_number, status: saved.status });
    if (!editId) setParams((p) => { p.set("edit", saved.id); return p; }, { replace: true });
    qc.invalidateQueries({ queryKey: [table] });
    if (!service) { qc.invalidateQueries({ queryKey: ["installation-receipts"] }); qc.invalidateQueries({ queryKey: ["installation-receipt-print", saved.id] }); }
    qc.invalidateQueries({ queryKey: [`${table}-print`, saved.id] });
    qc.invalidateQueries({ queryKey: ["history-data"] });
    return saved;
  };
  useEffect(() => {
    if (editId || !appointmentId || started.current) return;
    started.current = true;
    (async () => { try {
      const { data: a, error } = await supabase.from("appointments").select("*").eq("id", appointmentId).maybeSingle();
      if (error) throw error;
      if (!a) throw new Error("That appointment could not be found");
      const cust = await customerForAppointment(a);
      const fallback = { name: a.customer_name, street: a.customer_address || "", city_state_zip: "" };
      const { data: u } = await supabase.auth.getUser();
      const { data: profile } = u.user ? await supabase.from("profiles").select("display_name").eq("user_id", u.user.id).maybeSingle() : { data: null };
      change(() => ({ ...empty(), appointment_id: a.id, company_id: a.company_id, customer_id: cust?.id || null,
        customer: { name: a.customer_name, phone: a.customer_phone || cust?.phone || "", email: a.customer_email || cust?.email || "", account_number: cust?.account_number || "", ...(cust ? shipBillBlocks(cust) : { ship_to: fallback, bill_to: fallback }) },
        data: { install_date: new Date().toLocaleDateString("en-CA"), technician: profile?.display_name || u.user?.email || "", tax: 0 } }));
      await persist();
    } catch (err) { toast.error((err as Error).message); } finally { setInitializing(false); } })();
  }, [appointmentId, editId]);
  const save = useMutation({ mutationFn: (status: "draft" | "completed") => persist(status), onSuccess: (s) => toast.success(`${s.receipt_number} ${s.status === "completed" ? "completed" : "saved"} · ${receiptStamp(s.updated_at)}`), onError: (e: Error) => toast.error(e.message) });
  const importUnits = useMutation({ mutationFn: async () => {
    const id = latest.current.appointment_id;
    if (!id) return [];
    const { data, error } = await supabase.from("installation_records").select("id, brand_name, item_type, model_number, serial_number").eq("appointment_id", id).order("created_at").limit(100);
    if (error) throw error;
    return data || [];
  }, onSuccess: (units) => {
    const fresh = units.filter((u) => !latest.current.units.some((v) => v.installation_record_id === u.id));
    change((p) => ({ ...p, units: [...p.units, ...fresh.map((u) => ({ ...newReceiptUnit(), installation_record_id: u.id, brand: u.brand_name || "", type: u.item_type || "", model: u.model_number || "", serial: u.serial_number || "" }))] }));
    toast.success(fresh.length ? `${fresh.length} installed units added` : "No additional installed units for this appointment");
  }, onError: (e: Error) => toast.error(e.message) });
  if (initializing || (editId && isLoading)) return <div className="flex justify-center p-10"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (editId && (isError || loaded === null)) return <p className="p-8 text-destructive">This receipt could not be found.</p>;
  const done = r.status === "completed";
  const busy = save.isPending || importUnits.isPending;
  const totals = receiptTotals(r.items, r.data.tax);
  const payment = serviceReceiptTotals(r);
  const address = (key: "bill_to" | "ship_to", field: "name" | "street" | "city_state_zip", value: string) => change((p) => ({ ...p, customer: { ...p.customer, [key]: { ...p.customer[key], [field]: value } } }));
  return <div className="compact-form space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold">{service ? "Field Service Receipt" : "New Installation Receipt"}</h1><p className="text-sm text-muted-foreground">{r.updated_at ? `Last saved ${receiptStamp(r.updated_at)}` : "Not saved yet"}{done ? ` · Completed ${receiptStamp(r.completed_at)}` : ""}</p></div><div className="flex flex-wrap items-center gap-2"><b data-testid="receipt-number">{r.receipt_number || "—"}</b><Badge variant={done ? "default" : "secondary"}>{done ? "Completed" : "Draft"}</Badge><Button asChild variant="outline" size="sm"><Link to={listPath}>All receipts</Link></Button></div></div>
    <fieldset disabled={done || busy} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3"><div><Label>Company</Label><Select value={r.company_id || "none"} disabled={!!r.id} onValueChange={(v) => change((p) => ({ ...p, company_id: v === "none" ? null : v }))}><SelectTrigger aria-label="Company"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">No company</SelectItem>{companies.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select></div><div><Label htmlFor="ir-date">{service ? "Service date" : "Installation date"}</Label><Input id="ir-date" type="date" value={r.data.install_date || ""} onChange={(e) => change((p) => ({ ...p, data: { ...p.data, install_date: e.target.value } }))} /></div><div><Label htmlFor="ir-tech">Technician</Label><Input id="ir-tech" maxLength={120} value={r.data.technician || ""} onChange={(e) => change((p) => ({ ...p, data: { ...p.data, technician: e.target.value } }))} /></div></div>
      <div className="grid gap-5 border-t pt-4 lg:grid-cols-2">
        <section className="space-y-3"><h2 className="font-semibold">Bill to</h2><div><Label htmlFor="ir-name">Customer name</Label><Input id="ir-name" maxLength={160} value={r.customer.name || ""} onChange={(e) => change((p) => ({ ...p, customer: { ...p.customer, name: e.target.value } }))} /></div><div className="grid gap-3 sm:grid-cols-2">{(["phone", "email"] as const).map((k) => <div key={k}><Label htmlFor={`ir-${k}`}>{k === "phone" ? "Phone" : "Email"}</Label><Input id={`ir-${k}`} type={k === "email" ? "email" : "text"} maxLength={160} value={r.customer[k] || ""} onChange={(e) => change((p) => ({ ...p, customer: { ...p.customer, [k]: e.target.value } }))} /></div>)}</div>{(["name", "street", "city_state_zip"] as const).map((k) => <div key={k}><Label htmlFor={`ir-bill-${k}`}>{k === "name" ? "Billing name" : k === "street" ? "Billing street" : "Billing city, state ZIP"}</Label><Input id={`ir-bill-${k}`} maxLength={160} value={r.customer.bill_to?.[k] || ""} onChange={(e) => address("bill_to", k, e.target.value)} /></div>)}</section>
        <section className="space-y-3"><h2 className="font-semibold">Service address</h2>{(["name", "street", "city_state_zip"] as const).map((k) => <div key={k}><Label htmlFor={`ir-ship-${k}`}>{k === "name" ? "Service contact" : k === "street" ? "Service street" : "Service city, state ZIP"}</Label><Input id={`ir-ship-${k}`} maxLength={160} value={r.customer.ship_to?.[k] || ""} onChange={(e) => address("ship_to", k, e.target.value)} /></div>)}</section>
      </div>
      <ReceiptItemsEditor heading={service ? "Service performed" : "Items installed"} items={r.items} companyId={r.company_id} onChange={(items) => change((p) => ({ ...p, items }))} />
      {!service && <section className="space-y-3 border-t pt-4"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Installed units</h2><div className="flex flex-wrap gap-2">{r.appointment_id && <Button type="button" variant="outline" size="sm" onClick={() => importUnits.mutate()}>Load from We Installed</Button>}<Button type="button" variant="outline" size="sm" onClick={() => change((p) => ({ ...p, units: [...p.units, newReceiptUnit()] }))}><Plus className="mr-1 h-4 w-4" />Add Unit</Button></div></div>{r.units.map((u, n) => <div key={u.id} className="rounded-md border p-3" data-testid="receipt-unit"><div className="mb-2 flex items-center justify-between"><b className="text-sm">Unit {n + 1}</b><Button type="button" variant="ghost" size="icon" title="Remove unit" aria-label={`Remove unit ${n + 1}`} onClick={() => change((p) => ({ ...p, units: p.units.filter((v) => v.id !== u.id) }))}><Trash2 className="h-4 w-4 text-destructive" /></Button></div><div className="grid gap-3 sm:grid-cols-2">{(["brand", "type", "model", "serial", "warranty_url"] as const).map((k) => <div key={k} className={k === "warranty_url" ? "sm:col-span-2" : ""}><Label htmlFor={`unit-${k}-${u.id}`}>{{ brand: "Brand", type: "Equipment type", model: "Model number", serial: "Serial number", warranty_url: "Warranty registration URL" }[k]}</Label><Input id={`unit-${k}-${u.id}`} maxLength={500} value={u[k]} onChange={(e) => change((p) => ({ ...p, units: p.units.map((v) => v.id === u.id ? { ...v, [k]: e.target.value } : v) }))} /></div>)}</div></div>)}</section>}
      <section className="grid gap-4 border-t pt-4 sm:grid-cols-2">{!service && <div><Label htmlFor="ir-warranty">Warranty statement</Label><Textarea id="ir-warranty" rows={4} maxLength={8000} value={r.data.warranty || ""} onChange={(e) => change((p) => ({ ...p, data: { ...p.data, warranty: e.target.value } }))} /></div>}<div className="space-y-2"><Label htmlFor="ir-tax">Tax amount ($)</Label><Input id="ir-tax" type="number" min="0" step="0.01" value={r.data.tax ?? 0} onChange={(e) => change((p) => ({ ...p, data: { ...p.data, tax: Number(e.target.value) } }))} /><dl className="space-y-2"><div className="flex justify-between"><dt>Subtotal</dt><dd>{receiptMoney(totals.subtotal)}</dd></div><div className="flex justify-between"><dt>Tax</dt><dd>{receiptMoney(totals.tax)}</dd></div><div className="flex justify-between text-lg font-bold"><dt>Total</dt><dd data-testid="receipt-total">{receiptMoney(totals.total)}</dd></div></dl></div></section>
      {service && <section className="grid gap-3 border-t pt-4 sm:grid-cols-3"><div><Label htmlFor="sr-method">Payment method</Label><Input id="sr-method" maxLength={120} placeholder="Cash, check, Visa…" value={r.data.payment_method || ""} onChange={(e) => change((p) => ({ ...p, data: { ...p.data, payment_method: e.target.value } }))} /></div><div><Label htmlFor="sr-paid">Paid amount ($)</Label><Input id="sr-paid" type="number" min="0" step="0.01" value={r.data.paid ?? 0} onChange={(e) => change((p) => ({ ...p, data: { ...p.data, paid: Number(e.target.value) } }))} /></div><div><Label>Balance due</Label><p className="py-2 text-lg font-bold" data-testid="receipt-balance">{receiptMoney(payment.balance)}</p></div><p className="text-xs text-muted-foreground sm:col-span-3">Record a payment already received. This form does not charge a card or collect money.</p></section>}
      <section className="border-t border-destructive/50 pt-4"><Label htmlFor="ir-notes" className="text-destructive">Staff notes — never printed or shared</Label><Textarea id="ir-notes" className="border-destructive/40 text-destructive" maxLength={4000} rows={3} value={r.internal_notes || ""} onChange={(e) => change((p) => ({ ...p, internal_notes: e.target.value }))} /></section>
    </fieldset>
    {!done && problemsFor(r).length > 0 && <p className="text-sm text-muted-foreground">Before completing: {problemsFor(r).join(" · ")}</p>}
    <div className="sticky bottom-0 z-10 flex flex-wrap justify-end gap-2 border-t bg-background/95 py-3 backdrop-blur">{r.id && <Button asChild variant="outline"><a href={`${printPath}/${r.id}`} target="_blank" rel="noopener noreferrer"><ExternalLink className="mr-2 h-4 w-4" />Preview / Print</a></Button>}{done ? <Button disabled={busy} variant="outline" onClick={() => save.mutate("draft")}>Reopen as Draft</Button> : <><Button disabled={busy} variant="outline" onClick={() => save.mutate("draft")}><Save className="mr-2 h-4 w-4" />Save as Draft</Button><Button disabled={busy} onClick={() => save.mutate("completed")}><CheckCircle2 className="mr-2 h-4 w-4" />Mark Completed</Button></>}</div>
  </div>;
}