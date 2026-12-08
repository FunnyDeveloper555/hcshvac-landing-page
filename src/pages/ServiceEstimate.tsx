import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Loader2, Printer } from "lucide-react";
import ServiceEstimateDocument from "@/components/admin/service/ServiceEstimateDocument";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Customer-facing page: the Service Repair Estimate from the emailed link (staff can preview drafts). */
export default function ServiceEstimate() {
  const { token } = useParams();
  const valid = !!token && UUID.test(token);
  const { data, isLoading, isError } = useQuery({
    queryKey: ["service-estimate-public", token], enabled: valid,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_service_estimate" as never, { _token: token } as never);
      if (error) throw error;
      return (data as any) || null;
    },
  });

  if (valid && isLoading) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!valid || isError || !data) return (
    <div className="flex min-h-screen items-center justify-center p-6 text-center">
      <p className="text-destructive">This estimate link is not valid.</p>
    </div>
  );

  const estimate = { ...data, customer: data.customer || {}, header: data.header || {}, equipment: data.equipment || {}, options: data.options || [] };
  return (
    <div className="min-h-screen bg-muted/40 py-6 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-[210mm] items-center justify-between gap-3 px-3 print:hidden">
        <div className="text-sm text-muted-foreground">{data.status === "draft" ? "Draft preview — not sent yet" : "Your service repair estimate"}</div>
        <Button variant="outline" size="sm" onClick={() => window.print()}><Printer className="mr-2 h-4 w-4" />Print / Save PDF</Button>
      </div>
      <ServiceEstimateDocument estimate={estimate} company={data.company} />
    </div>
  );
}
