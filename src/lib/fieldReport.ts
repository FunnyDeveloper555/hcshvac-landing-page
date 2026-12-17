import type { EstimateCustomer } from "@/lib/serviceEstimate";

/** The paper pad's four Technician Field Notes kinds plus the Field Service/Inspection Report sheet. */
export type FieldReportType = "field" | "inspection" | "job_notes" | "escalation" | "transfer" | "buyer_seller" | "right_to_repair" | "decline" | "warranty";

export const FIELD_REPORT_TYPES: { value: FieldReportType; label: string; title: string; hint: string }[] = [
  { value: "field", label: "Field Report", title: "Field Service Report", hint: "What was found and done on this visit" },
  { value: "inspection", label: "Inspection Report", title: "Field Service/Inspection Report", hint: "Equipment inspected, report basis, findings" },
  { value: "job_notes", label: "Job Notes", title: "Technician Field Notes", hint: "Notes for the job file" },
  { value: "escalation", label: "Escalation Report", title: "Escalation Report", hint: "Needs a manager or senior technician" },
  { value: "transfer", label: "Transfer Report", title: "Transfer Report", hint: "Handing the job to someone else" },
];

const has = (v?: string | null) => !!(v && v.trim());

export const BUYER_SELLER_TYPE = { value: "buyer_seller" as const, label: "Buyer/Seller Report", title: "Buyer/Seller Report Form", hint: "Property inspection for a buyer or seller" };

export const RIGHT_TO_REPAIR_TYPE = { value: "right_to_repair" as const, label: "Right to Repair and Correct", title: "Right to Repair and Correct", hint: "Policy and paper customer signature" };
export const rightToRepairText = (company: string) => `Thank you for choosing ${company} as your trusted comfort provider. Under our Right to Repair policy, if any service or installation does not meet code or manufacturer tolerances, our certified lead technicians will return promptly to rectify and correct any discrepancies at zero cost to you.`;

export const DECLINE_TYPE = { value: "decline" as const, label: "Decline to Service/Repair", title: "Decline to Service/Repair Report", hint: "Why service or repair was declined, with a paper customer signature" };
export const DECLINE_REASONS = [
  { value: "diagnostic", label: "Customer declined diagnostic test" },
  { value: "quote", label: "Customer declined repair quote" },
  { value: "unsafe", label: "Unsafe or impractical to repair (requires equipment replacement)" },
  { value: "other", label: "Other" },
];

export const WARRANTY_TYPE = { value: "warranty" as const, label: "Warranties and Guidelines", title: "Manufacturers Warranties and Guidelines Documentation", hint: "Equipment covered, warranty terms and manufacturer guidelines" };
export const warrantyText = (company: string) => `${company} provides full 10-year parts and labor coverage on all qualifying new installations.`;
/** The fixed manufacturer guidelines printed on every warranty document. */
export const WARRANTY_GUIDELINES = [
  { label: "Must maintain:", text: "annual service appointments and records are required for each piece of equipment during the warranty term." },
  { label: "Not covered by the manufacturer warranty:", text: "power surge; direct or indirect physical damage; water damage; negligent service or repairs; and claims after lengthy periods without proper service or maintenance." },
  { label: "Protect your equipment:", text: 'keep the area free of airflow blockage, dirt, dust, standing water and high traffic. Where applicable, place 36" of gravel or stone around outdoor units.' },
];
export interface WarrantyItem { equipment?: string; model?: string; serial?: string; term?: string; register_by?: string; notes?: string }
export const WARRANTY_COLUMNS: { key: keyof WarrantyItem; label: string }[] = [
  { key: "equipment", label: "Equipment" }, { key: "model", label: "Model" }, { key: "serial", label: "Serial" },
  { key: "term", label: "Warranty term" }, { key: "register_by", label: "Register by" }, { key: "notes", label: "Notes" },
];
/** Equipment rows that have something written in them. */
export const warrantyItems = (d?: FieldReportData | null): WarrantyItem[] =>
  (Array.isArray(d?.items) ? d!.items! : []).filter((i) => i && WARRANTY_COLUMNS.some((c) => has(i[c.key])));
/** A warranty row from a saved installation record. */
export function warrantyItemFromInstall(u: { brand_name?: string | null; item_type?: string | null; model_number?: string | null; serial_number?: string | null; equipment_warranty_years?: number | null; labor_warranty_years?: number | null }): WarrantyItem {
  const term = [u.equipment_warranty_years ? `${u.equipment_warranty_years} yrs parts` : "", u.labor_warranty_years ? `${u.labor_warranty_years} yrs labor` : ""].filter(Boolean).join(" / ");
  return { equipment: [u.brand_name, u.item_type].filter(Boolean).join(" "), model: u.model_number || "", serial: u.serial_number || "", term };
}

const ALL_TYPES = [...FIELD_REPORT_TYPES, BUYER_SELLER_TYPE, RIGHT_TO_REPAIR_TYPE, DECLINE_TYPE, WARRANTY_TYPE];
export const reportType = (v?: string | null): FieldReportType => ALL_TYPES.find((t) => t.value === v)?.value || "field";
const typeRow = (v?: string | null) => ALL_TYPES.find((t) => t.value === reportType(v))!;

