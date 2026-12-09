import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { EstimateKind, PartOptionRow, defaultMatrix, groupPartOptions } from "@/lib/serviceEstimate";

export const partOptionsKey = (kind: EstimateKind) => ["estimate-part-options", kind];

export async function fetchPartOptions(kind: EstimateKind): Promise<PartOptionRow[]> {
  const { data, error } = await supabase.from("estimate_part_options")
    .select("id, kind, category, category_order, name, sort_order").eq("kind", kind).order("category_order").order("sort_order").limit(1000);
  if (error) throw error;
  return (data as PartOptionRow[]) || [];
}

/** The Parts Filter columns staff maintain under Services; the built-in list is used only when none are saved. */
export function usePartsMatrix(kind: EstimateKind) {
  const q = useQuery({ queryKey: partOptionsKey(kind), queryFn: () => fetchPartOptions(kind), staleTime: 30000 });
  const saved = groupPartOptions(q.data || []);
  return { matrix: saved.length ? saved : defaultMatrix(kind), isLoading: q.isLoading };
}
