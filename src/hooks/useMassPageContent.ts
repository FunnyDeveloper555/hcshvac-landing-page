import { useEffect, useState } from "react";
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
  const [row, setRow] = useState<MassPageContentRow>({
    blocks: null,
    overrides: null,
    blocked: false,
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!companyId || (!pagePath && !templatePath)) {
      setRow({ blocks: null, overrides: null, blocked: false });
      return;
    }
    let active = true;
    setLoading(true);
    (async () => {
      const paths = [templatePath, pagePath].filter(Boolean) as string[];
      const { data } = await supabase
        .from("mass_page_content")
        .select("page_path, blocks, overrides, status")
        .eq("company_id", companyId)
        .in("page_path", paths);
      if (!active) return;

      setRow(mergeMassContentRows(data || [], pagePath, templatePath));
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [companyId, pagePath, templatePath]);

  return { ...row, loading };
}
