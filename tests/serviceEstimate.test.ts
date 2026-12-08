import { describe, expect, it } from "vitest";
import {
  PARTS_MATRIX, cleanOptions, estimateSummary, lineLabels, lineTotal, newOption, optionTotal, blankLine, specSummary,
} from "../src/lib/serviceEstimate";

describe("service repair estimate money rules", () => {
  it("multiplies quantity by price on an individual line", () => {
    expect(lineTotal(blankLine({ qty: 3, price: 24.5 }))).toBe(73.5);
  });

  it("adds the lines of an individual estimate", () => {
    const o = newOption("individual");
    o.lines = [blankLine({ qty: 2, price: 40 }), blankLine({ qty: 1, price: 19.99 })];
    expect(optionTotal(o)).toBe(99.99);
  });

  it("prices a bundle once and shows parts as INCLUDED and labor as N/A", () => {
    const o = newOption("bundle2");
    o.bundle_price = 389;
    o.lines[0].price = 500; // ignored inside a bundle
    expect(o.lines).toHaveLength(3);
    expect(optionTotal(o)).toBe(389);
    expect(lineLabels(o, o.lines[0])).toEqual({ price: "INCLUDED", total: "INCLUDED" });
    expect(lineLabels(o, o.lines[2])).toEqual({ price: "N/A", total: "N/A" });
  });

  it("a 3 parts bundle has three parts and the flat rate labor line", () => {
    const o = newOption("bundle3");
    expect(o.lines.filter((l) => !l.labor)).toHaveLength(3);
    expect(o.lines[3].description).toBe("Flat Rate Bundled Labor Included");
  });

  it("summary = chosen option total, deposit, balance and final due", () => {
    const a = newOption("individual"); a.lines = [blankLine({ qty: 1, price: 200 })];
    const b = newOption("bundle2"); b.bundle_price = 450;
    expect(estimateSummary([a, b], b.id, 150)).toMatchObject({ total: 450, deposit: 150, balance: 300, finalDue: 300 });
    expect(estimateSummary([a, b], null, 0)).toMatchObject({ total: 200, balance: 200 });
    expect(estimateSummary([a, b], a.id, 999).deposit).toBe(200);
  });

  it("customer-safe options carry no cost fields", () => {
    const o = newOption("individual");
    (o.lines[0] as any).our_cost = 12;
    expect(JSON.stringify(cleanOptions([o]))).not.toContain("our_cost");
  });
});

describe("parts filter", () => {
  it("has the six categories from the drawing", () => {
    expect(PARTS_MATRIX.map((c) => c.category)).toEqual([
      "Air Conditioning", "Furnace", "Air Handler", "Boiler/Water Heater", "Special Order Parts", "Air Quality Equipment/Parts",
    ]);
  });
  it("describes picked specifications in filter order", () => {
    expect(specSummary("Capacitor (Start)", { design: "Round", mfd: "45" })).toBe("45 MFD · Round");
  });
});
