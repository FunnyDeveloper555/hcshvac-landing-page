import type { CSSProperties, ReactNode } from "react";
import { agreementTheme } from "@/lib/installationAgreement";
import type { AgreementCompany } from "@/components/admin/installations/AgreementDocument";
import type { EstimateCustomer } from "@/lib/serviceEstimate";
import { natureLabel } from "@/lib/serviceEstimate";
import { DECLINE_REASONS, FieldReportData, WARRANTY_COLUMNS, WARRANTY_GUIDELINES, cleanReportData, declineReasons, reportSections, reportTitle, reportType, warrantyItems } from "@/lib/fieldReport";
import type { ShownPhoto } from "@/hooks/useReportPhotos";

export interface FieldReportDoc {
  report_number?: string | null;
  report_type?: string | null;
  customer?: EstimateCustomer | null;
  data?: FieldReportData | null;
  status?: string | null;
  completed_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

const border = "1px solid #dee2e6";
const muted = "#64748b";
const card: CSSProperties = { border, borderRadius: 5, background: "#fff", height: "100%" };
const cardHead: CSSProperties = { padding: "7px 13px", background: "rgba(0,0,0,.02)", borderBottom: border, fontWeight: 600, fontSize: 14 };
const cardBody: CSSProperties = { padding: "10px 13px", fontSize: 14 };
const label: CSSProperties = { fontSize: 12.5, fontWeight: 600, color: muted, marginBottom: 2 };
const h5: CSSProperties = { fontSize: 16, fontWeight: 700, margin: "18px 0 8px" };
const stamp = (d?: string | null) => (d ? new Date(d).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }) : "");
const day = (d?: string) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { dateStyle: "long" }) : "");

const Field = ({ name, children }: { name: string; children: ReactNode }) => (
  <div style={{ marginBottom: 8 }}><div style={label}>{name}</div><div>{children || "—"}</div></div>
);

/**
 * The printable Field Service/Inspection Report, laid out like the client's form suite.
 * It is never given the staff-only notes, and only prints the sections that were filled in.
 */
