import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { statusLabel } from "@/lib/serviceEstimate";
import EstimateApprovalDocument from "./EstimateApprovalDocument";

/** Approval is a view of a saved estimate, not a second document with independent prices. */
export default function EstimateApprovalForm() {
  const [params,setParams] = useSearchParams();
  const appointment = params.get("appointment");
  const id = params.get("estimate");
  const page = Math.max(1,Number(params.get("page")) || 1);
  const { data, isLoading, isError } = useQuery({ queryKey:["estimate-approval-list",appointment,page], staleTime:30000, queryFn:async () => {
    let q = supabase.from("service_estimates").select("id,estimate_number,customer,status,public_token",{ count:"exact" }).order("created_at",{ ascending:false });
    if (appointment) q=q.eq("appointment_id",appointment);
    const { data,error,count }=await q.range((page-1)*20,page*20-1); if(error) throw error; return { rows:data || [],count:count || 0 };
  }});
  const { data: chosen, isLoading:loadingDoc, isError:docError } = useQuery({ queryKey:["estimate-approval-document",id], enabled:!!id, queryFn:async () => {
    const { data:r,error }=await supabase.from("service_estimates").select("public_token").eq("id",id!).maybeSingle(); if(error) throw error; if(!r) throw new Error("Estimate not found");
    const result=await supabase.rpc("get_service_estimate",{ _token:r.public_token }); if(result.error) throw result.error; return { doc:result.data as any,token:r.public_token };
  }});
  const change = (key:string,value:string) => setParams(prev => { const next=new URLSearchParams(prev); next.set(key,value); return next; });
  const link=chosen ? `/service-estimate-approval/${chosen.token}` : "";
  return <div className="space-y-4">
    <div className="flex flex-wrap justify-between gap-3"><div><h1 className="text-2xl font-bold">Field Service Estimate Approval</h1><p className="text-sm text-muted-foreground">Choose an existing estimate. Customer details, scope, prices and decisions stay synchronized.</p></div><Button variant="outline" asChild><Link to="/admin/service-estimates">All estimates</Link></Button></div>
    {isError && <p role="alert" className="text-destructive">Unable to load estimates. Please try again.</p>}
    {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <div className="space-y-2 rounded-md border p-3">
      <label htmlFor="approval-estimate" className="text-sm font-medium">Select estimate</label>
      <select id="approval-estimate" className="h-9 w-full rounded-md border bg-background px-3 text-sm" value={id || ""} onChange={ev=>change("estimate",ev.target.value)}><option value="">Choose an estimate</option>{data?.rows.map(r=><option key={r.id} value={r.id}>{r.estimate_number} · {(r.customer as any)?.name || (r.customer as any)?.ship_to?.name || "Customer"} · {statusLabel(r.status)}</option>)}</select>
      {!data?.rows.length && <p className="text-sm text-muted-foreground">No estimates for this appointment yet. Create a service repair estimate first.</p>}
      {appointment && <Button variant="outline" size="sm" asChild><Link to={`/admin/service-estimates/new?appointment=${appointment}`}>New Service Repair Estimate</Link></Button>}
      {(data?.count || 0)>20 && <div className="flex items-center gap-2"><Button size="sm" variant="outline" disabled={page===1} onClick={()=>change("page",String(page-1))}>Previous</Button><span className="text-sm">Page {page}</span><Button size="sm" variant="outline" disabled={page*20>=(data?.count || 0)} onClick={()=>change("page",String(page+1))}>Next</Button></div>}
    </div>}
    {docError && <p role="alert" className="text-destructive">Unable to load this estimate.</p>}
    {loadingDoc && <Loader2 className="h-5 w-5 animate-spin" />}
    {chosen?.doc && <>
      <div className="flex flex-wrap items-center gap-2"><Button variant="outline" asChild><Link to={`/admin/service-estimates/new?edit=${id}`}>Open Estimate / Email to Customer</Link></Button><Button variant="outline" onClick={async()=>{try {await navigator.clipboard.writeText(`${window.location.origin}${link}`);toast.success("Approval link copied");} catch {toast.error("Could not copy the link. Open Preview / Print and copy its address.");}}}>Copy Approval Link</Button><Button asChild><a href={link} target="_blank" rel="noopener noreferrer">Preview / Print</a></Button></div>
      {chosen.doc.status === "draft" && <p className="rounded-md border bg-muted p-3 text-sm">Draft preview only. Use Email to Customer in the estimate to send it before the customer can approve or decline.</p>}
      <EstimateApprovalDocument estimate={chosen.doc} company={chosen.doc.company} />
    </>}
  </div>;
}
