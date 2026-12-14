import type { CSSProperties } from "react";
import { agreementTheme } from "@/lib/installationAgreement";
import type { AgreementCompany } from "@/components/admin/installations/AgreementDocument";
import {
  EstimateCustomer, EstimateEquipment, EstimateHeader, EstimateOption, MODE_LABEL, estimateSummary, isBundle, lineLabels, money, optionTotal,
  COOLING_SPECS, CONDEMN_DISCLOSURE, EstimateField, HEATING_SPECS, LEAK_DISCLOSURE, fieldCharges, fieldSections, filledSpecs, natureLabel, termsLabel,
} from "@/lib/serviceEstimate";

export interface ServiceEstimateDoc {
  estimate_number?: string | null;
  customer: EstimateCustomer;
  header: EstimateHeader;
  equipment: EstimateEquipment;
  options: EstimateOption[];
  field?: EstimateField | null;
  chosen_option?: string | null;
  deposit?: number | null;
  customer_notes?: string | null;
  sent_at?: string | null;
  approved_at?: string | null;
  approved_name?: string | null;
  declined_at?: string | null;
  declined_name?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

const border = "1px solid #dee2e6";
const muted = "#64748b";
const th: CSSProperties = { border: "1px solid #1e293b", padding: "4px 6px", fontWeight: 600, fontSize: 12, textAlign: "center" };
const td: CSSProperties = { border: "1px solid #1e293b", padding: "4px 6px", fontSize: 12.5, textAlign: "center" };
const cell: CSSProperties = { borderBottom: border, padding: "5px 6px", fontSize: 13, verticalAlign: "top" };
const stamp = (d?: string | null) => (d ? new Date(d).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }) : "");

const day = (d?: string) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { dateStyle: "medium" }) : "");
const Specs = ({ title, rows }: { title: string; rows: [string, string][] }) => rows.length ? (
  <div style={{ marginTop: 8, fontSize: 12.5, breakInside: "avoid" }}>
    <b>{title}:</b> {rows.map(([k, v], i) => <span key={k}>{i > 0 && " · "}{k} <b>{v}</b></span>)}
  </div>
) : null;

const Address = ({ title, a }: { title: string; a?: { name?: string; street?: string; city_state_zip?: string } }) => (
  <div style={{ border, borderRadius: 5, padding: "8px 12px", fontSize: 13 }}>
    <div style={{ fontWeight: 600, color: muted, fontSize: 12.5, marginBottom: 4 }}>{title}</div>
    <div style={{ fontWeight: 600 }}>{a?.name || "—"}</div>
    <div>{a?.street}</div>
    <div>{a?.city_state_zip}</div>
  </div>
);

