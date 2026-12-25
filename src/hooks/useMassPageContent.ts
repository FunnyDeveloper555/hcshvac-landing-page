import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { MassPageOverrides, MassTextBlock, mergeMassContentRows } from "@/lib/massPages";

export interface MassPageContentRow {
  blocks: MassTextBlock[] | null;
  overrides: MassPageOverrides | null;
  /** True when the campaign (master or specific) is suspended or deleted. */
  blocked: boolean;
}

/**
 * Loads the admin-edited content for a single mass page.
 * The master template (campaign) content is used as the base and the
 * page-specific content is layered on top of it.
 */
export function useMassPageContent(
  companyId?: string | null,
  pagePath?: string | null,
  templatePath?: string | null,
) {
  const query = useQuery({
    queryKey: ["public-mass-content", companyId, pagePath, templatePath],
    enabled: !!companyId && !!(pagePath || templatePath),
    staleTime: 30_000,
    queryFn: async () => {
      const paths = [templatePath, pagePath].filter(Boolean) as string[];
      const { data, error } = await supabase
        .from("mass_page_content")
        .select("page_path, blocks, overrides, status")
        .eq("company_id", companyId)
        .in("page_path", paths);
      if (error) throw error;
      return mergeMassContentRows(data || [], pagePath, templatePath);
    },
  });
  return { ...(query.data || { blocks: null, overrides: null, blocked: true }), loading: query.isFetching, error: query.error };
}
