/** States and counties ticked in the company Service Area editor. Cities live in `service_areas`. */
export interface AreaCounty {
  county: string;
  stateCode: string;
}

export interface AreaSelection {
  states: string[];
  counties: AreaCounty[];
}

const EMPTY: AreaSelection = { states: [], counties: [] };

/** Reads the stored selection defensively: anything malformed becomes an empty selection. */
export function parseAreaSelection(raw: unknown): AreaSelection {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ...EMPTY };
  const value = raw as { states?: unknown; counties?: unknown };
  const states = Array.isArray(value.states)
    ? [...new Set(value.states.filter((s): s is string => typeof s === "string" && s.trim() !== ""))]
    : [];
  const counties: AreaCounty[] = [];
  if (Array.isArray(value.counties)) {
    value.counties.forEach((item) => {
      const county = (item as AreaCounty | null)?.county;
      const stateCode = (item as AreaCounty | null)?.stateCode;
      if (typeof county !== "string" || typeof stateCode !== "string" || !county || !stateCode) return;
      if (!counties.some((c) => c.county === county && c.stateCode === stateCode)) counties.push({ county, stateCode });
    });
  }
  return { states, counties };
}

/** What to store: every ticked state, and the ticked counties that belong to one of them. */
export function buildAreaSelection(states: string[], counties: AreaCounty[]): AreaSelection {
  const uniqueStates = [...new Set(states)];
  return parseAreaSelection({
    states: uniqueStates,
    counties: counties.filter((c) => uniqueStates.includes(c.stateCode)),
  });
}

/**
 * Combines the stored ticks with the states/counties implied by the saved cities,
 * so a state or county ticked without any city still reopens ticked.
 */
export function mergeAreaSelection(saved: AreaSelection, fromCities: AreaSelection): AreaSelection {
  return buildAreaSelection(
    [...fromCities.states, ...saved.states, ...fromCities.counties.map((c) => c.stateCode)],
    [...fromCities.counties, ...saved.counties],
  );
}
