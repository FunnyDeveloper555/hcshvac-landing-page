import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Copy, Loader2, Pencil, Plus, Printer, Trash2 } from "lucide-react";
import { formatLongDate } from "@/lib/installationAgreement";

const PAGE = 25;
const STATUS: Record<string, string> = { draft: "Draft", sent: "Sent", signed: "Signed" };

export default function InstallationAgreementsList() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const status = params.get("status") || "all";
  const page = Math.max(1, parseInt(params.get("page") || "1", 10) || 1);
  const patch = (p: Record<string, string>) => setParams((prev) => {
    const n = new URLSearchParams(prev);
    Object.entries(p).forEach(([k, v]) => (v ? n.set(k, v) : n.delete(k)));
    return n;
  }, { replace: true });

  const { data, isLoading, error } = useQuery({
    queryKey: ["installation-agreements", q, status, page],
    queryFn: async () => {
      let query = supabase.from("installation_agreements" as any)
        .select("id, agreement_number, customer_name, customer_street, estimate_number, start_date, start_time, status, signed_at, public_token, company:companies(name)", { count: "exact" })
        .order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
      if (status !== "all") query = query.eq("status", status);
      const t = q.trim().replace(/[%,()]/g, "");
      if (t) query = query.or(`customer_name.ilike.%${t}%,agreement_number.ilike.%${t}%,estimate_number.ilike.%${t}%`);
      const res = await query;
      if (res.error) throw res.error;
      return { rows: (res.data as any[]) || [], count: res.count || 0 };
    },
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("installation_agreements" as any).delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["installation-agreements"] }); toast({ title: "Agreement deleted" }); },
    onError: (e: any) => toast({ title: "Delete failed", description: e.message, variant: "destructive" }),
  });

  const pages = Math.max(1, Math.ceil((data?.count || 0) / PAGE));
  const linkOf = (r: any) => `${window.location.origin}/agreement/${r.public_token}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Installation Agreements</h1>
        <Button asChild><Link to="/admin/installations/agreements/new"><Plus className="mr-2 h-4 w-4" />New Installation Agreement</Link></Button>
      </div>
      <div className="flex flex-wrap gap-2">
        <Input className="max-w-xs" value={q} onChange={(e) => patch({ q: e.target.value, page: "" })} placeholder="Search customer, agreement or estimate #" aria-label="Search agreements" />
        <Select value={status} onValueChange={(v) => patch({ status: v === "all" ? "" : v, page: "" })}>
          <SelectTrigger className="w-40" aria-label="Status"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {Object.entries(STATUS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b bg-muted/50 text-left">
            <tr>{["Agreement #", "Customer", "Company", "Estimate #", "Installation start", "Status", ""].map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={7} className="p-6 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></td></tr>}
            {error && <tr><td colSpan={7} className="p-6 text-center text-destructive">{(error as Error).message}</td></tr>}
            {!isLoading && !error && data?.rows.length === 0 && <tr><td colSpan={7} className="p-6 text-center text-muted-foreground">No agreements yet.</td></tr>}
            {data?.rows.map((r) => (
              <tr key={r.id} className="border-b last:border-0">
                <td className="px-3 py-2 font-medium"><Link className="underline-offset-2 hover:underline" to={`/admin/installations/agreements/new?edit=${r.id}`}>{r.agreement_number}</Link></td>
                <td className="px-3 py-2">{r.customer_name}<div className="text-xs text-muted-foreground">{r.customer_street}</div></td>
                <td className="px-3 py-2">{r.company?.name || "—"}</td>
                <td className="px-3 py-2">{r.estimate_number || "—"}</td>
                <td className="px-3 py-2">{r.start_date ? `${formatLongDate(r.start_date)}${r.start_time ? `, ${r.start_time}` : ""}` : "—"}</td>
                <td className="px-3 py-2"><Badge variant={r.status === "signed" ? "default" : r.status === "sent" ? "secondary" : "outline"}>{STATUS[r.status] || r.status}</Badge></td>
                <td className="px-3 py-2">
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" size="icon" asChild aria-label="Edit"><Link to={`/admin/installations/agreements/new?edit=${r.id}`}><Pencil className="h-4 w-4" /></Link></Button>
                    <Button variant="ghost" size="icon" asChild aria-label="Print"><a href={`${linkOf(r)}?print=1`} target="_blank" rel="noopener noreferrer"><Printer className="h-4 w-4" /></a></Button>
                    <Button variant="ghost" size="icon" aria-label="Copy customer link" onClick={() => { navigator.clipboard.writeText(linkOf(r)); toast({ title: "Customer link copied" }); }}><Copy className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" aria-label="Delete" disabled={remove.isPending} onClick={() => { if (confirm(`Delete agreement ${r.agreement_number}?`)) remove.mutate(r.id); }}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{data?.count || 0} agreement{data?.count === 1 ? "" : "s"}</span>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => patch({ page: String(page - 1) })}>Previous</Button>
          <span>Page {page} of {pages}</span>
          <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => patch({ page: String(page + 1) })}>Next</Button>
        </div>
      </div>
    </div>
  );
}
