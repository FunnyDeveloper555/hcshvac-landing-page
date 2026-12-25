import { describe, it, expect } from "vitest";
import { activeMassPages, buildCountyGroups, mergeMassContentRows } from "../src/lib/massPages";

const company = { name: "Test HVAC" };
const groups = buildCountyGroups(["Joliet, Will County, IL"], { "joliet|il": { county: "Will County", zip: "60431" } });
const path = "/Furnace-WillCounty-JolietIL60431";
const template = "/__template/Furnace";

describe("active-only public campaigns", () => {
  it("does not publish a page without its own active campaign, even with an active master", () => {
    const rows = [{ page_path: template, status: "active" }];
    expect(mergeMassContentRows(rows, path, template).blocked).toBe(true);
    expect(activeMassPages(rows, company, groups)).toEqual([]);
  });
  it("publishes an explicitly active page even when its content is blank", () => {
    const rows = [{ page_path: path, status: "active" }];
    expect(mergeMassContentRows(rows, path, template).blocked).toBe(false);
    expect(activeMassPages(rows, company, groups).map((p) => p.path)).toEqual([path]);
  });
  it.each(["suspended", "deleted", null])("hides a campaign with status %s", (status) => {
    const rows = [{ page_path: path, status }];
    expect(mergeMassContentRows(rows, path, template).blocked).toBe(true);
    expect(activeMassPages(rows, company, groups)).toEqual([]);
  });
  it("a suspended master still blocks its active child", () => {
    const rows = [{ page_path: path, status: "active" }, { page_path: template, status: "suspended" }];
    expect(activeMassPages(rows, company, groups)).toEqual([]);
  });
});