/** The printable Service Repair Estimate the customer sees. It never receives costs or vendor answers. */
export default function ServiceEstimateDocument({ estimate: e, company }: { estimate: ServiceEstimateDoc; company?: AgreementCompany | null }) {
  const theme = agreementTheme(company?.slug, company?.primary_color);
  const co = company?.name || "Our company";
  const f = e.field || {};
  const show = fieldSections(f);
  const charges = fieldCharges(f);
  const sum = estimateSummary(e.options, e.chosen_option, e.deposit, charges.total);
  const h = e.header || {};
  const table: [string, string | undefined][] = [
    ["Date", h.date], ["Customer ID", e.customer?.account_number], ["Ticket Number", h.ticket_number], ["Ticket Type", h.ticket_type],
    ["Financial Terms", h.financial_terms], ["Location Type", h.location_type], ["Provided By", h.provided_by], ["We Installed Location", h.we_installed],
  ];
  return (
    <section
      className="agreement-sheet mx-auto bg-white text-left shadow print:shadow-none"
      style={{ width: "210mm", maxWidth: "100%", minHeight: "297mm", padding: "14mm 14mm", boxSizing: "border-box", color: "#1e293b", fontFamily: "Roboto, system-ui, sans-serif", fontSize: 14, lineHeight: 1.45, WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" } as CSSProperties}
    >
      <div style={{ display: "flex", justifyContent: "space-between", gap: 16, color: "#fff", background: theme.brand, margin: "-14mm -14mm 18px", padding: "12mm 14mm 14px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          {company?.logo_url && <img src={company.logo_url} alt={`${co} logo`} style={{ width: 64, height: 64, objectFit: "contain", background: "#fff", borderRadius: 6, padding: 3 }} />}
          <div>
            <div style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.1 }}>{co}</div>
            {company?.tagline && <div style={{ color: "rgba(255,255,255,.88)", fontSize: 13, marginTop: 4 }}>{company.tagline}</div>}
          </div>
        </div>
        <div style={{ textAlign: "right", fontSize: 12.5, whiteSpace: "nowrap" }}>
          <span style={{ display: "inline-block", padding: "3px 8px", fontSize: 12, fontWeight: 700, borderRadius: 5, background: theme.accent }}>{(e as any).kind === "installation" ? "Installation Estimate" : "Service Repair Estimate"}</span>
          <div style={{ marginTop: 10 }}>
            Estimate # {e.estimate_number || "—"}<br />
            {e.sent_at ? <>Sent {stamp(e.sent_at)}</> : <>Saved {stamp(e.updated_at || e.created_at)}</>}
          </div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <Address title="Ship To" a={e.customer?.ship_to} />
        <Address title="Bill To" a={e.customer?.bill_to} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, border, borderRadius: 5, padding: "6px 12px", marginTop: 8, fontSize: 13 }}>
        <div><b>Phone:</b> {e.customer?.phone || "—"}</div>
        <div><b>Email:</b> {e.customer?.email || "—"}</div>
      </div>

      <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 12 }}>
        <thead><tr>{table.map(([k]) => <th key={k} style={th}>{k}</th>)}</tr></thead>
        <tbody><tr>{table.map(([k, v]) => <td key={k} style={td}>{v || "—"}</td>)}</tr></tbody>
      </table>

      {(e.equipment?.model || e.equipment?.description) && (
        <div style={{ marginTop: 10, fontSize: 13 }}>
          <b>Applies to:</b> {[e.equipment.model, e.equipment.description].filter(Boolean).join(" — ")}
        </div>
      )}

      {f.nature && (
        <div style={{ marginTop: 10, fontSize: 13 }}>
          <b>Nature of visit:</b> {natureLabel(f.nature)}
          {f.visit_date && <> · <b>Visit date:</b> {day(f.visit_date)}</>}
          {f.return_date && <> · <b>Return visit:</b> {day(f.return_date)}</>}
        </div>
      )}
      {show.heating && <Specs title="Heating equipment" rows={filledSpecs(HEATING_SPECS, f.heating)} />}
      {show.cooling && <Specs title="Cooling equipment" rows={filledSpecs(COOLING_SPECS, f.cooling)} />}

      {show.inspection && (f.report_basis || f.report) && (
        <div style={{ marginTop: 12, border, borderRadius: 5, padding: "8px 12px", fontSize: 13 }}>
          <div style={{ fontWeight: 700, color: theme.brand, marginBottom: 4 }}>Inspection Report</div>
          {f.report_basis && <div style={{ whiteSpace: "pre-line" }}><b>Report basis:</b> {f.report_basis}</div>}
          {f.report && <div style={{ whiteSpace: "pre-line", marginTop: 4 }}><b>Report:</b> {f.report}</div>}
        </div>
      )}

      {show.condemn && f.condemn?.yes && (
        <div style={{ marginTop: 12, border: "1px solid #dc2626", borderRadius: 5, padding: "8px 12px", fontSize: 12.5, breakInside: "avoid" }}>
          <div style={{ fontWeight: 700, color: "#dc2626", fontSize: 14 }}>{CONDEMN_DISCLOSURE.title}</div>
          {!!f.condemn.hazards?.length && <div style={{ marginTop: 4 }}><b>Basis:</b> {f.condemn.hazards.join(", ")}</div>}
          {f.condemn.statement && <div style={{ marginTop: 4, whiteSpace: "pre-line" }}><b>Statement:</b> {f.condemn.statement}</div>}
          <div style={{ marginTop: 6 }}>{CONDEMN_DISCLOSURE.intro.replace("{company}", co)}</div>
          <div style={{ marginTop: 4, fontWeight: 600 }}>The technician:</div>
          <ul style={{ margin: "2px 0 0 18px", padding: 0, listStyle: "disc" }}>{CONDEMN_DISCLOSURE.points.map((p) => <li key={p}>{p}</li>)}</ul>
          <div style={{ marginTop: 6 }}>{CONDEMN_DISCLOSURE.close.replace("{company}", co)}</div>
        </div>
      )}

      {e.options.map((o, i) => (
        <div key={o.id} style={{ breakInside: "avoid" }}>
          {i > 0 && <div style={{ textAlign: "center", fontWeight: 800, fontStyle: "italic", color: "#dc2626", fontSize: 18, margin: "10px 0 2px" }}>OR</div>}
          <div style={{ fontWeight: 700, fontSize: 14, margin: "12px 0 4px", color: theme.brand }}>
            {e.options.length > 1 ? `Option ${i + 1} — ` : ""}{MODE_LABEL[o.mode]}
            {sum.chosenId === o.id && e.chosen_option && <span style={{ marginLeft: 8, fontSize: 12, color: "#15803d" }}>✓ Selected</span>}
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ textAlign: "left", fontSize: 12, color: muted }}>
                <th style={{ ...cell, width: 34 }}>QTY</th><th style={cell}>Item Name</th><th style={cell}>SKU/MFG/UPC</th>
                <th style={cell}>Short Description</th><th style={{ ...cell, textAlign: "right" }}>Price</th><th style={{ ...cell, textAlign: "right" }}>Total</th>
              </tr>
            </thead>
            <tbody>
              {o.lines.filter((l) => l.name || l.description).map((l) => {
                const lab = lineLabels(o, l);
                return (
                  <tr key={l.id}>
                    <td style={cell}>{l.qty}</td>
                    <td style={cell}>{l.name}{l.special_order && <span style={{ marginLeft: 6, fontSize: 11, fontWeight: 700, color: "#b45309" }}>S/O</span>}</td>
                    <td style={cell}>{l.sku}</td>
                    <td style={cell}>{l.description}</td>
                    <td style={{ ...cell, textAlign: "right", whiteSpace: "nowrap" }}>{lab.price}</td>
                    <td style={{ ...cell, textAlign: "right", whiteSpace: "nowrap" }}>{lab.total}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div style={{ textAlign: "right", fontWeight: 700, marginTop: 4, fontSize: 14 }}>
            {isBundle(o.mode) ? "Bundle price" : "Option total"}: {money(optionTotal(o))}
          </div>
        </div>
      ))}

      {charges.lines.length > 0 && (
        <div style={{ breakInside: "avoid" }}>
          <div style={{ fontWeight: 700, fontSize: 14, margin: "12px 0 4px", color: theme.brand }}>Additional charges</div>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <tbody>
              {charges.lines.map((l) => (
                <tr key={l.label}><td style={cell}>{l.label}</td><td style={{ ...cell, textAlign: "right", whiteSpace: "nowrap" }}>{money(l.amount)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {show.refrigerant && f.refrigerant?.added && f.refrigerant.leak && (
        <div style={{ marginTop: 12, border, borderRadius: 5, padding: "8px 12px", fontSize: 12.5, breakInside: "avoid" }}>
          <div style={{ fontWeight: 700, fontSize: 14 }}>{LEAK_DISCLOSURE.title}</div>
          <div style={{ marginTop: 4 }}>{LEAK_DISCLOSURE.intro}</div>
          <div style={{ marginTop: 4 }}>{LEAK_DISCLOSURE.two_lb}</div>
        </div>
      )}

      {e.options.some((o) => o.lines.some((l) => l.special_order)) && (
        <div style={{ fontSize: 12, color: muted, marginTop: 8 }}>S/O = special order part; timing depends on the supplier.</div>
      )}
      {e.customer_notes && <div style={{ marginTop: 12, fontSize: 13, whiteSpace: "pre-line" }}><b>Notes:</b> {e.customer_notes}</div>}

      <table style={{ marginTop: 16, marginLeft: "auto", borderCollapse: "collapse", minWidth: 280, breakInside: "avoid" }}>
        <tbody>
          {termsLabel(f.terms) && <tr><td style={{ ...td, textAlign: "left" }}>Deposit Terms of Payment</td><td style={{ ...td, textAlign: "right", fontWeight: 600 }}>{termsLabel(f.terms)}</td></tr>}
          {([["Summary Total", sum.total], ["Deposit Amount", sum.deposit], ["Balance", sum.balance], ["Final Due Upon Completion", sum.finalDue]] as const).map(([k, v]) => (
            <tr key={k}><td style={{ ...td, textAlign: "left" }}>{k}</td><td style={{ ...td, textAlign: "right", fontWeight: 600 }}>{money(v)}</td></tr>
          ))}
        </tbody>
      </table>
      {e.options.length > 1 && !e.chosen_option && (
        <div style={{ textAlign: "right", fontSize: 12, color: muted, marginTop: 4 }}>Summary shows option 1 until an option is chosen.</div>
      )}

      {e.declined_at && <div style={{ marginTop: 16, border, borderRadius: 5, padding: "8px 12px", fontSize: 13, breakInside: "avoid" }}><b>Declined online</b> by {e.declined_name} on {stamp(e.declined_at)}. Typed name accepted as electronic signature.</div>}
      {e.approved_at && (
        <div style={{ marginTop: 16, border: "1px solid #15803d", borderRadius: 5, padding: "8px 12px", fontSize: 13, color: "#15803d", breakInside: "avoid" }}>
          <b>✓ Approved online</b> by {e.approved_name} on {stamp(e.approved_at)}. Typed name accepted as electronic signature.
        </div>
      )}

      <div style={{ marginTop: 18, paddingTop: 7, borderTop: border, fontSize: 12.5, color: muted, display: "flex", justifyContent: "space-between", gap: 16 }}>
        <span>{[company?.phone, company?.email].filter(Boolean).join(" · ")}</span>
        <span>{company?.address}</span>
      </div>
    </section>
  );
}