export default function FieldReportDocument({ report: r, photos, company }: { report: FieldReportDoc; photos: ShownPhoto[]; company?: AgreementCompany | null }) {
  const theme = agreementTheme(company?.slug, company?.primary_color);
  const co = company?.name || "Our company";
  const title = reportTitle(r.report_type);
  const show = reportSections(r.report_type);
  const d = cleanReportData(r.report_type, r.data || {});
  const c = r.customer || {};
  const paper = show.paper;
  const warranty = show.items;
  const reasons = declineReasons(d);
  const items = warrantyItems(d);
  const buyerSeller = reportType(r.report_type) === "buyer_seller";
  const escalation = reportType(r.report_type) === "escalation";
  return (
    <section
      className="agreement-sheet mx-auto bg-white text-left shadow print:shadow-none"
      style={{ width: "210mm", maxWidth: "100%", minHeight: "297mm", padding: "14mm 14mm", boxSizing: "border-box", color: "#1e293b", fontFamily: "Roboto, system-ui, sans-serif", fontSize: 14, lineHeight: 1.45, WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" } as CSSProperties}
    >
      <div style={{ display: "flex", justifyContent: "space-between", gap: 16, color: "#fff", background: theme.brand, margin: "-14mm -14mm 18px", padding: "12mm 14mm 14px" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            {company?.logo_url && <img src={company.logo_url} alt={`${co} logo`} style={{ width: 68, height: 68, objectFit: "contain", background: "#fff", borderRadius: 6, padding: 3 }} />}
            <div style={{ fontSize: 23, fontWeight: 800, lineHeight: 1.1 }}>{co}</div>
          </div>
          {company?.tagline && <div style={{ color: "rgba(255,255,255,.88)", fontSize: 14, marginTop: 4 }}>{company.tagline}</div>}
        </div>
        <div style={{ textAlign: "right", fontSize: 13, whiteSpace: "nowrap" }}>
          <span style={{ display: "inline-block", padding: "3px 8px", fontSize: 12, fontWeight: 700, borderRadius: 5, background: theme.accent, color: "#fff" }}>{title}</span>
          <div style={{ marginTop: 12 }}>
            No. {r.report_number || "—"}<br />
            Date {day(d.visit_date) || "—"}<br />
            {r.completed_at ? `Completed ${stamp(r.completed_at)}` : `Draft · saved ${stamp(r.updated_at || r.created_at || new Date().toISOString())}`}
          </div>
        </div>
      </div>

      <h2 style={{ fontSize: 22, fontWeight: 800, color: theme.brand, margin: "0 0 14px" }}>{title}</h2>

      {warranty && (
        <>
          {(c.name || c.ship_to?.street) && <div style={{ marginBottom: 12, fontSize: 13.5 }}><span style={{ color: muted, fontWeight: 600 }}>Prepared for:</span> {[c.name, c.ship_to?.street, c.ship_to?.city_state_zip].filter(Boolean).join(" · ")}</div>}
          {d.findings && <div style={{ border, borderRadius: 5, background: "#f8fafc", padding: "10px 13px", fontWeight: 700, whiteSpace: "pre-line", marginBottom: 6 }}>{d.findings}</div>}
          <h5 style={h5}>Equipment covered</h5>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead><tr>{WARRANTY_COLUMNS.map((col) => <th key={col.key} style={{ textAlign: "left", padding: "6px 8px", borderBottom: "2px solid #dee2e6", fontWeight: 700 }}>{col.label}</th>)}</tr></thead>
            <tbody>
              {!items.length && <tr><td colSpan={WARRANTY_COLUMNS.length} style={{ padding: "8px", color: muted }}>No equipment listed.</td></tr>}
              {items.map((it, i) => <tr key={i} style={{ breakInside: "avoid" }}>{WARRANTY_COLUMNS.map((col) => <td key={col.key} style={{ padding: "6px 8px", borderBottom: border, verticalAlign: "top" }}>{it[col.key] || "—"}</td>)}</tr>)}
            </tbody>
          </table>
          <div style={{ breakInside: "avoid" }}>
            <h5 style={h5}>Guidelines &amp; Manufacturer Compliance</h5>
            <div style={{ border, borderRadius: 5, background: "#f8fafc", padding: "10px 13px", fontSize: 13 }}>
              {WARRANTY_GUIDELINES.map((g) => <div key={g.label} style={{ marginBottom: 4 }}><b>{g.label}</b> {g.text}</div>)}
            </div>
          </div>
        </>
      )}

      {!warranty && <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        <div style={card}>
          <div style={cardHead}>{buyerSeller ? "Buyer / client" : "Customer"}</div>
          <div style={cardBody}>
            <Field name="Name">{c.name}</Field>
            <Field name="Phone">{c.phone}</Field>
            <Field name="Email">{c.email}</Field>
          </div>
        </div>
        <div style={card}>
          <div style={cardHead}>{buyerSeller ? "Property address" : "Service address"}</div>
          <div style={cardBody}>
            <Field name="Street">{c.ship_to?.street}</Field>
            <Field name="City, state, ZIP">{c.ship_to?.city_state_zip}</Field>
            {c.account_number && <Field name="Customer ID">{c.account_number}</Field>}
          </div>
        </div>
      </div>}

      {show.reasons && (
        <div style={{ breakInside: "avoid" }}>
          <h5 style={h5}>Reason for declining</h5>
          {DECLINE_REASONS.map((x) => {
            const on = reasons.includes(x.value);
            return (
              <div key={x.value} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 5 }}>
                <span aria-label={on ? "Checked" : "Not checked"} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 15, height: 15, border: "1.5px solid #1e293b", borderRadius: 2, fontSize: 12, fontWeight: 800, lineHeight: 1, background: on ? theme.brand : "#fff", color: "#fff" }}>{on ? "✓" : ""}</span>
                <span style={{ fontWeight: on ? 700 : 400 }}>{x.label}</span>
              </div>
            );
          })}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginTop: 14 }}>
        {buyerSeller && <Field name="Seller / agent">{d.seller}</Field>}
        {buyerSeller && <Field name="Inspection date">{day(d.visit_date)}</Field>}
        {!paper && <Field name="Technician">{[d.technician, d.tech_phone].filter(Boolean).join(" · ")}</Field>}
        {show.equipment && <Field name="Equipment inspected">{d.equipment}</Field>}
        {!paper && d.nature && <Field name="Nature of visit">{natureLabel(d.nature)}</Field>}
      </div>

      {show.basis && d.basis && (
        <>
          <h5 style={h5}>Report basis</h5>
          <div style={card}><div style={{ ...cardBody, whiteSpace: "pre-line" }}>{d.basis}</div></div>
        </>
      )}

      {!paper && photos.length > 0 && (
        <>
          <h5 style={h5}>Photos &amp; video</h5>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14 }}>
            {photos.map((p) => (
              <div key={p.path} style={{ breakInside: "avoid" }}>
                <div style={{ border, borderRadius: 5, overflow: "hidden", aspectRatio: "4 / 3", background: "#f1f5f9", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12.5, color: muted }}>
                  {!p.url ? "Loading…" : p.video
                    ? <><video src={p.url} controls preload="metadata" className="print:hidden" style={{ width: "100%", height: "100%", objectFit: "cover" }} /><span className="hidden print:inline">Video on file</span></>
                    : <img src={p.url} alt={p.title || "Report photo"} style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
                </div>
                <div style={{ marginTop: 6, fontSize: 12.5 }}>Title: <b>{p.title || "—"}</b></div>
              </div>
            ))}
          </div>
        </>
      )}

      {!warranty && d.findings && (
        <div style={{ breakInside: "avoid" }}>
          <h5 style={h5}>{show.findingsLabel}</h5>
          <div style={card}><div style={{ ...cardBody, whiteSpace: "pre-line" }}>{d.findings}</div></div>
        </div>
      )}

      {show.handoff && (d.to || d.reason || d.next_step) && (
        <div style={{ breakInside: "avoid" }}>
          <h5 style={h5}>{escalation ? "Escalation" : "Transfer"}</h5>
          <div style={{ ...card, borderColor: escalation ? "#dc2626" : "#dee2e6" }}>
            <div style={cardBody}>
              <Field name={show.toLabel}>{d.to}</Field>
              <Field name={show.reasonLabel}><span style={{ whiteSpace: "pre-line" }}>{d.reason}</span></Field>
              {d.next_step && <Field name="Next step"><span style={{ whiteSpace: "pre-line" }}>{d.next_step}</span></Field>}
            </div>
          </div>
        </div>
      )}

      {!warranty && <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, marginTop: 34, breakInside: "avoid" }}>
        <div><div style={{ borderBottom: "1px solid #1e293b", height: 26, fontSize: 14 }}>{show.signature ? "" : d.technician}</div><div style={{ fontSize: 12.5, color: muted, marginTop: 3 }}>{show.signature ? "Customer signature" : "Representative"}</div></div>
        <div><div style={{ borderBottom: "1px solid #1e293b", height: 26, fontSize: 14 }}>{show.signature ? "" : day(d.visit_date)}</div><div style={{ fontSize: 12.5, color: muted, marginTop: 3 }}>Date</div></div>
      </div>}

      <div style={{ marginTop: 18, paddingTop: 7, borderTop: border, fontSize: 12.5, color: muted, display: "flex", justifyContent: "space-between", gap: 16 }}>
        <span>{[company?.phone, company?.email].filter(Boolean).join(" · ")}</span>
        <span>{company?.address}</span>
      </div>
    </section>
  );
}
