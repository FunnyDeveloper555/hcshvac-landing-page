import { describe, expect, it } from "vitest";
import { MASS_SERVICES, buildCountyGroups, mergeMassContentRows, resolveMassPage } from "../src/lib/massPages";
import { MASS_BODY_SLOT, fillMassShell, isMassCandidatePath, massIndexParts, massPageParts, massShell, mergeCountyGroups, pickMassOffice, templateMassSite } from "../src/lib/templateMassPages";

const company = { id: "c1", name: "Test Heating", company_phone: "(815) 555-0100", hvac_brands_service: ["Carrier", "Trane"] };
const groups = buildCountyGroups(["Joliet, Will County, IL", "Lockport, Will County, IL"], { "joliet|il": { county: "Will County", zip: "60431" }, "lockport|il": { county: "Will County", zip: "60441" } });
const page = resolveMassPage("Furnace-WillCounty-JolietIL60431", company, groups)!;

describe("mass pages on the uploaded websites", () => {
  it("handles mass page addresses only on the two uploaded websites", () => {
    expect(templateMassSite("www.blueflameheatingcooling.com", "/Furnace-WillCounty-JolietIL60431")?.slugs).toEqual(["blueflameheatingcooling"]);
    expect(templateMassSite("blueflameheatingcooling.com", "/mass-pages")?.skin).toBe("blueflame");
    expect(templateMassSite("hcshvac.com", "/Furnace-WillCounty-JolietIL60431")).toBeNull();
    expect(isMassCandidatePath("/about.html")).toBe(false);
    expect(isMassCandidatePath("/admin/products")).toBe(false);
    expect(isMassCandidatePath("/admin")).toBe(false);
  });
  it("builds the Best Comfort website from both offices, Joliet first", () => {
    expect(templateMassSite("bestcomforthvac.hcshvac.com", "/mass-pages")?.slugs).toEqual(["bestcomforthvac", "bestcomforthvacchicago"]);
  });
  it("lists a city once when two offices serve it", () => {
    const chicago = buildCountyGroups(["Joliet, Will County, IL", "Alsip, Cook County, IL"], { "joliet|il": { county: "Will County", zip: "60431" }, "alsip|il": { county: "Cook County", zip: "60803" } });
    const merged = mergeCountyGroups([groups, chicago]);
    expect(merged.map((g) => g.county)).toEqual(["Cook County", "Will County"]);
    expect(merged[1].locations.map((l) => l.city)).toEqual(["Joliet", "Lockport"]);
  });
  it("takes a shared city's page from the office with a live campaign, and hides it when every office suspended it", () => {
    expect(pickMassOffice([{ office: "joliet", blocked: false, hasContent: false }, { office: "chicago", blocked: false, hasContent: true }])).toBe("chicago");
    expect(pickMassOffice([{ office: "joliet", blocked: true, hasContent: true }, { office: "chicago", blocked: false, hasContent: false }])).toBe("chicago");
    expect(pickMassOffice([{ office: "joliet", blocked: false, hasContent: false }, { office: "chicago", blocked: false, hasContent: false }])).toBe("joliet");
    expect(pickMassOffice([{ office: "joliet", blocked: true, hasContent: true }])).toBeNull();
  });
  it("never falls back to an unsaved office when another office suspends its campaign", () => {
    const path = "/Furnace-WillCounty-JolietIL60431";
    const unsaved = mergeMassContentRows([], path, "/__template/Furnace");
    const suspended = mergeMassContentRows([{ page_path: path, status: "suspended" }], path, "/__template/Furnace");
    expect(pickMassOffice([{ office: "joliet", blocked: unsaved.blocked, hasContent: false }, { office: "chicago", blocked: suspended.blocked, hasContent: true }])).toBeNull();
  });
  it("hides a page whose master campaign is suspended and layers page content over the master", () => {
    const rows = [
      { page_path: "/__template/Furnace", status: "active", overrides: { heading: "Master", intro: "Master intro" } },
      { page_path: "/Furnace-WillCounty-JolietIL60431", status: "active", overrides: { heading: "Joliet" } },
    ];
    const merged = mergeMassContentRows(rows, "/Furnace-WillCounty-JolietIL60431", "/__template/Furnace");
    expect(merged.blocked).toBe(false);
    expect(merged.overrides).toMatchObject({ heading: "Joliet", intro: "Master intro" });
    expect(mergeMassContentRows([{ ...rows[0], status: "suspended" }], "/Furnace-WillCounty-JolietIL60431", "/__template/Furnace").blocked).toBe(true);
  });
  it("shows saved campaign text, escapes it, and skips switched-off sections", () => {
    const parts = massPageParts("blueflame", company, page, groups, { blocks: null, overrides: { heading: "<b>Furnace</b> help", sections: { brands: false } } });
    expect(parts.body).toContain("&lt;b&gt;Furnace&lt;/b&gt; help");
    expect(parts.body).not.toContain("<b>Furnace</b>");
    expect(parts.body).not.toContain("mass-chips");
    expect(parts.body).toContain('href="tel:8155550100"');
    expect(parts.body).not.toContain('href="/Furnace-WillCounty-LockportIL60441"');
    expect(parts.title).toContain("Furnace in Joliet, IL 60431");
  });
  it("links only saved active campaigns with their exact addresses", () => {
    const path = "/Residential-Emergency-FurnaceInstallation-WillCounty-JolietIL60431";
    const body = massIndexParts("bestcomfort", company, groups, [{ path, page: resolveMassPage(path, company, groups)! }]).body;
    expect(body).toContain(`href="${path}"`);
    expect(body).not.toContain('href="/Boiler-WillCounty-LockportIL60441"');
    expect(body).toContain("1 active page across 1 county");
    expect(massIndexParts("bestcomfort", company, groups).body).toContain("No active campaign pages");
  });
  it("swaps the template page's own content for the mass page and keeps header and footer", () => {
    const html = '<html><head><title>About</title><meta name="description" content="x"></head><body><header class="site-header"><a href="about.html" class="nav-link active">About</a></header><section class="page-hero">old hero</section><main class="section">old body</main><footer class="site-footer">f</footer></body></html>';
    const shell = massShell("blueflame", html, { title: "T & Co", description: 'D "q"' }, "https://x.test/p")!;
    expect(shell).toContain(MASS_BODY_SLOT);
    expect(shell).not.toContain("old hero");
    expect(shell).not.toContain("old body");
    expect(shell).toContain("<title>T &amp; Co</title>");
    expect(shell).toContain('class="nav-link">About');
    expect(shell).toContain('<footer class="site-footer">f</footer>');
    expect(fillMassShell(shell, "<p>$1 body</p>")).toContain("<p>$1 body</p>");
    expect(massShell("bestcomfort", html, { title: "t", description: "d" }, "https://x.test/p")).toBeNull();
  });
});
