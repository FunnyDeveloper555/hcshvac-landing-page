import { useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { CheckCircle2, Loader2, Printer } from "lucide-react";
import EstimateApprovalDocument from "@/components/admin/service/EstimateApprovalDocument";
import ServiceEstimateDocument from "@/components/admin/service/ServiceEstimateDocument";
import { EstimateOption, MODE_LABEL, decisionProblem, estimateSummary, fieldCharges, kindOf, money, optionTotal } from "@/lib/serviceEstimate";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Customer-facing page: read the estimate from the emailed link, choose an option and approve it (staff can preview drafts). */
export default function ServiceEstimate({ approvalForm = false }: { approvalForm?: boolean }) {
  const { token } = useParams();
  const qc = useQueryClient();
  const valid = !!token && UUID.test(token);
  const [picked, setPicked] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [agree, setAgree] = useState(false);
  const [decision, setDecision] = useState<"approve" | "decline">("approve");

  const { data, isLoading, isError } = useQuery({
    queryKey: ["service-estimate-public", token], enabled: valid,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_service_estimate" as never, { _token: token } as never);
      if (error) throw error;
      return (data as any) || null;
    },
  });

  const options: EstimateOption[] = data?.options || [];
  const optionId = options.length === 1 ? options[0].id : picked ?? data?.chosen_option ?? null;
  const problem = decisionProblem({ decision, options, optionId, name, agreed: agree });

  const approve = useMutation({
    mutationFn: async () => {
      const { error } = decision === "decline"
        ? await supabase.rpc("decline_service_estimate", { _token: token!, _name: name.trim() })
        : await supabase.rpc("approve_service_estimate" as never, { _token: token, _name: name.trim(), _option: optionId } as never);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["service-estimate-public", token] }),
  });

  if (valid && isLoading) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!valid || isError || !data) return (
    <div className="flex min-h-screen items-center justify-center p-6 text-center">
      <p className="text-destructive">This estimate link is not valid.</p>
    </div>
  );

  const approved = data.status === "approved";
  const declined = data.status === "declined";
  const what = kindOf(data.kind) === "installation" ? "installation estimate" : "service repair estimate";
  // While the customer is still choosing, the document and its summary follow the option they tapped.
  const estimate = { ...data, customer: data.customer || {}, header: data.header || {}, equipment: data.equipment || {}, options, chosen_option: approved || declined ? data.chosen_option : optionId };
  const extras = fieldCharges(data.field).total;
  const sum = estimateSummary(options, optionId, data.deposit, extras);

  return (
    <div className="min-h-screen bg-muted/40 py-6 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-[210mm] items-center justify-between gap-3 px-3 print:hidden">
        <div className="text-sm text-muted-foreground">
          {declined ? "Declined estimate" : approved ? "Approved estimate" : data.status === "draft" ? "Draft preview — not sent yet" : `Please review your ${what} and approve below`}
        </div>
        <Button variant="outline" size="sm" onClick={() => window.print()}><Printer className="mr-2 h-4 w-4" />Print / Save PDF</Button>
      </div>

      <div className="overflow-x-auto px-3 print:px-0">
        {approvalForm ? <EstimateApprovalDocument estimate={estimate} company={data.company} /> : <ServiceEstimateDocument estimate={estimate} company={data.company} />}
      </div>

      <div className="mx-auto mt-5 max-w-[210mm] px-3 print:hidden">
        {declined ? (<div role="status" className="rounded-md border bg-background p-4"><b>This estimate was declined.</b><p className="text-sm text-muted-foreground">Signed by {data.declined_name} on {new Date(data.declined_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}. Please contact {data.company?.name || "us"} if you want to discuss another option.</p></div>) : approved ? (
          <div className="flex items-start gap-3 rounded-md border bg-background p-4">
            <CheckCircle2 className="mt-0.5 h-5 w-5 text-success" />
            <div>
              <div className="font-semibold">Thank you — this estimate is approved.</div>
              <div className="text-sm text-muted-foreground">
                Approved by {data.approved_name} on {new Date(data.approved_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}.
                {data.company?.phone ? ` Questions? Call ${data.company.phone}.` : ""}
              </div>
            </div>
          </div>
        ) : data.status === "sent" ? (
          <form className="space-y-4 rounded-md border bg-background p-4" onSubmit={(ev) => { ev.preventDefault(); if (!problem) approve.mutate(); }}>
            <div className="text-lg font-semibold">Customer decision</div>
            <fieldset className="space-y-2"><legend className="text-sm font-medium">Choose your decision</legend><label className="flex items-center gap-2 text-sm"><input type="radio" name="decision" checked={decision === "approve"} onChange={() => { setDecision("approve"); setAgree(false); }} />I approve the work above at the total shown</label><label className="flex items-center gap-2 text-sm"><input type="radio" name="decision" checked={decision === "decline"} onChange={() => { setDecision("decline"); setAgree(false); }} />I decline the work above</label></fieldset>

            {decision === "approve" && options.length > 1 && (
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">Choose the option you want</legend>
                {options.map((o, i) => (
                  <label key={o.id} className={`flex cursor-pointer items-center gap-3 rounded-md border p-3 text-sm ${optionId === o.id ? "border-primary bg-primary/5" : ""}`}>
                    <input type="radio" name="estimate-option" className="h-4 w-4 shrink-0" checked={optionId === o.id} onChange={() => setPicked(o.id)} />
                    <span className="flex-1"><b>Option {i + 1}</b> — {MODE_LABEL[o.mode]}</span>
                    <span className="font-semibold">{money(optionTotal(o) + extras)}</span>
                  </label>
                ))}
              </fieldset>
            )}

            {(options.length === 1 || optionId) && (
              <div className="rounded-md bg-muted/60 p-3 text-sm">
                Total <b>{money(sum.total)}</b>
                {sum.deposit > 0 && <> · Deposit <b>{money(sum.deposit)}</b> · Final due upon completion <b>{money(sum.finalDue)}</b></>}
              </div>
            )}

            <div className="space-y-1">
              <Label htmlFor="approve-name">Type your full legal name</Label>
              <Input id="approve-name" value={name} maxLength={120} onChange={(ev) => setName(ev.target.value)} placeholder="Full name" autoComplete="name" />
            </div>
            <label className="flex items-start gap-2 text-sm">
              <Checkbox checked={agree} onCheckedChange={(v) => setAgree(v === true)} className="mt-0.5" />
              <span>{decision === "approve" ? "I authorize the work described above and agree to the payment terms. Typing my name above is my electronic signature." : "I confirm that I decline the proposed work. Typing my name above is my electronic signature."}</span>
            </label>
            {approve.isError && <p className="text-sm text-destructive">{(approve.error as Error).message}</p>}
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" disabled={!!problem || approve.isPending}>
                {approve.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{decision === "approve" ? "Accept & Approve Estimate" : "Sign & Decline Estimate"}
              </Button>
              {problem && <span className="text-sm text-muted-foreground">{problem}</span>}
            </div>
          </form>
        ) : null}
      </div>
    </div>
  );
}
