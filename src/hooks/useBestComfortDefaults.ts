import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { BEST_COMFORT_SETTINGS_SLUG } from "@/lib/bestComfortWebsite";
import { readBestComfortDefaults, type BestComfortDefaults } from "@/lib/bestComfortSections";

import { POZITIVE_SLUG } from "@/lib/pozitiveWebsite";
import { readPozitiveDefaults, POZITIVE_SERVICES_SECTIONS, type PozitiveDefaults } from "@/lib/pozitiveSections";
import { BEST_COMFORT_SERVICES_SECTIONS } from "@/lib/bestComfortSections";
import { SERVICES_SECTIONS, type ServicesSectionDef } from "@/lib/blueFlameServicesPage";

const SITE = "/bestcomfort-site";
const page = async (name: string) => {
  const r = await fetch(`${SITE}/${name}.html`);
  if (!r.ok) throw new Error(`Could not load ${name}.html`);
  return r.text();
};

/**
 * Page Builder editors start from the text of the website the company actually uses.
 * Best Comfort and Pozitive return their uploaded template text and service sections.
 * Other companies keep the existing Blue Flame defaults.
 */
export function useBestComfortDefaults(companyId?: string): { loading: boolean; isError: boolean; defaults: (BestComfortDefaults & Partial<PozitiveDefaults>) | null; site: string | null; serviceSections: ServicesSectionDef[] } {
  const slug = useQuery({
    queryKey: ["company-slug", companyId], enabled: Boolean(companyId), staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("companies").select("slug").eq("id", companyId!).single();
      if (error) throw error;
      return data.slug as string | null;
    },
  });
  const usesPozitive = slug.data === POZITIVE_SLUG;
  const uses = slug.data === BEST_COMFORT_SETTINGS_SLUG || usesPozitive;
  const defaults = useQuery({
    queryKey: ["uploaded-website-defaults", slug.data], enabled: uses, staleTime: Infinity,
    queryFn: async () => {
      if (usesPozitive) {
        const names = ["index", "about", "services", "support", "glossary", "financing", "special-offers"];
        const html = await Promise.all(names.map(async name => {
          const path = name === "index" ? "/pozitive-site/index.html" : `/pozitive-site/pages/${name}.html`;
          const r = await fetch(path); if (!r.ok) throw new Error(`Could not load ${name}`); return r.text();
        }));
        return readPozitiveDefaults({index: html[0], about: html[1], services: html[2], support: html[3], glossary: html[4], financing: html[5], offers: html[6]});
      }
      const [index, about, services] = await Promise.all([page("index"), page("about"), page("services")]);
      return readBestComfortDefaults({ index, about, services });
    },
  });
  return {
    loading: Boolean(companyId) && (slug.isLoading || (uses && defaults.isLoading)),
    isError: slug.isError || (uses && defaults.isError),
    defaults: uses ? defaults.data ?? null : null,
    site: uses ? slug.data : null,
    serviceSections: usesPozitive ? POZITIVE_SERVICES_SECTIONS : uses ? BEST_COMFORT_SERVICES_SECTIONS : SERVICES_SECTIONS,
  };
}
