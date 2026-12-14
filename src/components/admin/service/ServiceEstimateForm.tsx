import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { CheckCircle2, CircleAlert, ExternalLink, Loader2, Mail, Plus, Save, Search, Trash2 } from "lucide-react";
import { usePartsMatrix } from "@/hooks/usePartsMatrix";
import PartsFilterDialog from "./PartsFilterDialog";
import FieldServiceSections from "./FieldServiceSections";
import { customerForAppointment, shipBillBlocks } from "@/lib/appointmentCustomer";
import {
  EstimateCustomer, EstimateEquipment, EstimateHeader, EstimateInternal, EstimateLine, EstimateOption, FINANCIAL_TERMS, LineInternal,
  MODE_LABEL, OptionMode, EstimateKind, KIND_LABEL, kindOf, optionProgress, progressText, slotFilled, SourcingResponse, blankLine, cleanOptions, estimateSendBlockers, estimateSummary, isBundle,
  lineLabels, lineTotal, money, newOption, optionTotal, responseSummary, statusLabel,
  EstimateField, PAYMENT_TERMS, fieldCharges, termsDeposit,
} from "@/lib/serviceEstimate";

interface Row {
  id?: string; kind?: EstimateKind; estimate_number?: string | null; company_id?: string | null; appointment_id?: string | null; customer_id?: string | null;
  customer: EstimateCustomer; header: EstimateHeader; equipment: EstimateEquipment; options: EstimateOption[];
  chosen_option?: string | null; deposit?: number | null; customer_notes?: string | null; internal: EstimateInternal; field: EstimateField;
  status?: string; public_token?: string; sent_at?: string | null; approved_at?: string | null; approved_name?: string | null; declined_at?: string | null; declined_name?: string | null; created_at?: string; updated_at?: string;
}
const empty = (): Row => ({ customer: {}, header: { financial_terms: "C.O.D" }, equipment: {}, options: [newOption("individual")], internal: {}, field: {}, status: "draft" });
const stamp = (d?: string | null) => (d ? new Date(d).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }) : "");
const titleCase = (s?: string | null) => (s || "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
const MODES: OptionMode[] = ["individual", "bundle2", "bundle3", "maintenance"];
const HEADER_FIELDS: [keyof EstimateHeader, string][] = [
  ["date", "Date"], ["ticket_number", "Ticket Number"], ["ticket_type", "Ticket Type"], ["location_type", "Location Type"],
  ["provided_by", "Provided By"], ["we_installed", "We Installed Location"],
];

async function staffName() {
  const { data } = await supabase.auth.getUser();
  if (!data.user) return "";
  const { data: emp } = await supabase.from("employees").select("first_name, last_name").ilike("email_address", data.user.email || "").limit(1).maybeSingle();
  if (emp) return [emp.first_name, emp.last_name].filter(Boolean).join(" ");
  const { data: prof } = await supabase.from("profiles").select("display_name").eq("user_id", data.user.id).maybeSingle();
  return prof?.display_name || data.user.email || "";
}

/** New Service Repair Estimate: started from an appointment, built from single items or repair bundles. */
export default function ServiceEstimateForm() {
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const editId = params.get("edit");
  const appointmentId = params.get("appointment");
  const [e, setE] = useState<Row>(() => ({ ...empty(), kind: kindOf(params.get("kind")) }));
  const kind = kindOf(e.kind);
  const { matrix } = usePartsMatrix(kind);
  const [filterLine, setFilterLine] = useState<{ optionId: string; line: EstimateLine } | null>(null);
  const started = useRef(false);
  const latest = useRef(e);
  latest.current = e;
  const set = (patch: Partial<Row>) => setE((p) => ({ ...p, ...patch }));

  const { data: loaded, isLoading } = useQuery({
    queryKey: ["service-estimate", editId], enabled: !!editId,
    queryFn: async () => {
      const { data, error } = await supabase.from("service_estimates" as any).select("*").eq("id", editId).maybeSingle();
      if (error) throw error;
      return data as any;
    },
  });
  useEffect(() => {
    if (loaded) setE({ ...empty(), ...loaded, kind: kindOf(loaded.kind), customer: loaded.customer || {}, header: loaded.header || {}, equipment: loaded.equipment || {}, options: loaded.options || [], internal: loaded.internal || {}, field: loaded.field || {} });
  }, [loaded]);

  const { data: company } = useQuery({
    queryKey: ["service-estimate-company", e.company_id], enabled: !!e.company_id,
    queryFn: async () => (await supabase.from("companies").select("id, name, company_phone, company_email_primary").eq("id", e.company_id!).maybeSingle()).data,
  });
  const { data: units = [] } = useQuery({
    queryKey: ["service-estimate-units", e.customer_id], enabled: !!e.customer_id,
    queryFn: async () => (await supabase.from("installation_records").select("id, brand_name, model_number, item_type, category, install_date")
      .eq("customer_id", e.customer_id!).order("install_date", { ascending: false }).limit(30)).data || [],
  });
  const { data: requests = [], refetch: refetchRequests } = useQuery({
    queryKey: ["service-estimate-sourcing", e.id], enabled: !!e.id,
    refetchInterval: (q) => ((q.state.data as any[]) || []).some((r) => r.status === "pending") ? 20000 : false,
    queryFn: async () => ((await supabase.from("sourcing_requests" as any).select("id, vendor_name, line_id, part, status, response, sent_at, sent_via, responded_at")
      .eq("service_estimate_id", e.id).order("created_at")).data as any[]) || [],
  });

  const persist = async (): Promise<any> => {
    const cur = latest.current;
    const row = {
      company_id: cur.company_id || null, appointment_id: cur.appointment_id || null, customer_id: cur.customer_id || null,
      customer: cur.customer, header: cur.header, equipment: cur.equipment, options: cleanOptions(cur.options),
      chosen_option: cur.chosen_option || null, deposit: cur.deposit ?? null, customer_notes: cur.customer_notes?.trim() || null, internal: cur.internal, field: cur.field || {},
    };
    let res;
    if (cur.id) res = await supabase.from("service_estimates" as any).update(row as any).eq("id", cur.id).select().single();
    else {
      const { data: u } = await supabase.auth.getUser();
      res = await supabase.from("service_estimates" as any).insert({ ...row, kind: kindOf(cur.kind), created_by: u.user?.id || null } as any).select().single();
    }
    if (res.error) throw res.error;
    const saved: any = res.data;
    setE((p) => ({ ...p, id: saved.id, estimate_number: saved.estimate_number, public_token: saved.public_token, status: saved.status, sent_at: saved.sent_at, created_at: saved.created_at, updated_at: saved.updated_at }));
    latest.current = { ...latest.current, id: saved.id, public_token: saved.public_token };
    if (!editId) setParams((prev) => { const n = new URLSearchParams(prev); n.set("edit", saved.id); n.delete("appointment"); return n; }, { replace: true });
    qc.invalidateQueries({ queryKey: ["service-estimates"] });
    return saved;
  };

  // Opened from an appointment: fill everything we already know and create the draft so it has its number.
  useEffect(() => {
    if (editId || !appointmentId || started.current) return;
    started.current = true;
    (async () => {
      try {
        const { data: appt } = await supabase.from("appointments").select("*").eq("id", appointmentId).maybeSingle();
        if (!appt) return toast.error("That appointment could not be found");
        const cust = await customerForAppointment(appt);
        const fallback = { name: appt.customer_name, street: appt.customer_address || "", city_state_zip: "" };
        const blocks = cust ? shipBillBlocks(cust) : { ship_to: fallback, bill_to: fallback };
        const { count } = cust
          ? await supabase.from("installation_records").select("id", { count: "exact", head: true }).eq("customer_id", cust.id)
          : { count: 0 };
        const next: Row = {
          ...empty(), kind: kindOf(params.get("kind")), company_id: appt.company_id, appointment_id: appt.id, customer_id: cust?.id || null,
          customer: { name: appt.customer_name, account_number: cust?.account_number || "", phone: appt.customer_phone || cust?.phone || "", email: appt.customer_email || cust?.email || "", ...blocks },
          header: {
            date: new Date().toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" }).replace(/\//g, "-"),
            ticket_number: (appt as any).appointment_number || "", ticket_type: appt.visit_type || (kindOf(params.get("kind")) === "installation" ? "New Installation" : "Service/Repair"), financial_terms: "C.O.D",
            location_type: titleCase(appt.appointment_type), provided_by: await staffName(), we_installed: count ? "Yes - See BIOS" : "No",
          },
        };
        latest.current = next;
        setE(next);
        await persist();
      } catch (err) {
        toast.error((err as Error).message);
      }
    })();
  }, [appointmentId, editId]);

  const save = useMutation({
    mutationFn: persist,
    onSuccess: (s) => toast.success(`Saved ${s.estimate_number} · ${stamp(s.updated_at)}`),
    onError: (err: any) => toast.error(err.message),
  });

  const send = useMutation({
    mutationFn: async () => {
      const missing = estimateSendBlockers(latest.current);
      if (missing.length) throw new Error(missing.join(". "));
      const saved = await persist();
      const cur = latest.current;
      const extras = fieldCharges(cur.field).total;
      const sum = estimateSummary(cur.options, cur.chosen_option, cur.deposit, extras);
      const { error } = await supabase.functions.invoke("send-transactional-email", {
        body: {
          templateName: "service-repair-estimate", recipientEmail: cur.customer.email, idempotencyKey: `sre-${saved.id}-${Date.now()}`,
          fromEmail: company?.company_email_primary || "master@hcshvac.com", fromName: company?.name || "HCS Inc.",
          templateData: {
            kind: kindOf(cur.kind), customerName: cur.customer.name, companyName: company?.name, companyPhone: company?.company_phone,
            estimateNumber: saved.estimate_number, ticketNumber: cur.header.ticket_number, providedBy: cur.header.provided_by,
            options: cleanOptions(cur.options).map((o) => ({
              title: MODE_LABEL[o.mode],
              items: o.lines.filter((l) => l.name).map((l) => l.labor ? l.description : `${l.qty} × ${l.name}${l.description ? ` — ${l.description}` : ""}${isBundle(o.mode) ? " (included)" : ""}`),
              total: money(optionTotal(o) + extras),
            })),
            deposit: sum.deposit > 0 ? money(sum.deposit) : undefined,
            link: `${window.location.origin}/service-estimate-approval/${saved.public_token}`,
          },
        },
      });
      if (error) throw new Error(`Saved, but the email could not be sent: ${error.message}`);
      const { data: after, error: upErr } = await supabase.from("service_estimates" as any).update({ status: "sent", sent_at: new Date().toISOString(), approved_at: null, approved_name: null, declined_at: null, declined_name: null } as any).eq("id", saved.id).select().single();
      if (upErr) throw upErr;
      setE((p) => ({ ...p, status: (after as any).status, sent_at: (after as any).sent_at, approved_at: null, approved_name: null, declined_at: null, declined_name: null, updated_at: (after as any).updated_at }));
      return after as any;
    },
    onSuccess: (s) => toast.success(`${s.estimate_number} emailed to ${latest.current.customer.email} · ${stamp(s.sent_at)}`),
    onError: (err: any) => toast.error(err.message),
  });

  const setOption = (id: string, fn: (o: EstimateOption) => EstimateOption) => setE((p) => ({ ...p, options: p.options.map((o) => (o.id === id ? fn(o) : o)) }));
  const setLine = (optionId: string, lineId: string, patch: Partial<EstimateLine>) =>
    setOption(optionId, (o) => ({ ...o, lines: o.lines.map((l) => (l.id === lineId ? { ...l, ...patch } : l)) }));
  const setInternal = (lineId: string, patch: LineInternal) =>
    setE((p) => ({ ...p, internal: { ...p.internal, lines: { ...(p.internal.lines || {}), [lineId]: { ...(p.internal.lines?.[lineId] || {}), ...patch } } } }));
  const setCust = (patch: Partial<EstimateCustomer>) => setE((p) => ({ ...p, customer: { ...p.customer, ...patch } }));
  const setHead = (patch: Partial<EstimateHeader>) => setE((p) => ({ ...p, header: { ...p.header, ...patch } }));
  const setEquip = (patch: Partial<EstimateEquipment>) => setE((p) => ({ ...p, equipment: { ...p.equipment, ...patch } }));

  const charges = fieldCharges(e.field);
  const sum = estimateSummary(e.options, e.chosen_option, e.deposit, charges.total);
  const setField = (patch: Partial<EstimateField>) => setE((p) => ({ ...p, field: { ...p.field, ...patch } }));
  const busy = save.isPending || send.isPending;
  const link = e.public_token ? `/service-estimate/${e.public_token}` : "";

  if (editId && isLoading) return <div className="flex justify-center p-10"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  const addressBlock = (k: "ship_to" | "bill_to", title: string) => (
    <div className="space-y-1.5 rounded-md border p-3">
      <div className="text-sm font-semibold">{title}</div>
      {(["name", "street", "city_state_zip"] as const).map((fld) => (
        <Input key={fld} aria-label={`${title} ${fld.replace(/_/g, " ")}`} value={e.customer[k]?.[fld] || ""} maxLength={160}
          placeholder={fld === "name" ? "Name" : fld === "street" ? "Street" : "City, state ZIP"}
          onChange={(ev) => setCust({ [k]: { ...(e.customer[k] || {}), [fld]: ev.target.value } })} />
      ))}
    </div>
  );

  return (
    <div className="compact-form space-y-4 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">New {KIND_LABEL[kind]}</h1>
          <p className="text-sm text-muted-foreground">
            {e.created_at ? `Created ${stamp(e.created_at)} · Last saved ${stamp(e.updated_at)}${e.sent_at ? ` · Sent ${stamp(e.sent_at)}` : ""}` : "Not saved yet"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {e.estimate_number && <Badge variant="outline">Estimate # {e.estimate_number}</Badge>}
          <Badge className={e.status === "approved" ? "bg-success text-success-foreground hover:bg-success" : ""} variant={e.status === "draft" || !e.status ? "secondary" : "default"}>{statusLabel(e.status)}</Badge>
          <Button variant="outline" size="sm" asChild><Link to="/admin/service-estimates">All estimates</Link></Button>
        </div>
      </div>

      {e.status === "declined" && <div role="status" className="rounded-md border border-destructive/50 p-3 text-sm">Declined by {e.declined_name} · {stamp(e.declined_at)}. Use Email Again to request a fresh decision after revisions.</div>}
      {e.status === "approved" && (
        <div role="status" data-testid="approval-banner" className="flex items-start gap-2 rounded-md border border-success/50 bg-success/10 px-3 py-2 text-sm text-success">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <b>Approved online by {e.approved_name} · {stamp(e.approved_at)}</b>
            {e.options.length > 1 && e.chosen_option && <> — chose option {e.options.findIndex((o) => o.id === e.chosen_option) + 1}</>}
            <div className="text-xs">The customer approved the estimate as it was then. If you change it, use Email Again so they can approve the new version.</div>
          </div>
        </div>
      )}

      <Card>
        <CardContent className="space-y-3 pt-4">
          <div className="grid gap-3 md:grid-cols-2">
            {addressBlock("ship_to", "Ship To")}
            {addressBlock("bill_to", "Bill To")}
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <div><Label htmlFor="sre-phone">Phone</Label><Input id="sre-phone" value={e.customer.phone || ""} maxLength={30} onChange={(ev) => setCust({ phone: ev.target.value })} /></div>
            <div><Label htmlFor="sre-email">Email</Label><Input id="sre-email" type="email" value={e.customer.email || ""} maxLength={160} onChange={(ev) => setCust({ email: ev.target.value })} /></div>
            <div><Label htmlFor="sre-acct">Customer ID</Label><Input id="sre-acct" value={e.customer.account_number || ""} maxLength={40} onChange={(ev) => setCust({ account_number: ev.target.value })} /></div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            {HEADER_FIELDS.slice(0, 3).map(([k, label]) => (
              <div key={k}><Label htmlFor={`sre-${k}`}>{label}</Label><Input id={`sre-${k}`} value={e.header[k] || ""} maxLength={60} onChange={(ev) => setHead({ [k]: ev.target.value })} /></div>
            ))}
            <div>
              <Label>Financial Terms</Label>
              <Select value={e.header.financial_terms || "C.O.D"} onValueChange={(v) => setHead({ financial_terms: v })}>
                <SelectTrigger aria-label="Financial Terms"><SelectValue /></SelectTrigger>
                <SelectContent>{FINANCIAL_TERMS.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {HEADER_FIELDS.slice(3).map(([k, label]) => (
              <div key={k}><Label htmlFor={`sre-${k}`}>{label}</Label><Input id={`sre-${k}`} value={e.header[k] || ""} maxLength={60} onChange={(ev) => setHead({ [k]: ev.target.value })} /></div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Applies to</CardTitle></CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-4">
          {units.length > 0 && (
            <div>
              <Label>Choose different unit</Label>
              <Select value="" onValueChange={(id) => {
                const u: any = units.find((x: any) => x.id === id);
                if (u) setEquip({ model: u.model_number || "", description: [u.brand_name, u.item_type].filter(Boolean).join(" "), category: e.equipment.category });
              }}>
                <SelectTrigger aria-label="Choose different unit"><SelectValue placeholder={`${units.length} unit${units.length === 1 ? "" : "s"} on file`} /></SelectTrigger>
                <SelectContent>
                  {units.map((u: any) => <SelectItem key={u.id} value={u.id}>{[u.model_number, u.brand_name, u.item_type].filter(Boolean).join(" · ") || "Unit"}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          <div><Label htmlFor="sre-model">Model number</Label><Input id="sre-model" value={e.equipment.model || ""} maxLength={80} onChange={(ev) => setEquip({ model: ev.target.value })} placeholder="e.g. TUD08080BU41ZN" /></div>
          <div><Label htmlFor="sre-unit">Unit description</Label><Input id="sre-unit" value={e.equipment.description || ""} maxLength={160} onChange={(ev) => setEquip({ description: ev.target.value })} placeholder="e.g. 80% Trane 80k BTU Up-flow" /></div>
          <div>
            <Label>Equipment type</Label>
            <Select value={e.equipment.category || ""} onValueChange={(v) => setEquip({ category: v })}>
              <SelectTrigger aria-label="Equipment type"><SelectValue placeholder="Choose" /></SelectTrigger>
              <SelectContent>{matrix.map((c) => <SelectItem key={c.category} value={c.category}>{c.category}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <FieldServiceSections field={e.field} onChange={setField} report={e.internal.report || {}}
        onReport={(patch) => setE((p) => ({ ...p, internal: { ...p.internal, report: { ...(p.internal.report || {}), ...patch } } }))} />

      {e.options.map((o, i) => (
        <div key={o.id} className="space-y-2">
          {i > 0 && <div className="text-center text-xl font-extrabold italic text-destructive">OR</div>}
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
              <CardTitle className="text-base">{e.options.length > 1 ? `Option ${i + 1} — ` : ""}{MODE_LABEL[o.mode]}</CardTitle>
              <div className="flex items-center gap-2">
                {e.options.length > 1 && (
                  <label className="flex items-center gap-1.5 text-sm">
                    <Checkbox checked={sum.chosenId === o.id && !!e.chosen_option} onCheckedChange={(c) => set({ chosen_option: c ? o.id : null })} /> Customer chose this
                  </label>
                )}
                <Button type="button" size="icon" variant="ghost" aria-label={`Remove option ${i + 1}`} disabled={e.options.length === 1}
                  onClick={() => set({ options: e.options.filter((x) => x.id !== o.id), chosen_option: e.chosen_option === o.id ? null : e.chosen_option })}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {isBundle(o.mode) && (() => {
                const pr = optionProgress(o);
                return (
                  <div role="status" data-testid="bundle-progress"
                    className={`flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium ${pr.remaining ? "border-destructive/50 bg-destructive/10 text-destructive" : "border-success/50 bg-success/10 text-success"}`}>
                    {pr.remaining ? <CircleAlert className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                    {progressText(o)}
                  </div>
                );
              })()}
              {o.lines.map((l) => {
                const lab = lineLabels(o, l);
                const lineReqs = requests.filter((r) => r.line_id === l.id);
                const priv = e.internal.lines?.[l.id];
                return (
                  <div key={l.id} data-slot={l.labor ? "labor" : slotFilled(l) ? "filled" : "needed"}
                    className={`rounded-md border p-2 ${l.labor ? "" : slotFilled(l) ? "border-l-4 border-success/60 border-l-success" : "border-l-4 border-destructive/60 border-l-destructive bg-destructive/5"}`}>
                    <div className="grid grid-cols-12 items-end gap-2">
                      <div className="col-span-3 md:col-span-1">
                        <Label className="text-xs">QTY</Label>
                        <Input aria-label="Quantity" type="number" min={1} value={l.qty} onChange={(ev) => setLine(o.id, l.id, { qty: Math.max(1, parseInt(ev.target.value, 10) || 1) })} />
                      </div>
                      <div className="col-span-9 md:col-span-2">
                        <Label className="text-xs">Item Name</Label>
                        <Input aria-label="Item name" value={l.name} maxLength={120} onChange={(ev) => setLine(o.id, l.id, { name: ev.target.value })} />
                      </div>
                      <div className="col-span-6 md:col-span-2">
                        <Label className="text-xs">SKU/MFG/UPC</Label>
                        <Input aria-label="SKU, MFG or UPC" value={l.sku} maxLength={120} onChange={(ev) => setLine(o.id, l.id, { sku: ev.target.value })} />
                      </div>
                      <div className="col-span-6 md:col-span-4">
                        <Label className="text-xs">Short Description</Label>
                        <Input aria-label="Short description" value={l.description} maxLength={300} onChange={(ev) => setLine(o.id, l.id, { description: ev.target.value })} />
                      </div>
                      <div className="col-span-6 md:col-span-1">
                        <Label className="text-xs">Price</Label>
                        {isBundle(o.mode)
                          ? <div className="flex h-9 items-center justify-center rounded-md border bg-muted/50 text-xs font-semibold">{lab.price}</div>
                          : <Input aria-label="Price" inputMode="decimal" value={l.price ?? ""} placeholder="0.00"
                              onChange={(ev) => setLine(o.id, l.id, { price: ev.target.value === "" ? null : Math.max(0, parseFloat(ev.target.value) || 0) })} />}
                      </div>
                      <div className="col-span-6 md:col-span-2">
                        <Label className="text-xs">Total</Label>
                        <div className="flex h-9 items-center justify-center rounded-md border bg-muted/50 text-sm font-semibold">{isBundle(o.mode) ? lab.total : money(lineTotal(l))}</div>
                      </div>
                    </div>
                    {!l.labor && (
                      <div className="mt-2 flex flex-wrap items-center gap-3">
                        {slotFilled(l)
                          ? <Badge className="bg-success text-success-foreground hover:bg-success"><CheckCircle2 className="mr-1 h-3.5 w-3.5" />Selected</Badge>
                          : <Badge variant="destructive"><CircleAlert className="mr-1 h-3.5 w-3.5" />Needs a selection</Badge>}
                        <label className="flex items-center gap-1.5 text-sm" title="Special order part">
                          <Checkbox checked={l.special_order} onCheckedChange={(c) => setLine(o.id, l.id, { special_order: !!c })} /> S/O
                        </label>
                        <Button type="button" size="sm" variant="outline" onClick={() => setFilterLine({ optionId: o.id, line: l })}>
                          <Search className="mr-1 h-4 w-4" /> {kind === "installation" ? "Materials & Parts Filter" : "Parts Filter"} / Vendor P&amp;A
                        </Button>
                        {l.specs && <span className="text-xs text-muted-foreground">{[l.part_type, l.specs].filter(Boolean).join(" · ")}</span>}
                        <div className="ml-auto flex items-center gap-2">
                          <span className="text-xs font-semibold text-destructive">Staff only — our cost</span>
                          <Input aria-label="Our cost (staff only)" className="h-8 w-24 border-destructive/50 text-destructive" inputMode="decimal" value={priv?.our_cost ?? ""}
                            onChange={(ev) => setInternal(l.id, { our_cost: ev.target.value === "" ? null : Math.max(0, parseFloat(ev.target.value) || 0) })} />
                          {priv?.vendor && <span className="text-xs text-destructive">{priv.vendor}</span>}
                          {o.lines.length > 1 && (
                            <Button type="button" size="icon" variant="ghost" aria-label="Remove line" onClick={() => setOption(o.id, (x) => ({ ...x, lines: x.lines.filter((y) => y.id !== l.id) }))}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          )}
                        </div>
                      </div>
                    )}
                    {lineReqs.length > 0 && (
                      <div className="mt-2 space-y-1 rounded bg-destructive/5 p-2 text-xs">
                        <div className="font-semibold text-destructive">Vendor price &amp; availability (staff only)</div>
                        {lineReqs.map((r) => {
                          const resp = r.response as SourcingResponse | null;
                          return (
                            <div key={r.id} className="flex flex-wrap items-center gap-2">
                              <span className="font-medium">{r.vendor_name}</span>
                              {r.status === "answered"
                                ? <><Badge>Answered</Badge><span>{responseSummary(resp)}{resp?.notes ? ` · “${resp.notes}”` : ""} · {resp?.completed_by}, {resp?.branch} · {stamp(r.responded_at)}</span></>
                                : r.status === "not_sent" ? <Badge variant="destructive">Not sent</Badge>
                                : <><Badge variant="outline">Waiting</Badge><span>sent by {r.sent_via} {stamp(r.sent_at)}</span></>}
                              {resp?.cost ? (
                                <Button type="button" size="sm" variant="outline" className="h-6 px-2 text-xs"
                                  onClick={() => { setInternal(l.id, { our_cost: resp.cost, vendor: r.vendor_name, noted_at: r.responded_at }); if (resp.availability === "special_order") setLine(o.id, l.id, { special_order: true }); }}>
                                  Use this cost
                                </Button>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Button type="button" variant="outline" size="sm" onClick={() => setOption(o.id, (x) => {
                  const at = x.lines.findIndex((y) => y.labor);
                  const lines = [...x.lines]; lines.splice(at < 0 ? lines.length : at, 0, blankLine());
                  return { ...x, lines };
                })}>
                  <Plus className="mr-1 h-4 w-4" /> Add Another
                </Button>
                {isBundle(o.mode) ? (
                  <div className="flex items-center gap-2">
                    <Label htmlFor={`bundle-${o.id}`} className="font-semibold">Bundle price</Label>
                    <Input id={`bundle-${o.id}`} className="w-32" inputMode="decimal" value={o.bundle_price ?? ""} placeholder="0.00"
                      onChange={(ev) => setOption(o.id, (x) => ({ ...x, bundle_price: ev.target.value === "" ? null : Math.max(0, parseFloat(ev.target.value) || 0) }))} />
                  </div>
                ) : <div className="text-sm font-semibold">Option total: {money(optionTotal(o))}</div>}
              </div>
            </CardContent>
          </Card>
        </div>
      ))}

      <Card>
        <CardContent className="flex flex-wrap items-center gap-2 pt-4">
          <span className="text-sm font-medium">Add an option:</span>
          {MODES.map((m) => (
            <Button key={m} type="button" variant="outline" size="sm" onClick={() => set({ options: [...e.options, newOption(m)] })}>
              <Plus className="mr-1 h-4 w-4" /> {MODE_LABEL[m]}
            </Button>
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Notes for the customer</CardTitle></CardHeader>
          <CardContent>
            <Textarea rows={4} maxLength={2000} value={e.customer_notes || ""} onChange={(ev) => set({ customer_notes: ev.target.value })} placeholder="Printed on the estimate" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-2 pt-4 text-sm">
            {charges.lines.map((l) => (
              <div key={l.label} className="flex items-center justify-between text-muted-foreground"><span>{l.label}</span><span>{money(l.amount)}</span></div>
            ))}
            <div className="flex items-center justify-between"><span>Summary Total</span><b data-testid="summary-total">{money(sum.total)}</b></div>
            <div className="flex items-center justify-between gap-3">
              <Label>Deposit terms of payment</Label>
              <Select value={e.field.terms || ""} onValueChange={(v) => setE((p) => ({ ...p, field: { ...p.field, terms: v }, deposit: termsDeposit(sum.total, v) }))}>
                <SelectTrigger aria-label="Deposit terms of payment" className="w-32"><SelectValue placeholder="Choose" /></SelectTrigger>
                <SelectContent>{PAYMENT_TERMS.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="sre-deposit">Deposit Amount</Label>
              <Input id="sre-deposit" className="w-32 text-right" inputMode="decimal" value={e.deposit ?? ""} placeholder="0.00"
                onChange={(ev) => set({ deposit: ev.target.value === "" ? null : Math.max(0, parseFloat(ev.target.value) || 0) })} />
            </div>
            <div className="flex items-center justify-between"><span>Balance</span><b>{money(sum.balance)}</b></div>
            <div className="flex items-center justify-between border-t pt-2"><span>Final Due Upon Completion</span><b>{money(sum.finalDue)}</b></div>
            {e.options.length > 1 && !e.chosen_option && <p className="text-xs text-muted-foreground">Showing option 1 until you tick the option the customer chose.</p>}
          </CardContent>
        </Card>
      </div>

      <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center justify-end gap-2 border-t bg-background/95 px-4 py-3 backdrop-blur">
        {e.id && <Button variant="outline" size="sm" asChild><Link to={`/admin/estimate-approvals?estimate=${e.id}`}>Approval Form</Link></Button>}
        {link && <Button variant="ghost" size="sm" asChild><a href={link} target="_blank" rel="noopener noreferrer"><ExternalLink className="mr-1 h-4 w-4" />Preview / Print</a></Button>}
        <Button variant="outline" disabled={busy} onClick={() => save.mutate()}>
          {save.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}Save as Draft
        </Button>
        <Button disabled={busy} onClick={() => send.mutate()}>
          {send.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Mail className="mr-2 h-4 w-4" />}{e.status === "sent" || e.status === "approved" || e.status === "declined" ? "Email Again" : "Email to Customer"}
        </Button>
      </div>

      <PartsFilterDialog
        open={!!filterLine}
        onOpenChange={(o) => { if (!o) setFilterLine(null); }}
        line={filterLine?.line || null}
        equipment={e.equipment}
        matrix={matrix}
        ensureSaved={async () => { try { return (await persist()).id as string; } catch (err) { toast.error((err as Error).message); return null; } }}
        onApply={(patch, internal) => {
          if (!filterLine) return;
          const next = { ...latest.current, options: latest.current.options.map((o) => o.id !== filterLine.optionId ? o : { ...o, lines: o.lines.map((l) => (l.id === filterLine.line.id ? { ...l, ...patch } : l)) }) };
          if (internal) next.internal = { ...next.internal, lines: { ...(next.internal.lines || {}), [filterLine.line.id]: { ...(next.internal.lines?.[filterLine.line.id] || {}), ...internal } } };
          latest.current = next;
          setE(next);
        }}
        onSent={() => refetchRequests()}
      />
    </div>
  );
}
