import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { receiptMoney, receiptStamp, receiptTotals, ReceiptData, ReceiptItem } from "@/lib/installationReceipt";
import { useAdminLog } from "@/hooks/useAdminLog";

const PAGE = 20;
export default function InstallationReceiptsList({ service = false }: { service?: boolean }) {
  const table = service ? "field_service_receipts" : "installation_receipts";
  const listKey = service ? "field_service_receipts" : "installation-receipts";
  const newPath = service ? "/admin/service-receipts/new" : "/admin/installations/receipts/new";
  const printPath = service ? "/field-service-receipt" : "/installation-receipt";
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const qc = useQueryClient();
  const { logAction } = useAdminLog();
  const { data, isLoading, isError } = useQuery({ queryKey: [listKey, page], staleTime: 30000, queryFn: async () => {
    const { data, count, error } = await supabase.from(table).select("id, receipt_number, customer, data, items, status, completed_at, updated_at, companies(name)", { count: "exact" }).order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
    if (error) throw error;
    return { rows: data || [], count: count || 0 };
  } });
  const remove = useMutation({ mutationFn: async (r: { id: string; receipt_number: string | null }) => {
    const { error } = await supabase.from(table).delete().eq("id", r.id);
    if (error) throw error;
    await logAction("delete", service ? "field_service_receipt" : "installation_receipt", r.id, { receipt_number: r.receipt_number });
  }, onSuccess: () => { qc.invalidateQueries({ queryKey: [listKey] }); qc.invalidateQueries({ queryKey: ["history-data"] }); toast.success("Receipt deleted"); }, onError: (e: Error) => toast.error(e.message) });
  const pages = Math.max(1, Math.ceil((data?.count || 0) / PAGE));
  const go = (n: number) => setParams((p) => { p.set("page", String(n)); return p; });
  return <div className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-bold">{service ? "Field Service Receipts" : "Installation Receipts"}</h1><Button asChild><Link to={newPath}><Plus className="mr-2 h-4 w-4" />{service ? "New Field Service Receipt" : "New Installation Receipt"}</Link></Button></div>
    <div className="overflow-x-auto rounded-md border">{isLoading ? <div className="flex justify-center p-10"><Loader2 className="h-6 w-6 animate-spin" /></div> : isError ? <p className="p-8 text-center text-destructive">Receipts could not be loaded. Refresh to try again.</p> : <Table><TableHeader><TableRow>{["Receipt #", "Customer", "Company", service ? "Service date" : "Installation date", "Total", "Status", "Last saved", ""].map((t) => <TableHead key={t}>{t}</TableHead>)}</TableRow></TableHeader><TableBody>{!data?.rows.length && <TableRow><TableCell colSpan={8} className="py-8 text-center text-muted-foreground">No receipts yet.</TableCell></TableRow>}{data?.rows.map((r) => {
      const customer = r.customer as { name?: string };
      const details = r.data as ReceiptData;
      const items = Array.isArray(r.items) ? r.items as unknown as ReceiptItem[] : [];
      return <TableRow key={r.id}><TableCell className="font-medium">{r.receipt_number}</TableCell><TableCell>{customer?.name || "—"}</TableCell><TableCell>{r.companies?.name || "—"}</TableCell><TableCell>{details?.install_date || "—"}</TableCell><TableCell className="whitespace-nowrap">{receiptMoney(receiptTotals(items, details?.tax).total)}</TableCell><TableCell><Badge variant={r.status === "completed" ? "default" : "secondary"}>{r.status === "completed" ? "Completed" : "Draft"}</Badge>{r.completed_at && <p className="mt-1 text-xs text-muted-foreground">{receiptStamp(r.completed_at)}</p>}</TableCell><TableCell>{receiptStamp(r.updated_at)}</TableCell><TableCell><div className="flex items-center gap-2"><Button size="sm" variant="outline" asChild><Link to={`${newPath}?edit=${r.id}`}>Open</Link></Button><Button size="sm" variant="ghost" asChild><a href={`${printPath}/${r.id}`} target="_blank" rel="noopener noreferrer">Print</a></Button><Button size="icon" variant="ghost" title="Delete receipt" aria-label={`Delete ${r.receipt_number}`} disabled={remove.isPending} onClick={() => { if (window.confirm(`Delete receipt ${r.receipt_number}? This cannot be undone.`)) remove.mutate(r); }}><Trash2 className="h-4 w-4 text-destructive" /></Button></div></TableCell></TableRow>;
    })}</TableBody></Table>}</div>
    {pages > 1 && <div className="flex items-center justify-end gap-2"><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => go(page - 1)}>Previous</Button><span className="text-sm">Page {page} of {pages}</span><Button variant="outline" size="sm" disabled={page >= pages} onClick={() => go(page + 1)}>Next</Button></div>}
  </div>;
}