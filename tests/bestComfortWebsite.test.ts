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
