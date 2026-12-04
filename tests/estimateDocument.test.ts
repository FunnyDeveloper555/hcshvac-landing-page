import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { equipmentCard, estimateDeposit, estimateDocModel } from "../src/lib/estimateDocument";

const furnace = {
  id: "p1", product_name: "96% Goodman Furnace", model_number: "GRVT960803BN", spec_type: "Furnace", selling_price: 4000,
  spot_images: ["https://example.com/f.jpg"],
  specifications: { afue: "0.96", our_cost: "1836", vendor: "Secret Supply", stages: "Two Stage", input_btu_s: "80000", output_btu_s: "76880", series_number: "GRVT96", blower_type: "ECM", parts_warranty: "10 Year Parts Warranty,", labor_warranty: "N/A" },
};

describe("estimate form document", () => {
  it("defaults the deposit to half the total", () => assert.equal(estimateDeposit(14900), 7450));
  it("uses the deposit staff typed, never more than the total", () => {
    assert.equal(estimateDeposit(14900, 2000), 2000);
    assert.equal(estimateDeposit(14900, "0"), 0);
    assert.equal(estimateDeposit(1000, 5000), 1000);
  });
  it("never prints our cost or vendor on an equipment card", () => {
    const c = equipmentCard(furnace);
    const out = JSON.stringify(c);
    assert.ok(!out.includes("1836") && !out.includes("Secret Supply"));
    assert.equal(c.badge, "96% AFUE");
    assert.equal(c.warranty, "10 Year Parts Warranty");
    assert.equal(c.keySpecs.length, 4);
  });
  it("builds totals, deposit and monthly payments from a saved estimate", () => {
    const m = estimateDocModel({
      lines: [{ id: "a", type: "product", title: "Furnace", qty: 2, unitPrice: 4000, unitOurCost: 1836, product: furnace }],
      discount: 500, totalFinance: [{ key: "k", label: null, months: 60, apr: 0, bdr: 0 }],
    });
    assert.deepEqual(m.totals, { subtotal: 8000, discount: 500, total: 7500 });
    assert.equal(m.deposit, 3750);
    assert.deepEqual(m.financing, [{ name: "60 months", term: "60 months", apr: 0, monthly: 125 }]);
    assert.equal(m.equipment.length, 1);
    assert.equal(m.equipment[0].qty, 2);
  });
});
