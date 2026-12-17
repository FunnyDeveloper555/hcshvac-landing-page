import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { CheckCircle2, ExternalLink, Loader2, Save, Trash2, Upload, Video } from "lucide-react";
import { customerForAppointment, shipBillBlocks } from "@/lib/appointmentCustomer";
import { useAdminLog } from "@/hooks/useAdminLog";
import { useReportPhotos } from "@/hooks/useReportPhotos";
import { EstimateCustomer, VISIT_NATURES } from "@/lib/serviceEstimate";
import {
  DECLINE_REASONS, FIELD_REPORT_TYPES, FieldReportData, FieldReportType, MAX_REPORT_FILE_MB, REPORT_STORES, ReportModeProps, ReportPhoto, WARRANTY_COLUMNS, WARRANTY_GUIDELINES, WarrantyItem,
  cleanReportData, defaultPhotoTitle, declineReasons, reportStoreKind, rightToRepairText, warrantyItemFromInstall, warrantyText, reportPhotoPath, reportProblems, reportSections, reportTitle, reportType,
} from "@/lib/fieldReport";

interface Row {
  id?: string; report_number?: string | null; report_type: FieldReportType; company_id?: string | null; appointment_id?: string | null; customer_id?: string | null;
  customer: EstimateCustomer; data: FieldReportData; photos: ReportPhoto[]; internal_notes?: string | null;
  status?: string; completed_at?: string | null; created_at?: string; updated_at?: string;
}
const today = () => new Date().toLocaleDateString("en-CA");
const empty = (type?: string | null): Row => ({ report_type: reportType(type), customer: {}, data: { visit_date: today() }, photos: [], status: "draft" });
const stamp = (d?: string | null) => (d ? new Date(d).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }) : "");

async function staffName() {
  const { data } = await supabase.auth.getUser();
  if (!data.user) return "";
  const { data: emp } = await supabase.from("employees").select("first_name, last_name").ilike("email_address", data.user.email || "").limit(1).maybeSingle();
  if (emp) return [emp.first_name, emp.last_name].filter(Boolean).join(" ");
  const { data: prof } = await supabase.from("profiles").select("display_name").eq("user_id", data.user.id).maybeSingle();
  return prof?.display_name || data.user.email || "";
}

