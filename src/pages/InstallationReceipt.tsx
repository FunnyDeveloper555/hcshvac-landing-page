import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Loader2, Printer } from "lucide-react";
import InstallationReceiptDocument from "@/components/admin/installations/InstallationReceiptDocument";
import type { InstallationReceipt as Receipt } from "@/lib/installationReceipt";

export default function InstallationReceipt({ service = false }: { service?: boolean }) {
  const table = service ? "field_service_receipts" : "installation_receipts";
  const newPath = service ? "/admin/service-receipts/new" : "/admin/installations/receipts/new";
  const { id } = useParams();
  const valid = !!id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  const { data, isLoading } = useQuery({ queryKey: [service ? "field_service_receipts-print" : "installation-receipt-print", id], enabled: valid, staleTime: 30000, queryFn: async () => {
    if (!id) return null;
    // Never select internal_notes on the customer-copy/print screen.
    const { data: row, error } = await supabase.from(table).select(service ? "id, receipt_number, company_id, customer, data, items, status, completed_at, created_at, updated_at" : "id, receipt_number, company_id, customer, data, items, units, status, completed_at, created_at, updated_at").eq("id", id).maybeSingle();
    if (error) throw error;
    if (!row) return null;
    const r = row as unknown as Receipt;
    const { data: co, error: coError } = r.company_id ? await supabase.from("companies").select("name, slug, logo_url, company_phone, company_email_primary, website_tagline, primary_color, company_address, company_city, company_state, company_zip_code").eq("id", r.company_id).maybeSingle() : { data: null, error: null };
    if (coError) throw coError;
    return { receipt: { ...r, customer: r.customer || {}, data: r.data || {}, items: Array.isArray(r.items) ? r.items : [], units: Array.isArray(r.units) ? r.units : [] } as unknown as Receipt, company: co && { name: co.name, slug: co.slug, logo_url: co.logo_url, phone: co.company_phone, email: co.company_email_primary, tagline: co.website_tagline, primary_color: co.primary_color, address: [co.company_address, co.company_city, [co.company_state, co.company_zip_code].filter(Boolean).join(" ")].filter(Boolean).join(", ") } };
  } });
  if (valid && isLoading) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!data) return <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center"><p className="text-destructive">This receipt could not be opened. Sign in to the admin panel and try again.</p><Button asChild variant="outline"><Link to="/auth">Sign in</Link></Button></div>;
  return <div className="min-h-screen bg-muted/40 py-6 print:bg-background print:py-0"><div className="mx-auto mb-4 flex max-w-[210mm] flex-wrap items-center justify-between gap-2 px-3 print:hidden"><Button asChild variant="ghost" size="sm"><Link to={`${newPath}?edit=${id}`}><ArrowLeft className="mr-2 h-4 w-4" />Back to receipt</Link></Button><Button variant="outline" size="sm" onClick={() => window.print()}><Printer className="mr-2 h-4 w-4" />Print / Save PDF</Button></div><div className="px-3 print:px-0"><InstallationReceiptDocument service={service} receipt={data.receipt} company={data.company} /></div></div>;
}