/** Each kind of document is saved in its own table and has its own list and print addresses. */
export type ReportStoreKind = "field" | "buyer_seller" | "right_to_repair" | "decline" | "warranty";
export const REPORT_STORES = {
  field: { table: "field_service_reports", listPath: "/admin/field-reports", printPath: "/field-report", entity: "field_service_report", listTitle: "Field Service Reports" },
  buyer_seller: { table: "buyer_seller_reports", listPath: "/admin/buyer-seller-reports", printPath: "/buyer-seller-report", entity: "buyer_seller_report", listTitle: "Buyer/Seller Reports" },
  right_to_repair: { table: "right_to_repair_forms", listPath: "/admin/right-to-repair", printPath: "/right-to-repair", entity: "right_to_repair_form", listTitle: "Right to Repair and Correct" },
  decline: { table: "decline_reports", listPath: "/admin/decline-reports", printPath: "/decline-report", entity: "decline_report", listTitle: "Decline to Service/Repair Reports" },
  warranty: { table: "warranty_documents", listPath: "/admin/warranty-documents", printPath: "/warranty-document", entity: "warranty_document", listTitle: "Warranties and Guidelines" },
} as const;
export interface ReportModeProps { buyerSeller?: boolean; rightToRepair?: boolean; kind?: "decline" | "warranty" }
export const reportStoreKind = (p: ReportModeProps): ReportStoreKind => p.kind || (p.rightToRepair ? "right_to_repair" : p.buyerSeller ? "buyer_seller" : "field");
/** Where a saved report of this type is edited. */
export const reportEditPath = (type: string | null | undefined, id: string) => {
  const t = reportType(type);
  const kind: ReportStoreKind = t === "buyer_seller" || t === "right_to_repair" || t === "decline" || t === "warranty" ? t : "field";
  return `${REPORT_STORES[kind].listPath}/new?edit=${id}`;
};
export const reportTypeLabel = (v?: string | null) => typeRow(v).label;
export const reportTitle = (v?: string | null) => typeRow(v).title;

export interface ReportPhoto { path: string; title?: string }

export interface FieldReportData {
  seller?: string; technician?: string; tech_phone?: string; visit_date?: string; nature?: string;
  equipment?: string; basis?: string; findings?: string;
  /** Escalation / transfer hand-off. */
  to?: string; reason?: string; next_step?: string;
  /** Decline report: which reasons are ticked. */
  reasons?: string[];
  /** Warranty document: equipment covered. */
  items?: WarrantyItem[];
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
    /** Documents handed to the customer on paper: no technician, visit details or photos. */
    paper: t === "right_to_repair" || t === "decline" || t === "warranty",
    /** Blank customer signature and date lines for signing on paper. */
    signature: t === "right_to_repair" || t === "decline",
    reasons: t === "decline",
    items: t === "warranty",
    findingsLabel: t === "decline" ? "Notes" : t === "warranty" ? "Warranty statement" : t === "right_to_repair" ? "Right to Repair policy" : t === "buyer_seller" ? "Report summary" : t === "inspection" ? "Findings & recommendation" : t === "job_notes" ? "Job notes" : t === "field" ? "Field report" : "Details of the visit",
  };
}


/** What still has to be filled in before a report can be marked completed. */
export function reportProblems(r: FieldReport): string[] {
  const d = r.data || {};
  const t = reportType(r.report_type);
  const show = reportSections(t);
  const out: string[] = [];
  if (!has(r.customer?.name)) out.push("Add the customer's name");
  if (!show.paper && !has(d.technician)) out.push("Add the technician");
  if (!has(d.visit_date)) out.push(show.paper ? "Add the document date" : t === "buyer_seller" ? "Add the inspection date" : "Add the visit date");
  if ((t === "right_to_repair" || t === "decline") && !has(r.customer?.ship_to?.street)) out.push("Add the service address");
  if (t === "buyer_seller" && !has(r.customer?.ship_to?.street)) out.push("Add the property address");
  if (t === "inspection" && !has(d.equipment)) out.push("Add the equipment inspected");
  if (t === "decline") {
    const reasons = declineReasons(d);
    if (!reasons.length) out.push("Tick the reason for declining");
    if (reasons.includes("other") && !has(d.findings)) out.push("Explain the other reason in the notes");
  } else if (!has(d.findings)) out.push(`Write the ${show.findingsLabel.toLowerCase()}`);
  if (t === "warranty" && !warrantyItems(d).some((i) => has(i.equipment))) out.push("Add the equipment covered");
  if (show.handoff) {
    if (!has(d.to)) out.push(`Say who to ${t === "escalation" ? "escalate" : "transfer"} to`);
    if (!has(d.reason)) out.push("Give the reason");
  }
  return out;
}

/** The ticked decline reasons, limited to the ones on the form. */
export const declineReasons = (d?: FieldReportData | null): string[] =>
  DECLINE_REASONS.map((x) => x.value).filter((v) => Array.isArray(d?.reasons) && d!.reasons!.includes(v));

/** Fields that belong to another report type are dropped so a switched report never prints stale answers. */
export function cleanReportData(type: string | null | undefined, d: FieldReportData): FieldReportData {
  const show = reportSections(type);
  const out: FieldReportData = { ...d };
  if (reportType(type) !== "buyer_seller") delete out.seller;
  if (!show.equipment) delete out.equipment;
  if (!show.basis) delete out.basis;
  if (!show.handoff) { delete out.to; delete out.reason; delete out.next_step; }
  if (show.paper) { delete out.technician; delete out.tech_phone; delete out.nature; }
  if (show.reasons) out.reasons = declineReasons(d); else delete out.reasons;
  if (show.items) out.items = warrantyItems(d); else delete out.items;
  return out;
}

export const isVideo = (path: string) => /\.(mp4|mov|m4v|webm|avi|3gp)$/i.test(path);
export const MAX_REPORT_FILE_MB = 50;
/** Photos sit in the private appointment files storage under their own report folder. */
export const reportPhotoPath = (reportId: string, fileName: string, now = Date.now()) =>
  `field-reports/${reportId}/${now}-${fileName.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
export const defaultPhotoTitle = (fileName: string) => fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
