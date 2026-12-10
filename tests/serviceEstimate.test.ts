import { describe, expect, it } from "vitest";
import {
  PARTS_MATRIX, INSTALLATION_MATRIX, estimateSendBlockers, groupPartOptions, optionProgress, progressText, cleanOptions, estimateSummary, lineLabels, lineTotal, newOption, optionTotal, blankLine, specSummary,
  approvalProblem,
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

describe("bundle slots and progress", () => {
  it("counts 2 added and 1 remaining on a 3-part bundle, and ignores the labor line", () => {
    const o = newOption("bundle3");
    o.lines[0].name = "Capacitor"; o.lines[1].name = "Flame Sensor";
    expect(optionProgress(o)).toEqual({ slots: 3, added: 2, remaining: 1 });
    expect(progressText(o)).toBe("2 items have been added, 1 selection remaining");
  });

  it("will not send a bundle with an unfilled slot", () => {
    const o = newOption("bundle2");
    o.bundle_price = 389; o.lines[0].name = "Capacitor";
    const blockers = estimateSendBlockers({ customer: { email: "a@b.com" }, options: [o] });
    expect(blockers).toEqual(["Option 1 still needs 1 selection"]);
    o.lines[1].name = "Ignitor";
    expect(estimateSendBlockers({ customer: { email: "a@b.com" }, options: [o] })).toEqual([]);
  });
});

describe("parts lists", () => {
  it("gives installation estimates line sets and ground materials under Air Conditioning", () => {
    const ac = INSTALLATION_MATRIX.find((c) => c.category === "Air Conditioning")!.parts;
    ['Line Set 3/8"', 'Line Set 3/4"', 'Line Set 7/8"', "Tubing Insulation", "Pea Gravel (Bag)", "Crushed Stone (Bag)", "Sand (Bag)"].forEach((p) => expect(ac).toContain(p));
    expect(ac).not.toContain("R410a Freon");
    expect(PARTS_MATRIX[0].parts).toContain("R410a Freon");
  });

  it("groups saved options into columns in the saved order", () => {
    const row = (category: string, category_order: number, name: string, sort_order: number) => ({ id: name, kind: "repair", category, category_order, name, sort_order });
    const g = groupPartOptions([row("Furnace", 2, "Gas Valve", 2), row("Air Conditioning", 1, "Compressor", 1), row("Furnace", 2, "Capacitor", 1)]);
    expect(g.map((c) => c.category)).toEqual(["Air Conditioning", "Furnace"]);
    expect(g[1].parts).toEqual(["Capacitor", "Gas Valve"]);
  });
});

describe("customer online approval", () => {
  const one = [newOption("individual")];
  const two = [newOption("individual"), newOption("bundle2")];

  it("makes the customer choose when there is more than one option", () => {
    expect(approvalProblem({ options: two, optionId: null, name: "Jane Doe", agreed: true })).toBe("Choose the option you want");
    expect(approvalProblem({ options: two, optionId: "not-an-option", name: "Jane Doe", agreed: true })).toBe("Choose the option you want");
    expect(approvalProblem({ options: two, optionId: two[1].id, name: "Jane Doe", agreed: true })).toBeNull();
  });

  it("needs no choice when there is only one option", () => {
    expect(approvalProblem({ options: one, optionId: null, name: "Jane Doe", agreed: true })).toBeNull();
  });

  it("needs a typed full name and the authorization tick", () => {
    expect(approvalProblem({ options: one, name: " J ", agreed: true })).toBe("Type your full name");
    expect(approvalProblem({ options: one, name: "Jane Doe", agreed: false })).toBe("Tick the box to authorize the work");
  });
});
