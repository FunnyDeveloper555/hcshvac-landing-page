import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { BEST_COMFORT_SETTINGS_SLUG } from "@/lib/bestComfortWebsite";
import { readBestComfortDefaults, type BestComfortDefaults } from "@/lib/bestComfortSections";

const SITE = "/bestcomfort-site";
const page = async (name: string) => {
  const r = await fetch(`${SITE}/${name}.html`);
  if (!r.ok) throw new Error(`Could not load ${name}.html`);
  return r.text();
};

/**
 * Page Builder editors start from the text of the website the company actually uses.
 * For the company behind the Best Comfort website this returns that template's own text
 * (`defaults`); for every other company `defaults` is null and the editors keep their Blue Flame text.
 */
export function useBestComfortDefaults(companyId?: string): { loading: boolean; isError: boolean; defaults: BestComfortDefaults | null } {
  const slug = useQuery({
    queryKey: ["company-slug", companyId], enabled: Boolean(companyId), staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("companies").select("slug").eq("id", companyId!).single();
      if (error) throw error;
      return data.slug as string | null;
    },
  });
  const uses = slug.data === BEST_COMFORT_SETTINGS_SLUG;
  const defaults = useQuery({
    queryKey: ["bestcomfort-defaults"], enabled: uses, staleTime: Infinity,
    queryFn: async () => {
      const [index, about, services] = await Promise.all([page("index"), page("about"), page("services")]);
      return readBestComfortDefaults({ index, about, services });
    },
  });
  return {
    loading: Boolean(companyId) && (slug.isLoading || (uses && defaults.isLoading)),
    isError: slug.isError || (uses && defaults.isError),
    defaults: uses ? defaults.data ?? null : null,
  };
}
