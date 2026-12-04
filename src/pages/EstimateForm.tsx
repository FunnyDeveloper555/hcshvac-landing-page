import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Loader2, Printer } from "lucide-react";
import EstimateDocument from "@/components/admin/products/EstimateDocument";
import { estimateDocModel } from "@/lib/estimateDocument";
import { estimateValidUntil } from "@/lib/bundleMath";

/** Staff view of a saved estimate as the printable Estimate Form (estimates are readable by staff only). */
export default function EstimateForm() {
  const { id } = useParams();
  const { data, isLoading } = useQuery({
    queryKey: ["estimate-form", id], enabled: !!id,
    queryFn: async () => {
      const { data: est } = await supabase.from("product_estimates").select("*").eq("id", id!).maybeSingle();
      if (!est) return null;
      const { data: co } = est.company_id
        ? await supabase.from("companies").select("name, slug, logo_url, company_phone, company_email_primary, website_tagline, primary_color, company_address, company_city, company_state, company_zip_code").eq("id", est.company_id).maybeSingle()
        : { data: null };
      return { est, co: co as any };
    },
  });

  // Printed copies always include the full specifications.
  useEffect(() => {
    const open = () => document.querySelectorAll<HTMLDetailsElement>("details.estimate-specs").forEach((d) => { d.open = true; });
    window.addEventListener("beforeprint", open);
    return () => window.removeEventListener("beforeprint", open);
  }, []);

  if (isLoading) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!data) return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="text-destructive">This estimate could not be opened. Sign in to the admin panel and try again.</p>
      <Button asChild variant="outline"><Link to="/auth">Sign in</Link></Button>
    </div>
  );

  const d: any = data.est.data || {};
  const date = d.estDate || String(data.est.created_at).slice(0, 10);
  const co = data.co;
  const company = co && {
    name: co.name, slug: co.slug, logo_url: co.logo_url, phone: co.company_phone, email: co.company_email_primary, tagline: co.website_tagline, primary_color: co.primary_color,
    address: [co.company_address, co.company_city, [co.company_state, co.company_zip_code].filter(Boolean).join(" ")].filter(Boolean).join(", "),
  };

  return (
    <div className="min-h-screen bg-muted/40 py-6 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-[210mm] items-center justify-between gap-3 px-3 print:hidden">
        <Button asChild variant="ghost" size="sm"><Link to={`/admin/products/estimate?id=${data.est.id}`}><ArrowLeft className="mr-2 h-4 w-4" />Back to estimate</Link></Button>
        <Button variant="outline" size="sm" onClick={() => window.print()}><Printer className="mr-2 h-4 w-4" />Print / Save PDF</Button>
      </div>
      <div className="overflow-x-auto px-3 print:px-0">
        <EstimateDocument model={estimateDocModel(d)} company={company} number={data.est.estimate_number} date={date}
          validUntil={estimateValidUntil(new Date(`${date}T12:00`)).toISOString().slice(0, 10)} rep={d.rep} />
      </div>
    </div>
  );
}
