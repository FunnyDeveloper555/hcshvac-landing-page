import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TriangleAlert } from "lucide-react";
import {
  COOLING_SPECS, EstimateField, HAZARDS, HEATING_SPECS, LEAK_DISCLOSURE, REFRIGERANTS, REPORT_TYPES, TechReport, VISIT_NATURES,
  fieldCharges, fieldSections, money,
} from "@/lib/serviceEstimate";

const amount = (v: string) => (v === "" ? null : Math.max(0, parseFloat(v) || 0));

/** The paper field form's sections. Each one opens only when the nature of visit and the technician's ticks call for it. */
export default function FieldServiceSections({ field: f, onChange, report, onReport }: {
  field: EstimateField; onChange: (patch: Partial<EstimateField>) => void;
  report: TechReport; onReport: (patch: Partial<TechReport>) => void;
}) {
  const show = fieldSections(f);
  const charges = fieldCharges(f);
  const r = f.refrigerant || {};
  const c = f.condemn || {};
  const specs = (group: "heating" | "cooling", title: string, defs: [string, string][]) => (
    <div data-testid={`specs-${group}`} className="rounded-md border p-3">
      <div className="mb-2 text-sm font-semibold">{title}</div>
      <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {defs.map(([k, label]) => (
          <div key={k}>
            <Label htmlFor={`spec-${group}-${k}`} className="text-xs">{label}</Label>
            <Input id={`spec-${group}-${k}`} value={f[group]?.[k] || ""} maxLength={60} onChange={(ev) => onChange({ [group]: { ...(f[group] || {}), [k]: ev.target.value } })} />
          </div>
        ))}
      </div>
    </div>
  );
  const money$ = (id: string, label: string, value: number | null | undefined, set: (v: number | null) => void) => (
    <div>
      <Label htmlFor={id} className="text-xs">{label}</Label>
      <Input id={id} inputMode="decimal" placeholder="0.00" value={value ?? ""} onChange={(ev) => set(amount(ev.target.value))} />
    </div>
  );

  return (
    <>
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Nature of visit</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div role="radiogroup" aria-label="Nature of visit" className="flex flex-wrap gap-2">
            {VISIT_NATURES.map((n) => (
              <Button key={n.value} type="button" size="sm" role="radio" aria-checked={f.nature === n.value}
                variant={f.nature === n.value ? "default" : "outline"} onClick={() => onChange({ nature: f.nature === n.value ? "" : n.value })}>
                {n.label}
              </Button>
            ))}
          </div>
          {!f.nature && <p className="text-xs text-muted-foreground">Pick one to open the sections that apply to this visit.</p>}
          {f.nature && (
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
              <div><Label htmlFor="fs-visit">Visit date</Label><Input id="fs-visit" type="date" value={f.visit_date || ""} onChange={(ev) => onChange({ visit_date: ev.target.value })} /></div>
              <div><Label htmlFor="fs-return">Return visit date</Label><Input id="fs-return" type="date" value={f.return_date || ""} onChange={(ev) => onChange({ return_date: ev.target.value })} /></div>
            </div>
          )}
          {show.heating && specs("heating", "Heating equipment specs", HEATING_SPECS)}
          {show.cooling && specs("cooling", "Cooling equipment specs", COOLING_SPECS)}

          {show.inspection && (
            <div data-testid="inspection-report" className="space-y-2 rounded-md border p-3">
              <div className="text-sm font-semibold">Inspection report</div>
              <div><Label htmlFor="fs-basis">Report basis</Label><Textarea id="fs-basis" rows={2} maxLength={1000} value={f.report_basis || ""} onChange={(ev) => onChange({ report_basis: ev.target.value })} /></div>
              <div><Label htmlFor="fs-report">Report</Label><Textarea id="fs-report" rows={6} maxLength={6000} value={f.report || ""} onChange={(ev) => onChange({ report: ev.target.value })} /></div>
            </div>
          )}

          {show.condemn && (
            <div className="rounded-md border p-3">
              <label className="flex items-center gap-2 text-sm font-semibold">
                <Checkbox checked={!!c.yes} onCheckedChange={(v) => onChange({ condemn: { ...c, yes: v === true } })} /> Condemning current equipment
              </label>
              {c.yes && (
                <div data-testid="condemn-basis" className="mt-3 space-y-3 rounded-md border border-destructive/50 bg-destructive/5 p-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-destructive"><TriangleAlert className="h-4 w-4" /> Basis for condemning — printed on the customer's copy with the condemning notice</div>
                  <div className="flex flex-wrap gap-x-4 gap-y-2">
                    {HAZARDS.map((h) => (
                      <label key={h} className="flex items-center gap-1.5 text-sm">
                        <Checkbox checked={(c.hazards || []).includes(h)}
                          onCheckedChange={(v) => onChange({ condemn: { ...c, hazards: v === true ? [...(c.hazards || []), h] : (c.hazards || []).filter((x) => x !== h) } })} /> {h}
                      </label>
                    ))}
                  </div>
                  <div>
                    <Label htmlFor="fs-condemn">Statement (required)</Label>
                    <Textarea id="fs-condemn" rows={3} maxLength={2000} value={c.statement || ""} onChange={(ev) => onChange({ condemn: { ...c, statement: ev.target.value } })} placeholder="What was found and why the equipment cannot stay in operation" />
                  </div>
                </div>
              )}
            </div>
          )}

          {show.refrigerant && (
            <div className="rounded-md border p-3">
              <label className="flex items-center gap-2 text-sm font-semibold">
                <Checkbox checked={!!r.added} onCheckedChange={(v) => onChange({ refrigerant: { ...r, added: v === true } })} /> Refrigerant added
              </label>
              {r.added && (
                <div data-testid="refrigerant" className="mt-3 space-y-3">
                  <div className="grid gap-2 sm:grid-cols-4">
                    <div>
                      <Label className="text-xs">Type</Label>
                      <Select value={r.type || ""} onValueChange={(v) => onChange({ refrigerant: { ...r, type: v } })}>
                        <SelectTrigger aria-label="Refrigerant type"><SelectValue placeholder="Choose" /></SelectTrigger>
                        <SelectContent>{REFRIGERANTS.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div><Label htmlFor="fs-lbs" className="text-xs">Pounds added</Label><Input id="fs-lbs" inputMode="decimal" value={r.lbs ?? ""} onChange={(ev) => onChange({ refrigerant: { ...r, lbs: amount(ev.target.value) } })} /></div>
                    {money$("fs-perlb", "Price per pound", r.price_per_lb, (v) => onChange({ refrigerant: { ...r, price_per_lb: v } }))}
                    <div><Label className="text-xs">Refrigerant charge</Label><div className="flex h-9 items-center rounded-md border bg-muted/50 px-3 text-sm font-semibold">{money((r.lbs || 0) * (r.price_per_lb || 0))}</div></div>
                  </div>
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox checked={!!r.leak} onCheckedChange={(v) => onChange({ refrigerant: { ...r, leak: v === true } })} /> A leak is suspected
                  </label>
                  {r.leak && (
                    <div data-testid="leak-notice" className="rounded-md border border-destructive/50 bg-destructive/5 p-3 text-xs">
                      <b className="text-destructive">The leak notice will print on the customer's copy.</b> {LEAK_DISCLOSURE.two_lb}
                      {(r.lbs || 0) > 2 && <div className="mt-1 font-semibold text-destructive">More than 2 lbs entered on a system with a suspected leak.</div>}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {show.charges && (
            <div className="rounded-md border p-3">
              <div className="mb-2 text-sm font-semibold">Labor and visit charges <span className="font-normal text-muted-foreground">— added to the option the customer chooses; leave blank when not charged</span></div>
              <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-4">
                <div><Label htmlFor="fs-hours" className="text-xs">Labor hours</Label><Input id="fs-hours" inputMode="decimal" value={f.labor_hours ?? ""} onChange={(ev) => onChange({ labor_hours: amount(ev.target.value) })} /></div>
                {money$("fs-rate", "Rate per hour", f.labor_rate, (v) => onChange({ labor_rate: v }))}
                {money$("fs-call", "Service call", f.service_call, (v) => onChange({ service_call: v }))}
                {money$("fs-diag", "Diagnostic fee", f.diagnostic_fee, (v) => onChange({ diagnostic_fee: v }))}
              </div>
              {charges.total > 0 && <div data-testid="extra-charges" className="mt-2 text-sm">Additional charges: <b>{money(charges.total)}</b></div>}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-destructive/50">
        <CardHeader className="pb-2"><CardTitle className="text-base text-destructive">Technician field notes — staff only, never sent to the customer</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div role="radiogroup" aria-label="Report type" className="flex flex-wrap gap-2">
            {REPORT_TYPES.map((t) => (
              <Button key={t.value} type="button" size="sm" role="radio" aria-checked={report.type === t.value}
                variant={report.type === t.value ? "destructive" : "outline"} onClick={() => onReport({ type: report.type === t.value ? "" : t.value })}>
                {t.label}
              </Button>
            ))}
          </div>
          {report.type === "escalation" && (
            <div data-testid="escalation" className="grid gap-2 sm:grid-cols-2">
              <div><Label htmlFor="fs-esc-to">Escalated to</Label><Input id="fs-esc-to" maxLength={120} value={report.to || ""} onChange={(ev) => onReport({ to: ev.target.value })} /></div>
              <div><Label htmlFor="fs-esc-why">Reason for escalation</Label><Input id="fs-esc-why" maxLength={300} value={report.reason || ""} onChange={(ev) => onReport({ reason: ev.target.value })} /></div>
            </div>
          )}
          {report.type === "transfer" && (
            <div data-testid="transfer" className="grid gap-2 sm:grid-cols-2">
              <div><Label htmlFor="fs-tr-to">Transferred to</Label><Input id="fs-tr-to" maxLength={120} value={report.to || ""} onChange={(ev) => onReport({ to: ev.target.value })} /></div>
              <div><Label htmlFor="fs-tr-next">Next step for the receiving technician</Label><Input id="fs-tr-next" maxLength={300} value={report.next_step || ""} onChange={(ev) => onReport({ next_step: ev.target.value })} /></div>
            </div>
          )}
          {report.type && (
            <div>
              <Label htmlFor="fs-notes">Notes</Label>
              <Textarea id="fs-notes" rows={5} maxLength={6000} className="border-destructive/50" value={report.notes || ""} onChange={(ev) => onReport({ notes: ev.target.value })} />
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
