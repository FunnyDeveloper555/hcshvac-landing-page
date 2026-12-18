import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  buildCountyGroups,
  chooseCityMeta,
  cityLookup,
  CityRow,
  CityMeta,
  MassCountyGroup,
} from "@/lib/massPages";

/**
 * Loads county + zip metadata for a company's service areas so the Mass Pages
 * menu (and each generated page URL) can include county and zip.
 */
export const useMassPages = (serviceAreas: string[] | null | undefined) => {
  const [cityMeta, setCityMeta] = useState<Record<string, CityMeta>>({});
  const [loading, setLoading] = useState(false);

  const areasKey = (serviceAreas || []).join("|");

  useEffect(() => {
    const areas = serviceAreas || [];
    if (areas.length === 0) {
      setCityMeta({});
      return;
    }

    const { names: nameList, states } = cityLookup(areas);
    if (nameList.length === 0) return;

    let cancelled = false;
    const load = async () => {
      setLoading(true);
      const rows: CityRow[] = [];
      for (let i = 0; i < nameList.length; i += 200) {
        const { data } = await supabase
          .from("cities")
          .select("name, county, state_code, zip_codes")
          .in("name", nameList.slice(i, i + 200))
          .in("state_code", states);
        rows.push(...(data || []));
      }
      const map = chooseCityMeta(rows);

      if (!cancelled) {
        setCityMeta(map);
        setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [areasKey]);

  const groups: MassCountyGroup[] = useMemo(
    () => buildCountyGroups(serviceAreas, cityMeta),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [areasKey, cityMeta],
  );

  return { groups, cityMeta, loading };
};
