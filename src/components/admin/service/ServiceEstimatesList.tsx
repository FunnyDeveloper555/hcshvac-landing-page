import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Loader2 } from "lucide-react";
import { EstimateOption, estimateSummary, fieldCharges, money, statusLabel } from "@/lib/serviceEstimate";

const PAGE = 20;

export default function ServiceEstimatesList() {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, parseInt(params.get("page") || "1", 10) || 1);
  const { data, isLoading } = useQuery({
    queryKey: ["service-estimates", page], staleTime: 30000,
    queryFn: async () => {
      const { data, count, error } = await supabase.from("service_estimates" as any)
        .select("id, kind, estimate_number, customer, header, options, field, chosen_option, deposit, status, sent_at, approved_at, approved_name, declined_at, declined_name, updated_at, public_token, companies(name)", { count: "exact" })
        .order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
      if (error) throw error;
      return { rows: (data as any[]) || [], count: count || 0 };
    },
  });
  const pages = Math.max(1, Math.ceil((data?.count || 0) / PAGE));
  const go = (p: number) => setParams((prev) => { const n = new URLSearchParams(prev); n.set("page", String(p)); return n; });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Repair &amp; Installation Estimates</h1>
        <p className="text-sm text-muted-foreground">Start a new one from an appointment with the Start Appointment button.</p>
      </div>
      <Card>
        <CardContent className="p-0">
          {isLoading ? <div className="flex justify-center p-10"><Loader2 className="h-6 w-6 animate-spin" /></div> : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Estimate #</TableHead><TableHead>Kind</TableHead><TableHead>Customer</TableHead><TableHead>Company</TableHead><TableHead>Ticket</TableHead>
                  <TableHead className="text-right">Total</TableHead><TableHead>Status</TableHead><TableHead>Last saved</TableHead><TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.rows.length === 0 && <TableRow><TableCell colSpan={9} className="py-8 text-center text-muted-foreground">No estimates yet.</TableCell></TableRow>}
                {data?.rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.estimate_number}</TableCell>
                    <TableCell>{r.kind === "installation" ? "Installation" : "Repair"}</TableCell>
                    <TableCell>{r.customer?.name || r.customer?.ship_to?.name || "—"}</TableCell>
                    <TableCell>{r.companies?.name || "—"}</TableCell>
                    <TableCell>{r.header?.ticket_number || "—"}</TableCell>
                    <TableCell className="text-right">{money(estimateSummary((r.options || []) as EstimateOption[], r.chosen_option, r.deposit, fieldCharges(r.field).total).total)}</TableCell>
                    <TableCell>
                      <Badge className={r.status === "approved" ? "bg-success text-success-foreground hover:bg-success" : ""} variant={r.status === "draft" ? "secondary" : "default"}>{statusLabel(r.status)}</Badge>
                      {r.status === "declined" && <div className="mt-1 text-xs text-muted-foreground">{r.declined_name} · {new Date(r.declined_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</div>}
                      {r.status === "approved" && <div className="mt-1 text-xs text-muted-foreground">{r.approved_name} · {new Date(r.approved_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</div>}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{new Date(r.updated_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</TableCell>
                    <TableCell className="space-x-2 text-right">
                      <Button size="sm" variant="outline" asChild><Link to={`/admin/service-estimates/new?edit=${r.id}`}>Open</Link></Button>
                      <Button size="sm" variant="outline" asChild><Link to={`/admin/estimate-approvals?estimate=${r.id}`}>Approval Form</Link></Button>
                      <Button size="sm" variant="ghost" asChild><a href={`/service-estimate/${r.public_token}`} target="_blank" rel="noopener noreferrer">Print</a></Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      {pages > 1 && (
        <div className="flex items-center justify-end gap-2">
          <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => go(page - 1)}>Previous</Button>
          <span className="text-sm">Page {page} of {pages}</span>
          <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => go(page + 1)}>Next</Button>
        </div>
      )}
    </div>
  );
}
