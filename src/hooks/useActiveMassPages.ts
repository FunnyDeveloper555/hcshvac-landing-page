import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { activeMassPages, MassContentRow, MassCountyGroup } from "@/lib/massPages";

/** Shared active-only directory data for the React company websites. */
export function useActiveMassPages(company: Record<string, unknown>, groups: MassCountyGroup[]) {
  const query = useQuery({
    queryKey: ["public-mass-campaigns", company.id],
    enabled: !!company.id,
    staleTime: 30_000,
    queryFn: async () => {
      const rows: MassContentRow[] = [];
      for (let offset = 0; ; ) {
        const { data, error } = await supabase.from("mass_page_content")
          .select("page_path,status").eq("company_id", String(company.id))
          .order("page_path").range(offset, offset + 499);
        if (error) throw error;
        if (!data.length) break;
        rows.push(...data);
        offset += data.length;
      }
      return rows;
    },
  });
  return { pages: activeMassPages(query.data || [], company, groups), loading: query.isLoading, error: query.error };
}