import { describe, expect, it } from "vitest";
import { cleanReportData, reportPhotoPath, reportProblems, reportSections, reportTitle, reportType } from "../src/lib/fieldReport";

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
});
