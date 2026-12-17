import { describe, expect, it } from "vitest";
import { cleanReportData, reportPhotoPath, reportProblems, reportSections, reportTitle, reportType, rightToRepairText, reportEditPath, warrantyItemFromInstall } from "../src/lib/fieldReport";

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

  it("needs a ticked reason before a decline report can be completed, and notes only for Other", () => {
    const customer = { name: "Test", ship_to: { street: "123 Test" } };
    expect(reportProblems({ report_type: "decline", customer, data: { visit_date: "2026-12-17" } })).toEqual(["Tick the reason for declining"]);
    expect(reportProblems({ report_type: "decline", customer, data: { visit_date: "2026-12-17", reasons: ["quote"] } })).toEqual([]);
    expect(reportProblems({ report_type: "decline", customer, data: { visit_date: "2026-12-17", reasons: ["other"] } })).toEqual(["Explain the other reason in the notes"]);
    expect(reportProblems({ report_type: "decline", customer: { name: "Test" }, data: { reasons: ["unsafe"] } })).toEqual(["Add the document date", "Add the service address"]);
  });
  it("keeps only the form's decline reasons and never carries them onto other documents", () => {
    expect(cleanReportData("decline", { reasons: ["quote", "made-up"], findings: "Notes", technician: "Test", items: [{ equipment: "Furnace" }] })).toEqual({ reasons: ["quote"], findings: "Notes" });
    expect(cleanReportData("field", { reasons: ["quote"], findings: "Report" })).toEqual({ findings: "Report" });
  });
  it("needs a warranty statement and at least one named unit on the warranty document", () => {
    const customer = { name: "Test" };
    expect(reportProblems({ report_type: "warranty", customer, data: { visit_date: "2026-12-17", items: [{ model: "X1" }] } })).toEqual(["Write the warranty statement", "Add the equipment covered"]);
    expect(reportProblems({ report_type: "warranty", customer, data: { visit_date: "2026-12-17", findings: "Covered", items: [{ equipment: "Furnace" }] } })).toEqual([]);
  });
  it("drops blank equipment rows from a saved warranty document", () => {
    expect(cleanReportData("warranty", { findings: "Covered", items: [{ equipment: "Furnace", serial: "S1" }, {}, { notes: " " }] })).toEqual({ findings: "Covered", items: [{ equipment: "Furnace", serial: "S1" }] });
  });
  it("builds a warranty row from an installation record", () => {
    expect(warrantyItemFromInstall({ brand_name: "Bryant", item_type: "Furnace", model_number: "987MA", serial_number: "BRY-1", equipment_warranty_years: 10, labor_warranty_years: 10 }))
      .toEqual({ equipment: "Bryant Furnace", model: "987MA", serial: "BRY-1", term: "10 yrs parts / 10 yrs labor" });
  });
  it("opens each saved document in its own editor", () => {
    expect(reportEditPath("decline", "a")).toBe("/admin/decline-reports/new?edit=a");
    expect(reportEditPath("warranty", "a")).toBe("/admin/warranty-documents/new?edit=a");
    expect(reportEditPath("inspection", "a")).toBe("/admin/field-reports/new?edit=a");
  });

});
