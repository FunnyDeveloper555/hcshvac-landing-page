import { describe, expect, it } from "vitest";
import { cleanReportData, reportPhotoPath, reportProblems, reportSections, reportTitle, reportType, rightToRepairText } from "../src/lib/fieldReport";

const base = { customer: { name: "Ethan Meadows" }, data: { technician: "Nick Kowal", visit_date: "2026-12-11", findings: "Replaced capacitor." } };

describe("field service report rules", () => {
  it("shows report basis only on an inspection report", () => {
    expect(reportSections("inspection").basis).toBe(true);
    expect(reportSections("field").basis).toBe(false);
    expect(reportSections("job_notes").basis).toBe(false);
  });

  it("shows the hand-off fields only on escalation and transfer reports", () => {
    expect(reportSections("escalation").handoff).toBe(true);
    expect(reportSections("transfer").handoff).toBe(true);
    expect(reportSections("field").handoff).toBe(false);
    expect(reportSections("escalation").toLabel).toBe("Escalate to");
    expect(reportSections("transfer").toLabel).toBe("Transfer to");
  });

  it("uses the template's title for an inspection report", () => {
    expect(reportTitle("inspection")).toBe("Field Service/Inspection Report");
    expect(reportType("something-else")).toBe("field");
  });

  it("lets a filled field report be completed", () => {
    expect(reportProblems({ ...base, report_type: "field" })).toEqual([]);
  });

  it("needs technician, visit date and the written report", () => {
    const p = reportProblems({ report_type: "job_notes", customer: { name: "A" }, data: {} });
    expect(p).toEqual(["Add the technician", "Add the visit date", "Write the job notes"]);
  });

  it("needs the equipment inspected on an inspection report", () => {
    expect(reportProblems({ ...base, report_type: "inspection" })).toEqual(["Add the equipment inspected"]);
  });

  it("needs who and why on an escalation or transfer", () => {
    expect(reportProblems({ ...base, report_type: "escalation" })).toEqual(["Say who to escalate to", "Give the reason"]);
    expect(reportProblems({ ...base, report_type: "transfer", data: { ...base.data, to: "Marco", reason: "Boiler specialist" } })).toEqual([]);
  });

  it("drops answers that belong to another report type", () => {
    const d = { findings: "x", basis: "annual", equipment: "Furnace", to: "Marco", reason: "r", next_step: "n" };
    expect(cleanReportData("job_notes", d)).toEqual({ findings: "x" });
    expect(cleanReportData("inspection", d)).toEqual({ findings: "x", basis: "annual", equipment: "Furnace" });
    expect(cleanReportData("escalation", d)).toEqual({ findings: "x", to: "Marco", reason: "r", next_step: "n" });
  });

  it("stores each report's files in its own private folder", () => {
    expect(reportPhotoPath("abc", "my photo (1).jpg", 5)).toBe("field-reports/abc/5-my_photo__1_.jpg");
  });
  it("uses the Buyer/Seller title and summary without inspection or handoff fields", () => {
    expect(reportTitle("buyer_seller")).toBe("Buyer/Seller Report Form");
    expect(reportSections("buyer_seller")).toMatchObject({ equipment: false, basis: false, handoff: false, findingsLabel: "Report summary" });
  });
  it("requires the property address and inspection date for Buyer/Seller completion", () => {
    expect(reportProblems({ report_type: "buyer_seller", customer: { name: "Test Buyer" }, data: { technician: "Test Tech", findings: "Test summary" } })).toEqual(["Add the inspection date", "Add the property address"]);
    expect(reportProblems({ ...base, report_type: "buyer_seller", customer: { name: "Test Buyer", ship_to: { street: "123 Test Street" } } })).toEqual([]);
  });
  it("preserves seller details on Buyer/Seller reports but drops unrelated type answers", () => {
    expect(cleanReportData("buyer_seller", { seller: "Test Agent", findings: "Summary", equipment: "Furnace", basis: "Inspection", to: "Tech" })).toEqual({ seller: "Test Agent", findings: "Summary" });
    expect(cleanReportData("field", { seller: "Test Agent", findings: "Summary" })).toEqual({ findings: "Summary" });
  });

  it("requires customer, service address, date and policy but not a technician for the repair form", () => {
    expect(reportProblems({ report_type: "right_to_repair", customer: { name: "Test" }, data: {} })).toEqual(["Add the document date", "Add the service address", "Write the right to repair policy"]);
    expect(reportProblems({ report_type: "right_to_repair", customer: { name: "Test", ship_to: { street: "123 Test" } }, data: { visit_date: "2026-12-14", findings: rightToRepairText("Test Company") } })).toEqual([]);
  });
  it("drops technician and unrelated report answers from the paper repair document", () => {
    expect(cleanReportData("right_to_repair", { findings: "Policy", visit_date: "2026-12-14", technician: "Test", tech_phone: "123", nature: "heating", seller: "Agent", equipment: "Furnace" })).toEqual({ findings: "Policy", visit_date: "2026-12-14" });
  });
  it("uses the supplied company's policy wording without inserting template sample customers", () => {
    expect(rightToRepairText("Test Company")).toBe("Thank you for choosing Test Company as your trusted comfort provider. Under our Right to Repair policy, if any service or installation does not meet code or manufacturer tolerances, our certified lead technicians will return promptly to rectify and correct any discrepancies at zero cost to you.");
  });

});