/** Field Service Report: the paper Technician Field Notes and Inspection Report, started from an appointment. */
export default function FieldServiceReportForm(mode: ReportModeProps) {
  const { buyerSeller = false, rightToRepair = false } = mode;
  const storeKind = reportStoreKind(mode);
  const { table, listPath, printPath, entity } = REPORT_STORES[storeKind];
  const decline = storeKind === "decline";
  const warranty = storeKind === "warranty";
  /** Every kind except the technician's Field Service Report is one fixed document with its own company picker. */
  const standalone = storeKind !== "field";
  /** The wording a new document of this kind starts with. */
  const templateText = (company?: string | null) => (rightToRepair ? rightToRepairText(company || "our company") : warranty ? warrantyText(company || "Our company") : "");
  const qc = useQueryClient();
  const { logAction } = useAdminLog();
  const [params, setParams] = useSearchParams();
  const initialType = standalone ? storeKind : params.get("type");
  const editId = params.get("edit");
  const appointmentId = params.get("appointment");
  const [r, setR] = useState<Row>(() => empty(initialType));
  const [uploading, setUploading] = useState(false);
  const started = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const latest = useRef(r);
  latest.current = r;
  const change = (fn: (p: Row) => Row) => { latest.current = fn(latest.current); setR(latest.current); };
  const setData = (patch: Partial<FieldReportData>) => change((p) => ({ ...p, data: { ...p.data, ...patch } }));
  const setCust = (patch: Partial<EstimateCustomer>) => change((p) => ({ ...p, customer: { ...p.customer, ...patch } }));
  const setShip = (patch: { street?: string; city_state_zip?: string }) => change((p) => ({ ...p, customer: { ...p.customer, ship_to: { ...(p.customer.ship_to || {}), ...patch } } }));

  const { data: loaded, isLoading, isError } = useQuery({
    queryKey: [table, editId], enabled: !!editId,
    queryFn: async () => {
      const { data, error } = await supabase.from(table).select("*").eq("id", editId!).maybeSingle();
      if (error) throw error;
      return data as any;
    },
  });
  useEffect(() => {
    if (loaded && loaded.id !== latest.current.id) {
      change(() => ({ ...empty(), ...loaded, report_type: reportType(loaded.report_type), customer: loaded.customer || {}, data: loaded.data || {}, photos: Array.isArray(loaded.photos) ? loaded.photos : [] }));
    }
  }, [loaded]);

  const { data: companies = [] } = useQuery({ queryKey: ["buyer-report-companies"], enabled: standalone, staleTime: 30000, queryFn: async () => { const { data, error } = await supabase.from("companies").select("id, name").order("name"); if (error) throw error; return data || []; } });

  const { data: units = [] } = useQuery({
    queryKey: ["field-report-units", r.customer_id], enabled: !!r.customer_id,
    queryFn: async () => (await supabase.from("installation_records").select("id, brand_name, model_number, item_type, serial_number, equipment_warranty_years, labor_warranty_years")
      .eq("customer_id", r.customer_id!).order("install_date", { ascending: false }).limit(30)).data || [],
  });
  const { photos: shown } = useReportPhotos(r.photos);

  const persist = async (extra: Record<string, unknown> = {}): Promise<any> => {
    const cur = latest.current;
    const row = {
      report_type: cur.report_type, company_id: cur.company_id || null, appointment_id: cur.appointment_id || null, customer_id: cur.customer_id || null,
      customer: cur.customer, data: cleanReportData(cur.report_type, cur.data), photos: cur.photos, internal_notes: cur.internal_notes?.trim() || null, ...extra,
    };
    let res;
    if (cur.id) res = await supabase.from(table).update(row as any).eq("id", cur.id).select().single();
    else {
      const { data: u } = await supabase.auth.getUser();
      res = await supabase.from(table).insert({ ...row, created_by: u.user?.id || null } as any).select().single();
    }
    if (res.error) throw res.error;
    const saved: any = res.data;
    await logAction(cur.id ? "update" : "create", entity, saved.id, { report_number: saved.report_number });
    change((p) => ({ ...p, id: saved.id, report_number: saved.report_number, status: saved.status, completed_at: saved.completed_at, created_at: saved.created_at, updated_at: saved.updated_at }));
    if (!editId) setParams((prev) => { const n = new URLSearchParams(prev); n.set("edit", saved.id); n.delete("appointment"); n.delete("type"); return n; }, { replace: true });
    qc.invalidateQueries({ queryKey: [table] });
    qc.invalidateQueries({ queryKey: ["history-data"] });
    qc.invalidateQueries({ queryKey: ["field-report-print", table, saved.id] });
    return saved;
  };

  // Opened from an appointment: fill in everything already known and save the draft so it has its number.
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
        const technician = await staffName();
        const policyCompany = (rightToRepair || warranty) && appt.company_id ? (await supabase.from("companies").select("name").eq("id", appt.company_id).maybeSingle()).data?.name : null;
        change(() => ({
          ...empty(initialType), company_id: appt.company_id, appointment_id: appt.id, customer_id: cust?.id || null,
          customer: { name: appt.customer_name, account_number: cust?.account_number || "", phone: appt.customer_phone || cust?.phone || "", email: appt.customer_email || cust?.email || "", ...blocks },
          data: { visit_date: today(), technician, ...(templateText(policyCompany) ? { findings: templateText(policyCompany) } : {}) },
        }));
        await persist();
      } catch (err) {
        toast.error((err as Error).message);
      }
    })();
  }, [appointmentId, editId]);

  const save = useMutation({
    mutationFn: () => persist(),
    onSuccess: (s) => toast.success(`Saved ${s.report_number} · ${stamp(s.updated_at)}`),
    onError: (err: any) => toast.error(err.message),
  });
  const complete = useMutation({
    mutationFn: async () => {
      const missing = reportProblems(latest.current);
      if (missing.length) throw new Error(missing.join(". "));
      const saved = await persist({ status: "completed", completed_at: new Date().toISOString() });
      logAction("update", entity, saved.id, { report_number: saved.report_number, status: "completed" });
      return saved;
    },
    onSuccess: (s) => toast.success(`${s.report_number} completed · ${stamp(s.completed_at)}`),
    onError: (err: any) => toast.error(err.message),
  });
  const reopen = useMutation({
    mutationFn: () => persist({ status: "draft", completed_at: null }),
    onSuccess: (s) => toast.success(`${s.report_number} reopened as a draft`),
    onError: (err: any) => toast.error(err.message),
  });

  const addFiles = async (files: File[]) => {
    if (!files.length) return;
    const tooBig = files.find((f) => f.size > MAX_REPORT_FILE_MB * 1024 * 1024);
    if (tooBig) return toast.error(`${tooBig.name} is larger than ${MAX_REPORT_FILE_MB} MB`);
    setUploading(true);
    try {
      const id = latest.current.id || (await persist()).id;
      for (const file of files) {
        const path = reportPhotoPath(id, file.name);
        const { error } = await supabase.storage.from("appointment-files").upload(path, file, { contentType: file.type || undefined });
        if (error) throw error;
        change((p) => ({ ...p, photos: [...p.photos, { path, title: defaultPhotoTitle(file.name) }] }));
      }
      await persist();
      toast.success(files.length === 1 ? "File added" : `${files.length} files added`);
    } catch (err) {
      toast.error(`Upload failed: ${(err as Error).message}`);
      if (latest.current.id) await persist().catch(() => undefined);
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };
  const removePhoto = async (path: string) => {
    try {
      const { error } = await supabase.storage.from("appointment-files").remove([path]);
      if (error) throw error;
      change((p) => ({ ...p, photos: p.photos.filter((x) => x.path !== path) }));
      await persist();
    } catch (err) {
      toast.error(`Could not remove the file: ${(err as Error).message}`);
    }
  };

  if (editId && isLoading) return <div className="flex justify-center p-10"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (editId && (isError || loaded === null)) return <div className="p-10 text-center text-destructive">This report could not be found.</div>;

  const show = reportSections(r.report_type);
  const d = r.data;
  const companyName = (companies as any[]).find((co) => co.id === r.company_id)?.name;
  const reasons = declineReasons(d);
  const items: WarrantyItem[] = Array.isArray(d.items) ? d.items : [];
  const setItem = (i: number, patch: WarrantyItem) => setData({ items: items.map((x, n) => (n === i ? { ...x, ...patch } : x)) });
  const installed = (units as any[]).map(warrantyItemFromInstall).filter((u) => u.equipment || u.model);
  const notListed = installed.filter((u) => !items.some((x) => (x.serial || "") === (u.serial || "") && (x.model || "") === (u.model || "") && (x.equipment || "") === (u.equipment || "")));
  const done = r.status === "completed";
  const busy = save.isPending || complete.isPending || reopen.isPending || uploading;
  const missing = reportProblems(r);

  return (
    <div className="compact-form space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold" data-testid="report-title">{reportTitle(r.report_type)}</h1>
          <p className="text-sm text-muted-foreground">
            {r.created_at ? `Created ${stamp(r.created_at)} · Last saved ${stamp(r.updated_at)}${done ? ` · Completed ${stamp(r.completed_at)}` : ""}` : "Not saved yet"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm">Report # <b data-testid="report-number">{r.report_number || "—"}</b></span>
          <Badge className={done ? "bg-success text-success-foreground hover:bg-success" : ""} variant={done ? "default" : "secondary"}>{done ? "Completed" : "Draft"}</Badge>
          <Button variant="outline" size="sm" asChild><Link to={listPath}>All reports</Link></Button>
        </div>
      </div>

      {standalone && <Card><CardContent className="pt-4"><Label htmlFor="bs-company">Company</Label><select id="bs-company" className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm" value={r.company_id || ""} onChange={(e) => change((p) => ({ ...p, company_id: e.target.value || null, data: { ...p.data, ...(templateText("x") && !p.data.findings ? { findings: templateText((companies as any[]).find((co) => co.id === e.target.value)?.name) } : {}) } }))}><option value="">Select company</option>{companies.map((co) => <option key={co.id} value={co.id}>{co.name}</option>)}</select></CardContent></Card>}

      {!standalone && <Card>
        <CardHeader><CardTitle className="text-base">Report type</CardTitle></CardHeader>
        <CardContent>
          <div role="radiogroup" aria-label="Report type" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {FIELD_REPORT_TYPES.map((t) => (
              <button key={t.value} type="button" role="radio" aria-checked={r.report_type === t.value} data-testid={`type-${t.value}`}
                onClick={() => change((p) => ({ ...p, report_type: t.value }))}
                style={{ height: "auto", padding: "0.5rem 0.75rem" }}
                className={`rounded-md border p-3 text-left text-sm transition-colors ${r.report_type === t.value ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted/60"}`}>
                <div className="font-semibold">{t.label}</div>
                <div className="text-xs text-muted-foreground">{t.hint}</div>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">{buyerSeller ? "Buyer / client" : "Customer"}</CardTitle></CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1 sm:col-span-2"><Label htmlFor="fr-name">Name</Label><Input id="fr-name" value={r.customer.name || ""} maxLength={160} onChange={(e) => setCust({ name: e.target.value })} /></div>
            <div className="space-y-1"><Label htmlFor="fr-phone">Phone</Label><Input id="fr-phone" value={r.customer.phone || ""} maxLength={40} onChange={(e) => setCust({ phone: e.target.value })} /></div>
            <div className="space-y-1"><Label htmlFor="fr-email">Email</Label><Input id="fr-email" type="email" value={r.customer.email || ""} maxLength={160} onChange={(e) => setCust({ email: e.target.value })} /></div>
            <div className="space-y-1"><Label htmlFor="fr-street">{buyerSeller ? "Property address — street" : "Service address — street"}</Label><Input id="fr-street" value={r.customer.ship_to?.street || ""} maxLength={160} onChange={(e) => setShip({ street: e.target.value })} /></div>
            <div className="space-y-1"><Label htmlFor="fr-city">City, state ZIP</Label><Input id="fr-city" value={r.customer.ship_to?.city_state_zip || ""} maxLength={160} onChange={(e) => setShip({ city_state_zip: e.target.value })} /></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">{show.paper ? "Document date" : "Visit"}</CardTitle></CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {!show.paper && <><div className="space-y-1"><Label htmlFor="fr-tech">Technician</Label><Input id="fr-tech" value={d.technician || ""} maxLength={120} onChange={(e) => setData({ technician: e.target.value })} /></div>
            <div className="space-y-1"><Label htmlFor="fr-techphone">Technician phone</Label><Input id="fr-techphone" value={d.tech_phone || ""} maxLength={40} onChange={(e) => setData({ tech_phone: e.target.value })} /></div></>}
            <div className="space-y-1"><Label htmlFor="fr-date">{show.paper ? "Document date" : buyerSeller ? "Inspection date" : "Visit date"}</Label><Input id="fr-date" type="date" value={d.visit_date || ""} onChange={(e) => setData({ visit_date: e.target.value })} /></div>
            {!show.paper && <div className="space-y-1">
              <Label>Nature of visit</Label>
              <Select value={d.nature || "none"} onValueChange={(v) => setData({ nature: v === "none" ? "" : v })}>
                <SelectTrigger aria-label="Nature of visit"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Not stated</SelectItem>
                  {VISIT_NATURES.map((n) => <SelectItem key={n.value} value={n.value}>{n.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>}
            {show.equipment && (
              <div className="space-y-1 sm:col-span-2" data-testid="equipment">
                <Label htmlFor="fr-equipment">Equipment inspected</Label>
                <Input id="fr-equipment" list="fr-units" value={d.equipment || ""} maxLength={200} placeholder="Brand, model or system" onChange={(e) => setData({ equipment: e.target.value })} />
                <datalist id="fr-units">
                  {(units as any[]).map((u) => <option key={u.id} value={[u.brand_name, u.model_number, u.item_type].filter(Boolean).join(" ")} />)}
                </datalist>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {buyerSeller && <Card><CardHeader><CardTitle className="text-base">Seller / agent</CardTitle></CardHeader><CardContent><Label htmlFor="fr-seller">Seller / agent</Label><Input id="fr-seller" value={d.seller || ""} maxLength={200} onChange={(e) => setData({ seller: e.target.value })} /></CardContent></Card>}

      {show.basis && (
        <Card data-testid="basis">
          <CardHeader><CardTitle className="text-base">Report basis</CardTitle></CardHeader>
          <CardContent>
            <Textarea aria-label="Report basis" rows={3} maxLength={4000} value={d.basis || ""} placeholder="Why this inspection was done — for example annual cleaning and inspection, home sale, warranty claim"
              onChange={(e) => setData({ basis: e.target.value })} />
          </CardContent>
        </Card>
      )}

      {show.handoff && (
        <Card data-testid="handoff" className={r.report_type === "escalation" ? "border-destructive/60" : ""}>
          <CardHeader><CardTitle className="text-base">{r.report_type === "escalation" ? "Escalation" : "Transfer"}</CardTitle></CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1"><Label htmlFor="fr-to">{show.toLabel}</Label><Input id="fr-to" value={d.to || ""} maxLength={160} onChange={(e) => setData({ to: e.target.value })} /></div>
            <div className="space-y-1"><Label htmlFor="fr-next">Next step</Label><Input id="fr-next" value={d.next_step || ""} maxLength={300} onChange={(e) => setData({ next_step: e.target.value })} /></div>
            <div className="space-y-1 sm:col-span-2"><Label htmlFor="fr-reason">{show.reasonLabel}</Label><Textarea id="fr-reason" rows={2} maxLength={4000} value={d.reason || ""} onChange={(e) => setData({ reason: e.target.value })} /></div>
          </CardContent>
        </Card>
      )}

      {show.reasons && (
        <Card data-testid="decline-reasons">
          <CardHeader><CardTitle className="text-base">Reason for declining</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {DECLINE_REASONS.map((x) => (
              <label key={x.value} className="flex cursor-pointer items-center gap-2 text-sm">
                <input type="checkbox" className="h-4 w-4" checked={reasons.includes(x.value)}
                  onChange={(e) => setData({ reasons: e.target.checked ? [...reasons, x.value] : reasons.filter((v) => v !== x.value) })} />
                {x.label}
              </label>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle className="text-base" data-testid="findings-label">{show.findingsLabel}</CardTitle></CardHeader>
        <CardContent>
          {(rightToRepair || warranty) && <Button type="button" variant="outline" size="sm" className="mb-3" onClick={() => setData({ findings: templateText(companyName) })}>Use template wording</Button>}
          <Textarea aria-label={show.findingsLabel} rows={warranty ? 3 : decline ? 5 : 7} maxLength={10000} value={d.findings || ""} onChange={(e) => setData({ findings: e.target.value })} />
        </CardContent>
      </Card>

      {show.items && (
        <Card data-testid="warranty-items">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
            <CardTitle className="text-base">Equipment covered ({items.length})</CardTitle>
            <div className="flex flex-wrap gap-2">
              {notListed.length > 0 && <Button type="button" variant="outline" size="sm" onClick={() => setData({ items: [...items, ...notListed] })}>Add installed equipment ({notListed.length})</Button>}
              <Button type="button" variant="outline" size="sm" onClick={() => setData({ items: [...items, {}] })}>Add equipment</Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {!items.length && <p className="text-sm text-muted-foreground">No equipment yet. Add each unit with its model, serial number and warranty term{r.customer_id ? ", or pull it from this customer's installation history" : ""}.</p>}
            {items.map((it, i) => (
              <div key={i} className="grid gap-2 rounded-md border p-2 sm:grid-cols-2 lg:grid-cols-3" data-testid="warranty-item">
                {WARRANTY_COLUMNS.map((c) => (
                  <div key={c.key} className="space-y-1">
                    <Label htmlFor={`wi-${i}-${c.key}`}>{c.label}</Label>
                    <Input id={`wi-${i}-${c.key}`} value={it[c.key] || ""} maxLength={300} onChange={(e) => setItem(i, { [c.key]: e.target.value })} />
                  </div>
                ))}
                <div className="flex justify-end sm:col-span-2 lg:col-span-3">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setData({ items: items.filter((_, n) => n !== i) })}><Trash2 className="mr-1 h-4 w-4 text-destructive" />Remove</Button>
                </div>
              </div>
            ))}
            <div className="rounded-md bg-muted/60 p-3 text-sm">
              <div className="mb-1 font-semibold">Guidelines &amp; Manufacturer Compliance (printed on every document)</div>
              {WARRANTY_GUIDELINES.map((g) => <p key={g.label}><b>{g.label}</b> {g.text}</p>)}
            </div>
          </CardContent>
        </Card>
      )}

      {!show.paper && <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
          <CardTitle className="text-base">Photos &amp; video ({r.photos.length})</CardTitle>
          <div>
            <input ref={fileInput} type="file" accept="image/*,video/*" multiple className="hidden" aria-label="Add photos or video" onChange={(e) => addFiles(Array.from(e.target.files || []))} />
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => fileInput.current?.click()}>
              {uploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}Add photos or video
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {!r.photos.length ? <p className="text-sm text-muted-foreground">No photos yet. Each file gets a title that prints under it. Up to {MAX_REPORT_FILE_MB} MB per file.</p> : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {shown.map((p) => (
                <div key={p.path} className="space-y-2 rounded-md border p-2" data-testid="report-photo">
                  <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded bg-muted">
                    {!p.url ? <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                      : p.video ? <video src={p.url} controls preload="metadata" className="h-full w-full object-cover" />
                      : <img src={p.url} alt={p.title || "Report photo"} className="h-full w-full object-cover" />}
                  </div>
                  <div className="flex items-center gap-2">
                    {p.video && <Video className="h-4 w-4 shrink-0 text-muted-foreground" />}
                    <Input aria-label="Photo title" value={p.title || ""} maxLength={120} placeholder="Title"
                      onChange={(e) => change((prev) => ({ ...prev, photos: prev.photos.map((x) => (x.path === p.path ? { ...x, title: e.target.value } : x)) }))} />
                    <Button type="button" variant="ghost" size="icon" aria-label="Remove file" disabled={busy} onClick={() => removePhoto(p.path)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>}

      {show.signature && <Card><CardContent className="pt-4 text-sm text-muted-foreground">The printed document has blank customer signature and date lines. Mark Completed records staff completion, not a customer signature.</CardContent></Card>}

      <Card className="border-destructive/60">
        <CardHeader><CardTitle className="text-base text-destructive">Staff notes — never printed or shared</CardTitle></CardHeader>
        <CardContent>
          <Textarea aria-label="Staff notes" rows={3} maxLength={4000} className="border-destructive/40 text-destructive" value={r.internal_notes || ""}
            onChange={(e) => change((p) => ({ ...p, internal_notes: e.target.value }))} />
        </CardContent>
      </Card>

      {!done && missing.length > 0 && (
        <p className="text-sm text-muted-foreground" data-testid="missing">Before completing: {missing.join(" · ")}</p>
      )}

      <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center justify-end gap-2 border-t bg-background/95 px-4 py-3 backdrop-blur">
          {r.id && <Button variant="outline" asChild><a href={`${printPath}/${r.id}`} target="_blank" rel="noopener noreferrer"><ExternalLink className="mr-2 h-4 w-4" />Preview / Print</a></Button>}
          <Button variant="outline" disabled={busy} onClick={() => save.mutate()}>
            {save.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}{done ? "Save Changes" : "Save as Draft"}
          </Button>
          {done
            ? <Button variant="outline" disabled={busy} onClick={() => reopen.mutate()}>Reopen as Draft</Button>
            : <Button disabled={busy} onClick={() => complete.mutate()}>
                {complete.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}Mark Completed
              </Button>}
      </div>
    </div>
  );
}
