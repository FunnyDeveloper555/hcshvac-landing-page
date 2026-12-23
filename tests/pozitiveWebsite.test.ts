import { test } from "node:test";
import assert from "node:assert/strict";
import { pozitiveInPlacePage, rewritePozitiveLinks, pozitiveProduct, injectPozitiveProducts } from "../src/lib/pozitiveWebsite";
import { templateMassSite } from "../src/lib/templateMassPages";

test("Pozitive serves its pages on its own host and company preview only", () => {
  assert.equal(pozitiveInPlacePage("pozitivehvac.hcshvac.com", "/"), "/pozitive-site/index.html");
  assert.equal(pozitiveInPlacePage("pozitivehvac.hcshvac.com", "/pages/services.html"), "/pozitive-site/pages/services.html");
  assert.equal(pozitiveInPlacePage("localhost", "/company/pozitivehvac/contact.html"), "/pozitive-site/pages/contact.html");
  for (const path of ["/admin", "/auth", "/book/token", "/agreement/token"]) assert.equal(pozitiveInPlacePage("pozitivehvac.hcshvac.com", path), null);
  assert.equal(pozitiveInPlacePage("blueflameheatingcooling.com", "/"), null);
  assert.equal(pozitiveInPlacePage("bestcomforthvac.hcshvac.com", "/"), null);
});

test("Pozitive custom domains share pages and mass pages while keeping CRM paths separate", () => {
  for (const host of ["pozitivehvac.com", "www.pozitivehvac.com", "pozitivehvac.hcshvac.com", "POZITIVEHVAC.COM"]) {
    assert.equal(pozitiveInPlacePage(host, "/"), "/pozitive-site/index.html");
    assert.equal(pozitiveInPlacePage(host, "/products.html"), "/pozitive-site/pages/products.html");
    assert.equal(templateMassSite(host, "/mass-pages")?.slugs[0], "pozitivehvac");
    for (const path of ["/admin", "/auth", "/agreement/token"]) assert.equal(pozitiveInPlacePage(host, path), null);
  }
  assert.equal(pozitiveInPlacePage("notpozitivehvac.com", "/"), null);
  assert.equal(pozitiveInPlacePage("pozitivehvac.com.example.org", "/"), null);
});

test("preview links stay in the company website, including mass pages", () => {
  assert.equal(rewritePozitiveLinks('<a href="/products.html?id=a"><a href="/mass-pages"><script src="/pozitive-site/assets/js/main.js">', "/company/pozitivehvac"), '<a href="/company/pozitivehvac/products.html?id=a"><a href="/company/pozitivehvac/mass-pages"><script src="/pozitive-site/assets/js/main.js">');
  assert.equal(templateMassSite("pozitivehvac.hcshvac.com", "/mass-pages")?.slugs[0], "pozitivehvac");
  assert.equal(rewritePozitiveLinks('<a href="/company/pozitivehvac/mass-pages">', "/company/pozitivehvac"), '<a href="/company/pozitivehvac/mass-pages">');
});

test("public catalog never includes supplier costs or fixture prices", () => {
  const row = { id: "p1", product_name: "Furnace <test>", selling_price: 1234, vendor_costs: [{ name: "Private supplier", price: 21 }], our_cost: 21 };
  const p = pozitiveProduct(row);
  assert.equal(p.price_from, 1234);
  assert.deepEqual(p.vendors, []);
  assert.ok(!JSON.stringify(p).includes("Private supplier"));
  assert.equal(pozitiveProduct({ id: "p2", product_name: "Furnace" }).price_from, 0);
  assert.ok(!injectPozitiveProducts("<head></head>", [row]).includes("<test>"));
});