import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { useAdminLog } from "@/hooks/useAdminLog";
import { reportTypeLabel } from "@/lib/fieldReport";

const PAGE = 20;
const stamp = (d?: string | null) => (d ? new Date(d).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }) : "");

export default function FieldServiceReportsList({ buyerSeller = false, rightToRepair = false }: { buyerSeller?: boolean; rightToRepair?: boolean }) {
  const table = rightToRepair ? "right_to_repair_forms" : buyerSeller ? "buyer_seller_reports" : "field_service_reports";
  const listPath = rightToRepair ? "/admin/right-to-repair" : buyerSeller ? "/admin/buyer-seller-reports" : "/admin/field-reports";
  const printPath = rightToRepair ? "/right-to-repair" : buyerSeller ? "/buyer-seller-report" : "/field-report";
  const qc = useQueryClient();
  const { logAction } = useAdminLog();
  const remove = useMutation({ mutationFn: async (id: string) => { const { error } = await supabase.from(table).delete().eq("id", id); if (error) throw error; await logAction("delete", rightToRepair ? "right_to_repair_form" : "buyer_seller_report", id); }, onSuccess: () => { qc.invalidateQueries({ queryKey: [table] }); qc.invalidateQueries({ queryKey: ["history-data"] }); toast.success("Report deleted"); }, onError: (e: Error) => toast.error(e.message) });
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, parseInt(params.get("page") || "1", 10) || 1);
  const { data, isLoading, isError } = useQuery({
    queryKey: [table, page], staleTime: 30000,
    queryFn: async () => {
      const { data, count, error } = await supabase.from(table)
        .select("id, report_number, report_type, customer, data, photos, status, completed_at, updated_at, companies(name)", { count: "exact" })
        .order("created_at", { ascending: false }).order("id").range((page - 1) * PAGE, page * PAGE - 1);
      if (error) throw error;
      return { rows: (data as any[]) || [], count: count || 0 };
    },
  });
  const pages = Math.max(1, Math.ceil((data?.count || 0) / PAGE));
  const go = (p: number) => setParams((prev) => { const n = new URLSearchParams(prev); n.set("page", String(p)); return n; });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{rightToRepair ? "Right to Repair and Correct" : buyerSeller ? "Buyer/Seller Reports" : "Field Service Reports"}</h1>
          <p className="text-sm text-muted-foreground">Start one from an appointment with the Start Appointment button, or add one here.</p>
        </div>
        <Button asChild><Link to={`${listPath}/new`}><Plus className="mr-2 h-4 w-4" />New Report</Link></Button>
      </div>
      <Card>
        <CardContent className="p-0">
          {isLoading ? <div className="flex justify-center p-10"><Loader2 className="h-6 w-6 animate-spin" /></div>
            : isError ? <div className="p-8 text-center text-destructive">The reports could not be loaded. Refresh to try again.</div> : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Report #</TableHead><TableHead>Type</TableHead><TableHead>Customer</TableHead><TableHead>Company</TableHead>
                  <TableHead>Technician</TableHead><TableHead>Files</TableHead><TableHead>Status</TableHead><TableHead>Last saved</TableHead><TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.rows.length === 0 && <TableRow><TableCell colSpan={9} className="py-8 text-center text-muted-foreground">No reports yet.</TableCell></TableRow>}
                {data?.rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.report_number}</TableCell>
                    <TableCell>{reportTypeLabel(r.report_type)}</TableCell>
                    <TableCell>{r.customer?.name || "—"}</TableCell>
                    <TableCell>{r.companies?.name || "—"}</TableCell>
                    <TableCell>{r.data?.technician || "—"}</TableCell>
                    <TableCell>{Array.isArray(r.photos) ? r.photos.length : 0}</TableCell>
                    <TableCell>
                      <Badge className={r.status === "completed" ? "bg-success text-success-foreground hover:bg-success" : ""} variant={r.status === "completed" ? "default" : "secondary"}>
                        {r.status === "completed" ? "Completed" : "Draft"}
                      </Badge>
                      {r.status === "completed" && <div className="mt-1 text-xs text-muted-foreground">{stamp(r.completed_at)}</div>}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{stamp(r.updated_at)}</TableCell>
                    <TableCell className="space-x-2 whitespace-nowrap text-right">
                      <Button size="sm" variant="outline" asChild><Link to={`${listPath}/new?edit=${r.id}`}>Open</Link></Button>
                      <Button size="sm" variant="ghost" asChild><a href={`${printPath}/${r.id}`} target="_blank" rel="noopener noreferrer">Print</a></Button>
                      {(buyerSeller || rightToRepair) && <Button size="sm" variant="ghost" disabled={remove.isPending} onClick={() => { if (window.confirm(`Delete ${r.report_number}? This cannot be undone.`)) remove.mutate(r.id); }}>Delete</Button>}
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
