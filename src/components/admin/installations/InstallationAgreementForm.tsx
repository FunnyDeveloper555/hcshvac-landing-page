import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Copy, ExternalLink, Loader2, Plus, Printer, Save, Send, X } from "lucide-react";
import { timeSlotsWith } from "@/lib/timeSlots";
import {
  DEFAULT_FIRST_YEAR, DEFAULT_NEEDS, DEFAULT_WE_WILL, IDENTIFIES_AS, InstallationAgreement, agreementAppointment, customerSnapshot, emptyAgreement,
  agreementGuidelines, agreementThankYou, formatLongDate, formatStamp, manufacturersFromEstimate, scopeFromEstimate, sendBlockers,
} from "@/lib/installationAgreement";
import { customerForAppointment } from "@/lib/appointmentCustomer";

const DEFAULT_CLOSING = "Thank you for choosing us. Please review and sign this agreement so we can confirm your installation date.";
const STATUS_LABEL: Record<string, string> = { draft: "Draft", sent: "Sent — waiting for signature", signed: "Signed" };

/** Admin: New Installation Agreement — the contract sent before work starts and the deposit is accepted. */
export default function InstallationAgreementForm() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const editId = params.get("edit");
  const appointmentId = params.get("appointment");
  const started = useRef(false);
  const [a, setA] = useState<InstallationAgreement>({ ...emptyAgreement(), closing_statement: DEFAULT_CLOSING });
  const [brandQ, setBrandQ] = useState("");
  const [newNeed, setNewNeed] = useState("");
  const [newCommitments, setNewCommitments] = useState({ we_will: "", first_year: "" });
  const set = (patch: Partial<InstallationAgreement>) => setA((p) => ({ ...p, ...patch }));
  const addCommitment = (key: "we_will" | "first_year") => {
    const option = newCommitments[key].trim();
    if (option) setA((p) => p[key].includes(option) ? p : { ...p, [key]: [...p[key], option] });
    setNewCommitments((p) => ({ ...p, [key]: "" }));
  };
  const signed = a.status === "signed";

  const { data: companies = [] } = useQuery({
    queryKey: ["agreement-companies"],
    queryFn: async () => (await supabase.from("companies").select("id, name, company_phone, company_email_primary").order("name")).data || [],
  });
  const { data: employees = [] } = useQuery({
    queryKey: ["agreement-installers"],
    queryFn: async () => (await supabase.from("employees").select("id, first_name, last_name, email_address, phone_number, job_title")
      .eq("employment_status", "active").order("first_name")).data || [],
  });
  const { data: brands = [] } = useQuery({
    queryKey: ["agreement-brands"],
    queryFn: async () => ((await supabase.from("brands").select("id, name, warranty_registration_url" as any).eq("is_active", true).order("name").limit(1000)).data as any[]) || [],
  });

  const { data: loaded, isLoading: loadingRow } = useQuery({
    queryKey: ["installation-agreement-edit", editId],
    enabled: !!editId,
    queryFn: async () => {
      const { data, error } = await supabase.from("installation_agreements" as any).select("*").eq("id", editId).maybeSingle();
      if (error) throw error;
      return data as any;
    },
  });
  useEffect(() => {
    if (!loaded) return;
    // Drafts saved before these lists existed start with every commitment ticked.
    const legacy = loaded.status === "draft" && !(loaded.we_will || []).length && !(loaded.first_year || []).length;
    setA({
      ...emptyAgreement(), ...loaded, installers: loaded.installers || [], needs: loaded.needs || [], manufacturers: loaded.manufacturers || [],
      we_will: legacy ? [...DEFAULT_WE_WILL] : loaded.we_will || [], first_year: legacy ? [...DEFAULT_FIRST_YEAR] : loaded.first_year || [],
      guidelines: agreementGuidelines(loaded),
    });
  }, [loaded]);

  useEffect(() => {
    if (editId || a.rep_name) return;
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: prof } = await supabase.from("profiles").select("*").eq("id", data.user.id).maybeSingle();
      const n = (prof as any)?.full_name || (prof as any)?.display_name;
      if (n) setA((p) => (p.rep_name ? p : { ...p, rep_name: n }));
    });
  }, [editId]);

  const { data: estimates = [] } = useQuery({
    queryKey: ["agreement-estimates", a.customer_id],
    enabled: !!a.customer_id,
    queryFn: async () => (await supabase.from("product_estimates").select("id, estimate_number, data, created_at")
      .eq("customer_id", a.customer_id!).order("created_at", { ascending: false }).limit(20)).data || [],
  });
  const { data: visits = [] } = useQuery({
    queryKey: ["agreement-visits", a.customer_phone],
    enabled: !!a.customer_phone,
    queryFn: async () => (await supabase.from("appointments").select("id, appointment_number, visit_type, scheduled_date")
      .eq("customer_phone", a.customer_phone!).order("scheduled_date", { ascending: false }).limit(20)).data || [],
  });

  const brandUrl = (name: string) => (brands.find((b: any) => b.name.toLowerCase() === name.toLowerCase())?.warranty_registration_url as string) || "";
  const checkedBrand = (name: string) => a.manufacturers.some((m) => m.name.toLowerCase() === name.toLowerCase());
  const toggleBrand = (name: string, on: boolean) => set({
    manufacturers: on
      ? (checkedBrand(name) ? a.manufacturers : [...a.manufacturers, { name, warranty_url: brandUrl(name) || null }])
      : a.manufacturers.filter((m) => m.name.toLowerCase() !== name.toLowerCase()),
  });
  const visibleBrands = useMemo(() => {
    const q = brandQ.trim().toLowerCase();
    return brands.filter((b: any) => (q ? b.name.toLowerCase().includes(q) : true)).slice(0, q ? 60 : 400);
  }, [brands, brandQ]);

  const pickEstimate = (number: string) => {
    const est: any = estimates.find((e: any) => e.estimate_number === number);
    if (!est) return set({ estimate_number: number, estimate_id: null });
    const names = manufacturersFromEstimate(est.data);
    const merged = [...a.manufacturers];
    names.forEach((n) => { if (!merged.some((m) => m.name.toLowerCase() === n.toLowerCase())) merged.push({ name: n, warranty_url: brandUrl(n) || null }); });
    set({ estimate_number: number, estimate_id: est.id, manufacturers: merged, scope: a.scope?.trim() ? a.scope : scopeFromEstimate(est.data) });
  };

  const allNeeds = useMemo(() => [...DEFAULT_NEEDS, ...a.needs.filter((n) => !DEFAULT_NEEDS.includes(n))], [a.needs]);
  const company: any = companies.find((c: any) => c.id === a.company_id);

  const persist = async (src: InstallationAgreement = a): Promise<any> => {
    const row = {
      company_id: src.company_id || null, customer_id: src.customer_id || null, estimate_id: src.estimate_id || null,
      estimate_number: src.estimate_number?.trim() || null, service_call_number: src.service_call_number?.trim() || null,
      customer_name: src.customer_name.trim(), customer_phone: src.customer_phone || null, customer_email: src.customer_email?.trim() || null,
      customer_street: src.customer_street || null, customer_city_state_zip: src.customer_city_state_zip || null,
      identifies_as: src.identifies_as || null, start_date: src.start_date || null, start_time: src.start_time || null,
      expected_completion_date: src.expected_completion_date || null, multiple_suppliers: src.multiple_suppliers,
      installers: src.installers, needs: src.needs, we_will: src.we_will, first_year: src.first_year, manufacturers: src.manufacturers,
      scope: src.scope || null, terms: src.terms || null, closing_statement: src.closing_statement || null, rep_name: src.rep_name || null,
      guidelines: src.guidelines || null,
    };
    let res;
    if (src.id) res = await supabase.from("installation_agreements" as any).update(row).eq("id", src.id).select().single();
    else {
      const { data: u } = await supabase.auth.getUser();
      res = await supabase.from("installation_agreements" as any).insert({ ...row, created_by: u.user?.id || null }).select().single();
    }
    if (res.error) throw res.error;
    // Remember warranty links on the brand so the next agreement pre-fills them (admins only; ignored otherwise).
    await Promise.all(src.manufacturers.filter((m) => m.warranty_url && m.warranty_url !== brandUrl(m.name)).map((m) => {
      const b: any = brands.find((x: any) => x.name.toLowerCase() === m.name.toLowerCase());
      return b ? supabase.from("brands").update({ warranty_registration_url: m.warranty_url } as any).eq("id", b.id) : null;
    }));
    const saved: any = res.data;
    setA((p) => ({ ...p, ...saved }));
    if (!editId) setParams({ edit: saved.id }, { replace: true });
    qc.invalidateQueries({ queryKey: ["installation-agreements"] });
    qc.invalidateQueries({ queryKey: ["agreement-brands"] });
    return saved;
  };

  // Opened from an appointment: fill in the customer and create the draft so the Bid number exists right away.
  useEffect(() => {
    if (editId || !appointmentId || started.current) return;
    started.current = true;
    (async () => {
      const { data: appt } = await supabase.from("appointments").select("*").eq("id", appointmentId).maybeSingle();
      if (!appt) return toast({ title: "That appointment could not be found", variant: "destructive" });
      const cust = await customerForAppointment(appt);
      const snap = cust ? customerSnapshot(cust) : { customer_id: null, customer_name: "", customer_phone: null, customer_email: null, customer_street: null, customer_city_state_zip: null };
      const next: InstallationAgreement = {
        ...a, ...snap, company_id: appt.company_id || cust?.company_id || null,
        customer_name: appt.customer_name || snap.customer_name, customer_phone: appt.customer_phone || snap.customer_phone,
        customer_email: appt.customer_email || snap.customer_email, customer_street: snap.customer_street || appt.customer_address || null,
        service_call_number: (appt as any).appointment_number || null,
      };
      setA(next);
      try { await persist(next); } catch (e: any) { toast({ title: "Could not create the draft", description: e.message, variant: "destructive" }); }
    })();
  }, [appointmentId, editId]);

  const save = useMutation({
    mutationFn: async () => {
      if (!a.customer_name.trim()) throw new Error("Select the customer first");
      return persist(a);
    },
    onSuccess: (s) => toast({ title: "Agreement saved", description: `${s.agreement_number} · ${formatStamp(s.updated_at)}` }),
    onError: (e: any) => toast({ title: "Could not save", description: e.message, variant: "destructive" }),
  });

  const send = useMutation({
    mutationFn: async () => {
      const missing = sendBlockers(a);
      if (missing.length) throw new Error(missing.join(". "));
      const saved = await persist();
      const full: InstallationAgreement = { ...a, ...saved };

      // The tentative start date builds (or moves) the installation appointment.
      const ap = agreementAppointment(full);
      let appointmentId = saved.appointment_id as string | null;
      if (appointmentId) {
        const { error } = await supabase.from("appointments").update({
          scheduled_date: ap.scheduled_date, scheduled_time: ap.scheduled_time, assigned_team: ap.assigned_team as any,
          assigned_employee_id: ap.assigned_employee_id, notes: ap.notes,
        } as any).eq("id", appointmentId);
        if (error) throw error;
      } else {
        const { data, error } = await supabase.from("appointments").insert(ap as any).select("id").single();
        if (error) throw error;
        appointmentId = data.id;
      }

      const link = `${window.location.origin}/agreement/${saved.public_token}`;
      const { error: mailErr } = await supabase.functions.invoke("send-transactional-email", {
        body: {
          templateName: "installation-agreement", recipientEmail: full.customer_email,
          idempotencyKey: `agreement-${saved.id}-${Date.now()}`,
          fromEmail: company?.company_email_primary || "master@hcshvac.com", fromName: company?.name || "HCS Inc.",
          templateData: {
            customerName: full.customer_name, companyName: company?.name, companyPhone: company?.company_phone,
            agreementNumber: saved.agreement_number, estimateNumber: full.estimate_number,
            startDate: formatLongDate(full.start_date), startTime: full.start_time,
            completionDate: formatLongDate(full.expected_completion_date),
            address: [full.customer_street, full.customer_city_state_zip].filter(Boolean).join(", "),
            installers: full.installers.map((i) => i.name), manufacturers: full.manufacturers,
            closingStatement: full.closing_statement, link,
          },
        },
      });
      const patch: any = { appointment_id: appointmentId };
      if (!mailErr) { patch.status = "sent"; patch.sent_at = new Date().toISOString(); }
      const { data: after, error } = await supabase.from("installation_agreements" as any).update(patch).eq("id", saved.id).select().single();
      if (error) throw error;
      setA((p) => ({ ...p, ...(after as any) }));
      qc.invalidateQueries({ queryKey: ["installation-agreements"] });
      if (mailErr) throw new Error(`The appointment was created, but the email could not be sent: ${mailErr.message}`);
      return after as any;
    },
    onSuccess: (s) => toast({ title: "Agreement sent", description: `${s.agreement_number} emailed to ${s.customer_email}. The installation appointment is on the calendar.` }),
    onError: (e: any) => toast({ title: "Could not send", description: e.message, variant: "destructive" }),
  });

  const link = a.public_token ? `${window.location.origin}/agreement/${a.public_token}` : "";
  const busy = save.isPending || send.isPending;

  if (editId && loadingRow) return <div className="flex justify-center p-10"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  return (
    <div className="compact-form space-y-4 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">New Installation Agreement</h1>
          <p className="text-sm text-muted-foreground">The contract agreement before we start the work and accept the deposit.</p>
          <p className="text-xs font-medium text-muted-foreground">
            {a.created_at
              ? `Created ${formatStamp(a.created_at)} · Last saved ${formatStamp(a.updated_at || a.created_at)}${a.sent_at ? ` · Sent ${formatStamp(a.sent_at)}` : ""}${a.signed_at ? ` · Signed ${formatStamp(a.signed_at)}` : ""}`
              : "Not saved yet — the Bid ID # and the date and time stamp are added on the first save."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {a.agreement_number && <Badge variant="outline">Agreement ID # {a.agreement_number}</Badge>}
          {a.bid_number && <Badge variant="outline">Bid ID # {a.bid_number}</Badge>}
          <Badge variant={signed ? "default" : "secondary"}>{STATUS_LABEL[a.status || "draft"]}</Badge>
          <Button variant="outline" size="sm" asChild><Link to="/admin/installations/agreements">All agreements</Link></Button>
        </div>
      </div>

      {signed && (
        <div className="rounded-md border bg-muted/50 p-3 text-sm">
          Signed by <b>{a.signed_name}</b> on {a.signed_at ? new Date(a.signed_at).toLocaleString("en-US") : ""}. A signed agreement can no longer be changed.
        </div>
      )}

      <fieldset disabled={signed || busy} className="space-y-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Customer information</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-1">
                <Label>Company</Label>
                <Select value={a.company_id || ""} onValueChange={(v) => set({ company_id: v })}>
                  <SelectTrigger aria-label="Company"><SelectValue placeholder="Choose the company" /></SelectTrigger>
                  <SelectContent>{companies.map((c: any) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              <div className="space-y-1"><Label htmlFor="agr-name">Customer name</Label><Input id="agr-name" value={a.customer_name} maxLength={200} onChange={(e) => set({ customer_name: e.target.value })} /></div>
              <div className="space-y-1"><Label htmlFor="agr-phone">Phone</Label><Input id="agr-phone" value={a.customer_phone || ""} maxLength={40} onChange={(e) => set({ customer_phone: e.target.value })} /></div>
              <div className="space-y-1"><Label htmlFor="agr-email">Email</Label><Input id="agr-email" type="email" value={a.customer_email || ""} maxLength={255} onChange={(e) => set({ customer_email: e.target.value })} /></div>
              <div className="space-y-1 md:col-span-2"><Label htmlFor="agr-street">Installation address</Label><Input id="agr-street" value={a.customer_street || ""} maxLength={200} onChange={(e) => set({ customer_street: e.target.value })} /></div>
              <div className="space-y-1"><Label htmlFor="agr-csz">City, state, ZIP</Label><Input id="agr-csz" value={a.customer_city_state_zip || ""} maxLength={200} onChange={(e) => set({ customer_city_state_zip: e.target.value })} /></div>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="agr-est">Estimate ID # (optional — link a saved estimate)</Label>
                <Input id="agr-est" list="agr-est-list" value={a.estimate_number || ""} maxLength={60} onChange={(e) => pickEstimate(e.target.value)} placeholder={estimates.length ? "Pick this customer's estimate or type a number" : "Type the estimate number"} />
                <datalist id="agr-est-list">{estimates.map((e: any) => <option key={e.id} value={e.estimate_number} />)}</datalist>
                {a.estimate_id && <p className="text-xs text-muted-foreground">Linked to the saved estimate — its manufacturers and items were added below.</p>}
                <p className="text-xs text-muted-foreground">Bid ID # {a.bid_number || "is generated on the first save"} — this agreement is the bid.</p>
              </div>
              <div className="space-y-1">
                <Label htmlFor="agr-svc">Service Call ID # (original reason for visit)</Label>
                <Input id="agr-svc" list="agr-svc-list" value={a.service_call_number || ""} maxLength={60} onChange={(e) => set({ service_call_number: e.target.value })} placeholder="Pick a past visit or type a number" />
                <datalist id="agr-svc-list">{visits.map((v: any) => <option key={v.id} value={v.appointment_number || ""}>{[v.visit_type, v.scheduled_date].filter(Boolean).join(" · ")}</option>)}</datalist>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Identifies as</Label>
              <div className="grid gap-x-6 gap-y-1 md:grid-cols-2">
                {IDENTIFIES_AS.map((o) => (
                  <label key={o} className="flex items-center gap-2 text-sm">
                    <input type="radio" name="agr-identifies" className="h-4 w-4 shrink-0" checked={a.identifies_as === o} onChange={() => set({ identifies_as: o })} />
                    <span>{o}</span>
                  </label>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Installation schedule</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-3 md:grid-cols-3">
              <div className="space-y-1"><Label htmlFor="agr-start">Tentative start date</Label><Input id="agr-start" type="date" value={a.start_date || ""} onChange={(e) => set({ start_date: e.target.value || null })} /></div>
              <div className="space-y-1">
                <Label>Start time</Label>
                <Select value={a.start_time || ""} onValueChange={(v) => set({ start_time: v })}>
                  <SelectTrigger aria-label="Start time"><SelectValue placeholder="Choose a time" /></SelectTrigger>
                  <SelectContent>{timeSlotsWith(a.start_time).map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1"><Label htmlFor="agr-end">Expected completion date</Label><Input id="agr-end" type="date" min={a.start_date || undefined} value={a.expected_completion_date || ""} onChange={(e) => set({ expected_completion_date: e.target.value || null })} /></div>
            </div>
            <p className="text-xs text-muted-foreground">Sending the agreement puts this installation on the appointment calendar automatically.</p>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={a.multiple_suppliers} onCheckedChange={(v) => set({ multiple_suppliers: v === true })} />
              Yes — multiple suppliers will be utilized to fulfil this work order
            </label>
            <div className="space-y-1">
              <Label>Your installers will be <span className="font-normal text-muted-foreground">(can be assigned later)</span></Label>
              <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
                {employees.map((e: any) => {
                  const name = [e.first_name, e.last_name].filter(Boolean).join(" ");
                  const on = a.installers.some((i) => i.id === e.id);
                  return (
                    <label key={e.id} className="flex items-center gap-2 text-sm">
                      <Checkbox checked={on} onCheckedChange={(v) => set({
                        installers: v === true ? [...a.installers, { id: e.id, name, email: e.email_address, phone: e.phone_number }] : a.installers.filter((i) => i.id !== e.id),
                      })} />
                      {name}{e.job_title ? <span className="text-muted-foreground">· {e.job_title}</span> : null}
                    </label>
                  );
                })}
                {employees.length === 0 && <p className="text-sm text-muted-foreground">No active employees found.</p>}
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Yes Needs</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {allNeeds.map((n) => (
                <label key={n} className="flex items-center gap-2 text-sm">
                  <Checkbox checked={a.needs.includes(n)} onCheckedChange={(v) => set({ needs: v === true ? [...a.needs, n] : a.needs.filter((x) => x !== n) })} />
                  {n}
                </label>
              ))}
              <div className="flex gap-2 pt-1">
                <Input value={newNeed} maxLength={120} onChange={(e) => setNewNeed(e.target.value)} placeholder="Add another need" aria-label="Add another need"
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); const n = newNeed.trim(); if (n && !a.needs.includes(n)) set({ needs: [...a.needs, n] }); setNewNeed(""); } }} />
                <Button type="button" variant="outline" size="sm" onClick={() => { const n = newNeed.trim(); if (n && !a.needs.includes(n)) set({ needs: [...a.needs, n] }); setNewNeed(""); }}>
                  <Plus className="mr-1 h-4 w-4" />Add
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Equipment manufacturers</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {a.manufacturers.length > 0 && (
                <div className="space-y-2 rounded-md border p-2">
                  {a.manufacturers.map((m) => (
                    <div key={m.name} className="grid items-center gap-2 sm:grid-cols-[minmax(0,10rem)_1fr_auto]">
                      <span className="truncate text-sm font-medium">{m.name}</span>
                      <Input value={m.warranty_url || ""} maxLength={500} placeholder="Warranty registration link" aria-label={`${m.name} warranty registration link`}
                        onChange={(e) => set({ manufacturers: a.manufacturers.map((x) => (x.name === m.name ? { ...x, warranty_url: e.target.value.trim() || null } : x)) })} />
                      <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${m.name}`} onClick={() => toggleBrand(m.name, false)}><X className="h-4 w-4" /></Button>
                    </div>
                  ))}
                </div>
              )}
              <Input value={brandQ} onChange={(e) => setBrandQ(e.target.value)} placeholder="Search manufacturers" aria-label="Search manufacturers" />
              <div className="grid max-h-56 grid-cols-2 gap-x-4 gap-y-1 overflow-y-auto rounded-md border p-2">
                {visibleBrands.map((b: any) => (
                  <label key={b.id} className="flex items-center gap-2 text-sm">
                    <Checkbox checked={checkedBrand(b.name)} onCheckedChange={(v) => toggleBrand(b.name, v === true)} />
                    <span className="truncate">{b.name}</span>
                  </label>
                ))}
                {visibleBrands.length === 0 && <p className="col-span-2 text-sm text-muted-foreground">No manufacturer matches.</p>}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {([["we_will", "We Will", DEFAULT_WE_WILL], ["first_year", "First Year", DEFAULT_FIRST_YEAR]] as const).map(([key, title, items]) => (
            <Card key={key}>
              <CardHeader className="pb-2"><CardTitle className="text-base">{title}</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {[...items, ...a[key].filter((x) => !items.includes(x))].map((n) => (
                  <label key={n} className="flex items-center gap-2 text-sm">
                    <Checkbox checked={a[key].includes(n)} onCheckedChange={(v) => set({ [key]: v === true ? [...a[key], n] : a[key].filter((x) => x !== n) })} />
                    {n}
                  </label>
                ))}
                <div className="flex gap-2 pt-1">
                  <Input value={newCommitments[key]} maxLength={120}
                    onChange={(e) => setNewCommitments((p) => ({ ...p, [key]: e.target.value }))}
                    placeholder="Add another option" aria-label={`Add another ${title} option`}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCommitment(key); } }} />
                  <Button type="button" variant="outline" size="sm" aria-label={`Add ${title} option`} onClick={() => addCommitment(key)}>
                    <Plus className="mr-1 h-4 w-4" />Add
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {a.guidelines && <>
          <p className="text-sm font-medium">{agreementThankYou(company?.name)}</p>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Please review your installation Warranty Guidelines.</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {([["coverage", "1. Parts and labor warranty"], ["maintenance", "2. Annual Cleaning and Inspection"], ["exclusions", "3. Warranty is Voided"]] as const).map(([key, title]) => (
                <div key={key} className="space-y-1">
                  <Label htmlFor={`agr-${key}`}>{title}</Label>
                  <Textarea id={`agr-${key}`} rows={3} maxLength={4000} value={a.guidelines?.[key] || ""}
                    onChange={(e) => set({ guidelines: { ...a.guidelines, [key]: e.target.value } as NonNullable<InstallationAgreement["guidelines"]> })} />
                </div>
              ))}
            </CardContent>
          </Card>
          {([["cancellation", "4. Service/Installation Agreement"], ["electronic_parts", "5. Electronic Parts"]] as const).map(([key, title]) => (
            <Card key={key}>
              <CardHeader className="pb-2"><CardTitle className="text-base"><Label htmlFor={`agr-${key}`}>{title}</Label></CardTitle></CardHeader>
              <CardContent><Textarea id={`agr-${key}`} rows={3} maxLength={4000} value={a.guidelines?.[key] || ""}
                onChange={(e) => set({ guidelines: { ...a.guidelines, [key]: e.target.value } as NonNullable<InstallationAgreement["guidelines"]> })} /></CardContent>
            </Card>
          ))}
        </>}

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Scope, terms and closing statements</CardTitle></CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1"><Label htmlFor="agr-scope">Scope of work</Label><Textarea id="agr-scope" rows={4} maxLength={4000} value={a.scope || ""} onChange={(e) => set({ scope: e.target.value })} placeholder="What will be removed and installed" /></div>
            <div className="space-y-1"><Label htmlFor="agr-terms">Terms</Label><Textarea id="agr-terms" rows={4} maxLength={4000} value={a.terms || ""} onChange={(e) => set({ terms: e.target.value })} placeholder="Deposit, permits, payment terms" /></div>
            <div className="space-y-1"><Label htmlFor="agr-closing">Closing statements</Label><Textarea id="agr-closing" rows={3} maxLength={4000} value={a.closing_statement || ""} onChange={(e) => set({ closing_statement: e.target.value })} /></div>
            <div className="space-y-1"><Label htmlFor="agr-rep">Company representative</Label><Input id="agr-rep" value={a.rep_name || ""} maxLength={120} onChange={(e) => set({ rep_name: e.target.value })} /></div>
          </CardContent>
        </Card>
      </fieldset>

      <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center justify-end gap-2 border-t bg-background/95 px-4 py-3 backdrop-blur">
        {link && (<>
          <Button type="button" variant="ghost" size="sm" onClick={() => { navigator.clipboard.writeText(link); toast({ title: "Customer link copied" }); }}><Copy className="mr-2 h-4 w-4" />Copy customer link</Button>
          <Button type="button" variant="outline" size="sm" asChild><a href={`${link}?print=1`} target="_blank" rel="noopener noreferrer"><Printer className="mr-2 h-4 w-4" />Preview / Print<ExternalLink className="ml-2 h-3 w-3" /></a></Button>
        </>)}
        <Button type="button" variant="outline" disabled={signed || busy} onClick={() => save.mutate()}>
          {save.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}Save draft
        </Button>
        <Button type="button" disabled={signed || busy} onClick={() => send.mutate()}>
          {send.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}{a.status === "sent" ? "Resend" : "Send to customer"}
        </Button>
      </div>
    </div>
  );
}
