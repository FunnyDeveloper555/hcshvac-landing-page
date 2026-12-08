import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { CheckCircle2, Loader2 } from "lucide-react";
import { AVAILABILITY, Availability, SourcingResponse as Answer, money, responseSummary } from "@/lib/serviceEstimate";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const blank: Answer = { availability: "in_stock", cost: null, available_date: "", alt_kind: "", alt_sku: "", alt_available: "", alt_when: "", other_locations: [], notes: "", completed_by: "", branch: "" };

/** Vendor-facing page behind the private link in a price & availability request: no sign-in. */
export default function SourcingResponse() {
  const { token } = useParams();
  const valid = !!token && UUID.test(token);
  const qc = useQueryClient();
  const [a, setA] = useState<Answer>(blank);
  const [cost, setCost] = useState("");
  const [editing, setEditing] = useState(false);
  const set = (patch: Partial<Answer>) => setA((p) => ({ ...p, ...patch }));

  const { data, isLoading, isError } = useQuery({
    queryKey: ["sourcing-request", token], enabled: valid, retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke(`sourcing-pa-respond?token=${token}`, { method: "GET" });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data as any;
    },
  });
  useEffect(() => {
    if (data?.response) { setA({ ...blank, ...data.response }); setCost(data.response.cost != null ? String(data.response.cost) : ""); }
  }, [data]);

  const submit = useMutation({
    mutationFn: async () => {
      const n = parseFloat(cost);
      const response: Answer = { ...a, cost: Number.isFinite(n) && n >= 0 ? n : null, completed_by: a.completed_by.trim(), branch: a.branch.trim() };
      const { data: res, error } = await supabase.functions.invoke("sourcing-pa-respond", { body: { token, response } });
      if (error) throw error;
      if (res?.error) throw new Error(res.error);
    },
    onSuccess: () => { setEditing(false); qc.invalidateQueries({ queryKey: ["sourcing-request", token] }); },
  });

  if (valid && isLoading) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!valid || isError || !data) return (
    <div className="flex min-h-screen items-center justify-center p-6 text-center"><p className="text-destructive">This link is not valid.</p></div>
  );

  const part = data.part || {};
  const t = data.ticket || {};
  const r = data.requester || {};
  const c = t.customer;
  const answered = data.status === "answered" && !editing;
  const table: [string, string | undefined][] = [
    ["Date", t.date], ["Customer ID", c?.account_number], ["Ticket Number", t.ticket_number], ["Ticket Type", t.ticket_type],
    ["Financial Terms", t.financial_terms], ["Location Type", t.location_type], ["Provided By", t.provided_by], ["We Installed Location", t.we_installed],
  ];
  const needsCost = a.availability === "in_stock" || a.availability === "not_in_stock" || a.availability === "special_order" || a.availability === "discontinued_alt";
  const needsDate = a.availability === "not_in_stock" || a.availability === "special_order";
  const canSubmit = a.completed_by.trim().length > 0 && a.branch.trim().length > 0;
  const toggleLoc = (name: string, on: boolean) => set({ other_locations: on ? [...new Set([...(a.other_locations || []), name])] : (a.other_locations || []).filter((x) => x !== name) });
  const address = (title: string, v?: { name?: string; street?: string; city_state_zip?: string }) => (
    <div className="rounded-md border p-3 text-sm">
      <div className="mb-1 text-xs font-semibold text-muted-foreground">{title}</div>
      <div className="font-medium">{v?.name || "—"}</div><div>{v?.street}</div><div>{v?.city_state_zip}</div>
    </div>
  );

  return (
    <div className="min-h-screen bg-muted/40 px-3 py-6">
      <main className="mx-auto max-w-3xl space-y-5 rounded-lg border bg-background p-4 shadow-sm sm:p-6">
        <header>
          <h1 className="text-2xl font-bold">Sourcing Ticket P&amp;A</h1>
          <p className="text-sm text-muted-foreground">
            Price &amp; availability request for <b>{data.vendor_name}</b> from <b>{r.company}</b>
            {r.account_number ? <> · Account # {r.account_number}</> : null}
          </p>
          <p className="text-sm text-muted-foreground">Per: {[r.name, r.phone, r.email].filter(Boolean).join(" · ")}</p>
        </header>

        {c && (
          <div className="space-y-2">
            <div className="grid gap-3 sm:grid-cols-2">{address("Ship To", c.ship_to)}{address("Bill To", c.bill_to)}</div>
            {c.phone && <div className="rounded-md border px-3 py-2 text-sm"><b>Phone:</b> {c.phone}</div>}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-center text-xs">
            <thead><tr>{table.map(([k]) => <th key={k} className="border border-foreground/70 px-2 py-1 font-semibold">{k}</th>)}</tr></thead>
            <tbody><tr>{table.map(([k, v]) => <td key={k} className="border border-foreground/70 px-2 py-1">{v || "—"}</td>)}</tr></tbody>
          </table>
        </div>

        <section className="border-y-2 border-foreground py-4 text-sm">
          <h2 className="mb-2 text-base font-bold">Seeking Information For:</h2>
          <dl className="space-y-0.5">
            {([["Item Name", part.item_name], ["Brand Name", part.brand], ["SKU", part.sku], ["Manufacture Part Number", part.mpn], ["SPEC's", part.specs],
              ["Product Type", part.part_type], ["Qty", part.qty], ["For", part.applies_to]] as [string, unknown][])
              .filter(([, v]) => v).map(([k, v]) => (
                <div key={k} className="flex gap-2"><dt className="font-semibold">{k}:</dt><dd>{String(v)}</dd></div>
              ))}
          </dl>
          {part.last_cost ? <p className="mt-2 font-semibold">Last Known Our Cost{part.last_cost_date ? ` (${part.last_cost_date})` : ""}: {money(part.last_cost)}</p> : null}
        </section>

        {answered ? (
          <section className="space-y-3 rounded-md border border-emerald-600/40 bg-emerald-50 p-4 text-sm text-emerald-950">
            <div className="flex items-center gap-2 text-base font-semibold"><CheckCircle2 className="h-5 w-5" /> Thank you — your answer was sent.</div>
            <p>{responseSummary(data.response)}</p>
            {data.response?.notes && <p>Notes: {data.response.notes}</p>}
            <p>Completed by {data.response?.completed_by}, {data.response?.branch}</p>
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}>Change my answer</Button>
          </section>
        ) : (
          <form className="space-y-5" onSubmit={(ev) => { ev.preventDefault(); if (canSubmit) submit.mutate(); }}>
            <fieldset className="space-y-2">
              <legend className="mb-1 text-base font-bold">Availability</legend>
              <RadioGroup value={a.availability} onValueChange={(v) => set({ availability: v as Availability })} className="space-y-1">
                {AVAILABILITY.map((o) => (
                  <label key={o.value} className="flex items-center gap-2 text-sm"><RadioGroupItem value={o.value} /> {o.label}</label>
                ))}
              </RadioGroup>
            </fieldset>

            {a.availability === "discontinued_alt" && (
              <div className="grid gap-3 rounded-md border p-3 sm:grid-cols-2">
                <div>
                  <Label>Alternative is</Label>
                  <RadioGroup value={a.alt_kind || ""} onValueChange={(v) => set({ alt_kind: v as Answer["alt_kind"] })} className="mt-1 flex gap-4">
                    {["OEM", "After Market"].map((k) => <label key={k} className="flex items-center gap-1.5 text-sm"><RadioGroupItem value={k} /> {k}</label>)}
                  </RadioGroup>
                </div>
                <div><Label htmlFor="sr-alt">SKU / manufacturer's number</Label><Input id="sr-alt" value={a.alt_sku || ""} maxLength={120} onChange={(e) => set({ alt_sku: e.target.value })} /></div>
                <div>
                  <Label>Available?</Label>
                  <RadioGroup value={a.alt_available || ""} onValueChange={(v) => set({ alt_available: v as Answer["alt_available"] })} className="mt-1 flex gap-4">
                    {[["yes", "Yes"], ["no", "No"]].map(([v, l]) => <label key={v} className="flex items-center gap-1.5 text-sm"><RadioGroupItem value={v} /> {l}</label>)}
                  </RadioGroup>
                </div>
                {a.alt_available === "no" && (
                  <div><Label htmlFor="sr-altwhen">If no, can have when?</Label><Input id="sr-altwhen" value={a.alt_when || ""} maxLength={60} onChange={(e) => set({ alt_when: e.target.value })} placeholder="e.g. Friday" /></div>
                )}
              </div>
            )}

            {(needsCost || needsDate) && (
              <div className="grid gap-3 sm:grid-cols-2">
                {needsDate && (
                  <div><Label htmlFor="sr-when">Can be available?</Label><Input id="sr-when" value={a.available_date || ""} maxLength={60} onChange={(e) => set({ available_date: e.target.value })} placeholder="e.g. tomorrow, 2 days" /></div>
                )}
                {needsCost && (
                  <div><Label htmlFor="sr-cost">Our cost today ($)</Label><Input id="sr-cost" inputMode="decimal" value={cost} maxLength={12} onChange={(e) => setCost(e.target.value.replace(/[^\d.]/g, ""))} placeholder="0.00" /></div>
                )}
              </div>
            )}

            <fieldset>
              <legend className="mb-1 text-base font-bold">Available in Our Other Locations</legend>
              {data.locations?.length ? (
                <div className="grid gap-1 sm:grid-cols-2">
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox checked={!a.other_locations?.length} onCheckedChange={(v) => { if (v) set({ other_locations: [] }); }} /> N/A
                  </label>
                  {data.locations.map((l: any) => {
                    const name = `${l.name}${l.city ? ` (${[l.city, l.state].filter(Boolean).join(", ")})` : ""}`;
                    return (
                      <label key={name} className="flex items-center gap-2 text-sm">
                        <Checkbox checked={!!a.other_locations?.includes(name)} onCheckedChange={(v) => toggleLoc(name, !!v)} /> {name}
                      </label>
                    );
                  })}
                </div>
              ) : (
                <Input aria-label="Other locations that have it" maxLength={160} value={(a.other_locations || []).join(", ")}
                  onChange={(e) => set({ other_locations: e.target.value ? e.target.value.split(",").map((x) => x.trimStart()).slice(0, 20) : [] })}
                  placeholder="N/A — or type the branches that have it, separated by commas" />
              )}
            </fieldset>

            <div><Label htmlFor="sr-notes">Response Notes</Label><Textarea id="sr-notes" rows={4} maxLength={2000} value={a.notes || ""} onChange={(e) => set({ notes: e.target.value })} /></div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div><Label htmlFor="sr-by">Completed By*</Label><Input id="sr-by" required maxLength={120} value={a.completed_by} onChange={(e) => set({ completed_by: e.target.value })} /></div>
              <div><Label htmlFor="sr-branch">Branch City/Town*</Label><Input id="sr-branch" required maxLength={120} value={a.branch} onChange={(e) => set({ branch: e.target.value })} /></div>
            </div>

            {submit.isError && <p className="text-sm text-destructive">{(submit.error as Error).message || "Could not send. Please try again."}</p>}
            <div className="flex justify-end">
              <Button type="submit" disabled={!canSubmit || submit.isPending}>
                {submit.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Submit Back
              </Button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
