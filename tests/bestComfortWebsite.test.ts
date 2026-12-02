import { test } from "node:test";
import assert from "node:assert/strict";
import { bestComfortInPlacePage, bestComfortWebsiteDestination, rewriteBestComfortAssets } from "../src/lib/bestComfortWebsite";
import { blueFlameInPlacePage } from "../src/lib/blueFlameWebsite";

test("Best Comfort's address shows the uploaded pages at clean URLs", () => {
  assert.equal(bestComfortInPlacePage("bestcomforthvac.hcshvac.com", "/"), "/bestcomfort-site/index.html");
  assert.equal(bestComfortInPlacePage("bestcomforthvac.hcshvac.com", "/services.html"), "/bestcomfort-site/services.html");
  assert.equal(bestComfortWebsiteDestination("/company/bestcomforthvac"), "/bestcomfort-site/index.html");
});

test("CRM paths and other companies are untouched", () => {
  assert.equal(bestComfortInPlacePage("bestcomforthvac.hcshvac.com", "/admin"), null);
  assert.equal(bestComfortInPlacePage("bestcomforthvac.hcshvac.com", "/book/x"), null);
  assert.equal(bestComfortInPlacePage("blueflameheatingcooling.com", "/"), null);
  assert.equal(bestComfortInPlacePage("hcshvac.com", "/"), null);
  assert.equal(blueFlameInPlacePage("bestcomforthvac.hcshvac.com", "/"), null);
  assert.equal(bestComfortWebsiteDestination("/company/bestcomforthvacchicago"), null);
});

test("asset paths resolve from the domain root while page links stay clean", () => {
  assert.equal(
    rewriteBestComfortAssets(`<link href="css/style.css?v=1"><img src="images/a.jpg"><a href="about.html"><div style="background:url('images/b.jpg')">`),
    `<link href="/bestcomfort-site/css/style.css?v=1"><img src="/bestcomfort-site/images/a.jpg"><a href="about.html"><div style="background:url('/bestcomfort-site/images/b.jpg')">`,
  );
});

import { bestComfortCapacity, bestComfortCategory, injectBestComfortProducts, toBestComfortProduct } from "../src/lib/bestComfortProducts";

test("Best Comfort products come from the Products module without internal costs", () => {
  const row = {
    id: "p1", product_name: "96% Goodman GD9S960804CN Residential Single stage Furnace", brand_name: "Goodman",
    afue: "96%", spot_images: ["https://x.test/a.jpg"], selling_price: null,
    specifications: { input_btu_s: "80000", our_cost: 999, vendor: "Secret Supply", vendor_costs: [{ price: 5 }], stages: "Single stage" },
  };
  const p = toBestComfortProduct(row);
  assert.equal(p.category, "furnaces");
  assert.equal(p.btu, "80,000 BTU");
  assert.equal(p.price_from, 0);
  assert.equal(p.image, "https://x.test/a.jpg");
  const json = JSON.stringify(p);
  assert.ok(!json.includes("999") && !json.includes("Secret Supply"));
  const html = injectBestComfortProducts('<script src="js/products-data.js?v=10.18"></script>', [p]);
  assert.ok(html.includes("window.BOILER_PRODUCTS") && !html.includes("products-data.js"));
});

test("Best Comfort catalog groups equipment by type and size", () => {
  assert.equal(bestComfortCategory({ id: "a", product_name: "York CTF 3 Ton Cased A-Coil R-454B" }), "coils");
  assert.equal(bestComfortCategory({ id: "b", product_name: "York HH8 2 Ton Variable-Speed Heat Pump" }), "heat-pumps");
  assert.equal(bestComfortCategory({ id: "c", product_name: "Rheem 2 Ton 14 SEER2 Air Conditioner R-454B" }), "air-conditioners");
  assert.equal(bestComfortCapacity({ id: "d", product_name: "Rheem RA14AY30AJ1NA Residential 2.5 Tons / 30,000 BTU" }), "2.5 Ton");
  assert.equal(bestComfortCapacity({ id: "e", product_name: "Navien NFB-175H Tankless Boiler 175,000 BTU" }), "175,000 BTU");
});
