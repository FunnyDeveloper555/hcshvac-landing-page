import { describe, expect, it } from "vitest";
import { buildAreaSelection, mergeAreaSelection, parseAreaSelection } from "@/lib/serviceAreaSelection";

describe("company service area selection", () => {
  it("keeps a state and county that were ticked without any city", () => {
    const saved = parseAreaSelection({ states: ["IL", "IN"], counties: [{ county: "Lake County", stateCode: "IN" }] });
    const fromCities = { states: ["IL"], counties: [{ county: "Cook County", stateCode: "IL" }] };
    expect(mergeAreaSelection(saved, fromCities)).toEqual({
      states: ["IL", "IN"],
      counties: [
        { county: "Cook County", stateCode: "IL" },
        { county: "Lake County", stateCode: "IN" },
      ],
    });
  });

  it("drops counties of a state that is no longer ticked", () => {
    expect(
      buildAreaSelection(["IL"], [
        { county: "Cook County", stateCode: "IL" },
        { county: "Lake County", stateCode: "IN" },
      ]),
    ).toEqual({ states: ["IL"], counties: [{ county: "Cook County", stateCode: "IL" }] });
  });

  it("treats a missing or malformed stored value as nothing ticked", () => {
    expect(parseAreaSelection(null)).toEqual({ states: [], counties: [] });
    expect(parseAreaSelection({ states: "IL", counties: [{ county: 5 }] })).toEqual({ states: [], counties: [] });
  });
});
