import { useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { CheckCircle2, Loader2, Printer } from "lucide-react";
import AgreementDocument from "@/components/admin/installations/AgreementDocument";
import { IDENTIFIES_AS } from "@/lib/installationAgreement";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Customer-facing page: read the New Installation Agreement from the emailed link and sign it. */
export default function InstallationAgreement() {
  const { token } = useParams();
  const [params] = useSearchParams();
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [agree, setAgree] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["installation-agreement", token],
    enabled: !!token && UUID.test(token),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_installation_agreement" as never, { _token: token } as never);
      if (error) throw error;
      return (data as any) || null;
    },
  });

  const sign = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("sign_installation_agreement" as never, {
        _token: token, _name: name.trim(), _identifies_as: role || data?.identifies_as || null,
      } as never);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["installation-agreement", token] }),
  });

  if (isLoading) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!data) return (
    <div className="flex min-h-screen items-center justify-center p-6 text-center">
      <p className="text-destructive">This agreement link is not valid.</p>
    </div>
  );

  const agreement = { ...data, installers: data.installers || [], needs: data.needs || [], we_will: data.we_will || [], first_year: data.first_year || [], manufacturers: data.manufacturers || [] };
  const printOnly = params.get("print") === "1";

  return (
    <div className="min-h-screen bg-muted/40 py-6 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-[210mm] items-center justify-between gap-3 px-3 print:hidden">
        <div className="text-sm text-muted-foreground">
          {agreement.status === "signed" ? "Signed agreement" : agreement.status === "draft" ? "Draft preview — not sent yet" : "Please review and sign below"}
        </div>
        <Button variant="outline" size="sm" onClick={() => window.print()}><Printer className="mr-2 h-4 w-4" />Print / Save PDF</Button>
      </div>

      <div className="overflow-x-auto px-3 print:px-0">
        <AgreementDocument agreement={agreement} company={data.company} />
      </div>

      {!printOnly && (
        <div className="mx-auto mt-5 max-w-[210mm] px-3 print:hidden">
          {agreement.status === "signed" ? (
            <div className="flex items-start gap-3 rounded-md border bg-background p-4">
              <CheckCircle2 className="mt-0.5 h-5 w-5 text-primary" />
              <div>
                <div className="font-semibold">Thank you — this agreement is signed.</div>
                <div className="text-sm text-muted-foreground">
                  Signed by {agreement.signed_name} on {new Date(agreement.signed_at).toLocaleString("en-US")}.
                  {data.company?.phone ? ` Questions? Call ${data.company.phone}.` : ""}
                </div>
              </div>
            </div>
          ) : agreement.status === "sent" ? (
            <form
              className="space-y-4 rounded-md border bg-background p-4"
              onSubmit={(e) => { e.preventDefault(); if (agree && name.trim().length >= 2) sign.mutate(); }}
            >
              <div className="text-lg font-semibold">Sign this agreement</div>
              <div className="space-y-2">
                <Label>I am signing as</Label>
                <div className="grid gap-2 sm:grid-cols-2">
                  {IDENTIFIES_AS.map((o) => (
                    <label key={o} className="flex items-center gap-2 text-sm">
                      <input type="radio" name="identifies" className="h-4 w-4 shrink-0" checked={(role || agreement.identifies_as) === o} onChange={() => setRole(o)} />
                      <span>{o}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="sign-name">Type your full legal name</Label>
                <Input id="sign-name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="Full name" autoComplete="name" />
              </div>
              <label className="flex items-start gap-2 text-sm">
                <Checkbox checked={agree} onCheckedChange={(v) => setAgree(v === true)} className="mt-0.5" />
                <span>I have read this New Installation Agreement and agree to it. Typing my name above is my electronic signature.</span>
              </label>
              {sign.isError && <p className="text-sm text-destructive">{(sign.error as Error).message}</p>}
              <Button type="submit" disabled={!agree || name.trim().length < 2 || sign.isPending}>
                {sign.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Sign agreement
              </Button>
            </form>
          ) : null}
        </div>
      )}
    </div>
  );
}
