import type { EstimateCustomer } from "@/lib/serviceEstimate";

/** The paper pad's four Technician Field Notes kinds plus the Field Service/Inspection Report sheet. */
export type FieldReportType = "field" | "inspection" | "job_notes" | "escalation" | "transfer" | "buyer_seller" | "right_to_repair";

export const FIELD_REPORT_TYPES: { value: FieldReportType; label: string; title: string; hint: string }[] = [
  { value: "field", label: "Field Report", title: "Field Service Report", hint: "What was found and done on this visit" },
  { value: "inspection", label: "Inspection Report", title: "Field Service/Inspection Report", hint: "Equipment inspected, report basis, findings" },
  { value: "job_notes", label: "Job Notes", title: "Technician Field Notes", hint: "Notes for the job file" },
  { value: "escalation", label: "Escalation Report", title: "Escalation Report", hint: "Needs a manager or senior technician" },
  { value: "transfer", label: "Transfer Report", title: "Transfer Report", hint: "Handing the job to someone else" },
];

export const BUYER_SELLER_TYPE = { value: "buyer_seller" as const, label: "Buyer/Seller Report", title: "Buyer/Seller Report Form", hint: "Property inspection for a buyer or seller" };

export const RIGHT_TO_REPAIR_TYPE = { value: "right_to_repair" as const, label: "Right to Repair and Correct", title: "Right to Repair and Correct", hint: "Policy and paper customer signature" };
export const rightToRepairText = (company: string) => `Thank you for choosing ${company} as your trusted comfort provider. Under our Right to Repair policy, if any service or installation does not meet code or manufacturer tolerances, our certified lead technicians will return promptly to rectify and correct any discrepancies at zero cost to you.`;

export const reportType = (v?: string | null): FieldReportType =>
  [...FIELD_REPORT_TYPES, BUYER_SELLER_TYPE, RIGHT_TO_REPAIR_TYPE].find((t) => t.value === v)?.value || "field";
const typeRow = (v?: string | null) => [...FIELD_REPORT_TYPES, BUYER_SELLER_TYPE, RIGHT_TO_REPAIR_TYPE].find((t) => t.value === reportType(v))!;
export const reportTypeLabel = (v?: string | null) => typeRow(v).label;
export const reportTitle = (v?: string | null) => typeRow(v).title;

export interface ReportPhoto { path: string; title?: string }

export interface FieldReportData {
  seller?: string; technician?: string; tech_phone?: string; visit_date?: string; nature?: string;
  equipment?: string; basis?: string; findings?: string;
  /** Escalation / transfer hand-off. */
  to?: string; reason?: string; next_step?: string;
}

export interface FieldReport {
  report_type?: string | null;
  customer?: EstimateCustomer | null;
  data?: FieldReportData | null;
  photos?: ReportPhoto[] | null;
}

/** Which parts of the form and printed report apply to a report type. */
export function reportSections(type?: string | null) {
  const t = reportType(type);
  return {
    equipment: t === "inspection" || t === "field",
    basis: t === "inspection",
    handoff: t === "escalation" || t === "transfer",
    toLabel: t === "escalation" ? "Escalate to" : "Transfer to",
    reasonLabel: t === "escalation" ? "Why it needs escalating" : "Reason for the transfer",
    findingsLabel: t === "right_to_repair" ? "Right to Repair policy" : t === "buyer_seller" ? "Report summary" : t === "inspection" ? "Findings & recommendation" : t === "job_notes" ? "Job notes" : t === "field" ? "Field report" : "Details of the visit",
  };
}

const has = (v?: string | null) => !!(v && v.trim());

/** What still has to be filled in before a report can be marked completed. */
export function reportProblems(r: FieldReport): string[] {
  const d = r.data || {};
  const show = reportSections(r.report_type);
  const out: string[] = [];
  if (!has(r.customer?.name)) out.push("Add the customer's name");
  if (reportType(r.report_type) !== "right_to_repair" && !has(d.technician)) out.push("Add the technician");
  if (!has(d.visit_date)) out.push(reportType(r.report_type) === "right_to_repair" ? "Add the document date" : reportType(r.report_type) === "buyer_seller" ? "Add the inspection date" : "Add the visit date");
  if (reportType(r.report_type) === "right_to_repair" && !has(r.customer?.ship_to?.street)) out.push("Add the service address");
  if (reportType(r.report_type) === "buyer_seller" && !has(r.customer?.ship_to?.street)) out.push("Add the property address");
  if (reportType(r.report_type) === "inspection" && !has(d.equipment)) out.push("Add the equipment inspected");
  if (!has(d.findings)) out.push(`Write the ${show.findingsLabel.toLowerCase()}`);
  if (show.handoff) {
    if (!has(d.to)) out.push(`Say who to ${reportType(r.report_type) === "escalation" ? "escalate" : "transfer"} to`);
    if (!has(d.reason)) out.push("Give the reason");
  }
  return out;
}

/** Fields that belong to another report type are dropped so a switched report never prints stale answers. */
export function cleanReportData(type: string | null | undefined, d: FieldReportData): FieldReportData {
  const show = reportSections(type);
  const out: FieldReportData = { ...d };
  if (reportType(type) !== "buyer_seller") delete out.seller;
  if (!show.equipment) delete out.equipment;
  if (!show.basis) delete out.basis;
  if (!show.handoff) { delete out.to; delete out.reason; delete out.next_step; }
  if (reportType(type) === "right_to_repair") { delete out.technician; delete out.tech_phone; delete out.nature; }
  return out;
}

export const isVideo = (path: string) => /\.(mp4|mov|m4v|webm|avi|3gp)$/i.test(path);
export const MAX_REPORT_FILE_MB = 50;
/** Photos sit in the private appointment files storage under their own report folder. */
export const reportPhotoPath = (reportId: string, fileName: string, now = Date.now()) =>
  `field-reports/${reportId}/${now}-${fileName.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
export const defaultPhotoTitle = (fileName: string) => fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
