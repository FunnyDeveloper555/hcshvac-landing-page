import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Loader2, Printer } from "lucide-react";
import FieldReportDocument from "@/components/admin/service/FieldReportDocument";
import { useReportPhotos } from "@/hooks/useReportPhotos";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Staff view of a saved Field Service Report as the printable sheet (reports and their photos are readable by staff only). */
export default function FieldReport({ buyerSeller = false, rightToRepair = false }: { buyerSeller?: boolean; rightToRepair?: boolean }) {
  const table = rightToRepair ? "right_to_repair_forms" : buyerSeller ? "buyer_seller_reports" : "field_service_reports";
  const listPath = rightToRepair ? "/admin/right-to-repair" : buyerSeller ? "/admin/buyer-seller-reports" : "/admin/field-reports";
  const { id } = useParams();
  const valid = !!id && UUID.test(id);
  const { data, isLoading } = useQuery({
    queryKey: ["field-report-print", table, id], enabled: valid,
    queryFn: async () => {
      // The staff-only notes are deliberately not selected: this page is what gets printed and handed over.
      const { data: rep, error } = await supabase.from(table)
        .select("id, report_number, report_type, company_id, customer, data, photos, status, completed_at, created_at, updated_at").eq("id", id!).maybeSingle();
      if (error) throw error;
      if (!rep) return null;
      const { data: co } = rep.company_id
        ? await supabase.from("companies").select("name, slug, logo_url, company_phone, company_email_primary, website_tagline, primary_color, company_address, company_city, company_state, company_zip_code").eq("id", rep.company_id).maybeSingle()
        : { data: null };
      return { rep: rep as any, co: co as any };
    },
  });
  const { photos } = useReportPhotos(data?.rep?.photos);

  if (valid && isLoading) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!data) return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="text-destructive">This report could not be opened. Sign in to the admin panel and try again.</p>
      <Button asChild variant="outline"><Link to="/auth">Sign in</Link></Button>
    </div>
  );

  const co = data.co;
  const company = co && {
    name: co.name, slug: co.slug, logo_url: co.logo_url, phone: co.company_phone, email: co.company_email_primary, tagline: co.website_tagline, primary_color: co.primary_color,
    address: [co.company_address, co.company_city, [co.company_state, co.company_zip_code].filter(Boolean).join(" ")].filter(Boolean).join(", "),
  };

  return (
    <div className="min-h-screen bg-muted/40 py-6 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-[210mm] items-center justify-between gap-3 px-3 print:hidden">
        <Button asChild variant="ghost" size="sm"><Link to={`${listPath}/new?edit=${data.rep.id}`}><ArrowLeft className="mr-2 h-4 w-4" />Back to report</Link></Button>
        <Button variant="outline" size="sm" onClick={() => window.print()}><Printer className="mr-2 h-4 w-4" />Print / Save PDF</Button>
      </div>
      <div className="overflow-x-auto px-3 print:px-0">
        <FieldReportDocument report={data.rep} photos={photos} company={company} />
      </div>
    </div>
  );
}
