import type { CSSProperties, ReactNode } from "react";
import { agreementTheme, formatLongDate } from "@/lib/installationAgreement";
import type { EstimateDocModel } from "@/lib/estimateDocument";

export interface EstimateCompany {
  name?: string | null; slug?: string | null; logo_url?: string | null; phone?: string | null;
  email?: string | null; tagline?: string | null; primary_color?: string | null; address?: string | null;
}

const border = "1px solid #dee2e6";
const muted = "#64748b";
const card: CSSProperties = { border, borderRadius: 5, background: "#fff" };
const cardHead: CSSProperties = { padding: "7px 13px", background: "rgba(0,0,0,.02)", borderBottom: border, fontWeight: 600, fontSize: 14 };
const cardBody: CSSProperties = { padding: "10px 13px", fontSize: 14 };
const label: CSSProperties = { fontSize: 12.5, fontWeight: 600, color: muted, marginBottom: 2 };
const h5: CSSProperties = { fontSize: 16, fontWeight: 700, margin: "18px 0 8px" };
const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });

const Field = ({ name, children }: { name: string; children: ReactNode }) => (
  <div style={{ marginBottom: 8 }}><div style={label}>{name}</div><div>{children || "—"}</div></div>
);

/** The printable Estimate Form, laid out like the uploaded form template and filled from a saved estimate. */
export default function EstimateDocument({ model: m, company, number, date, validUntil, rep }: {
  model: EstimateDocModel; company?: EstimateCompany | null; number?: string | null; date?: string | null; validUntil?: string | null;
  rep?: { name?: string; phone?: string; email?: string } | null;
}) {
  const theme = agreementTheme(company?.slug, company?.primary_color);
  const co = company?.name || "Our company";
  const tint: CSSProperties = { padding: "8px 13px", border: `1px solid ${theme.brand}4d`, background: `${theme.brand}0f`, borderRadius: 5 };
  return (
    <section
      className="estimate-sheet mx-auto bg-white text-left shadow print:shadow-none"
      style={{ width: "210mm", maxWidth: "100%", minHeight: "297mm", padding: "14mm 16mm", boxSizing: "border-box", color: "#1e293b", fontFamily: "Roboto, system-ui, sans-serif", fontSize: 14, lineHeight: 1.5, WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" } as CSSProperties}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, color: "#fff", background: theme.brand, borderBottom: `4px solid ${theme.accent}`, margin: "-14mm -16mm 20px", padding: "14mm 16mm 16px" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            {company?.logo_url && <img src={company.logo_url} alt={`${co} logo`} style={{ width: 68, height: 68, objectFit: "contain", background: "#fff", borderRadius: 6, padding: 3 }} />}
            <div style={{ fontSize: 23, fontWeight: 800, lineHeight: 1.1 }}>{co}</div>
          </div>
          {company?.tagline && <div style={{ color: "rgba(255,255,255,.88)", fontSize: 14, marginTop: 4 }}>{company.tagline}</div>}
        </div>
        <div style={{ textAlign: "right", fontSize: 13, whiteSpace: "nowrap" }}>
          <span style={{ display: "inline-block", padding: "3px 8px", fontSize: 12, fontWeight: 700, borderRadius: 5, background: theme.accent, color: "#fff" }}>Estimate Form</span>
          <div style={{ marginTop: 12 }}>
            No. {number || "—"}<br />
            Date {formatLongDate(date) || "—"}
            {validUntil && <><br />Valid until {formatLongDate(validUntil)}</>}
          </div>
        </div>
      </div>

      <h2 style={{ fontSize: 22, fontWeight: 800, color: theme.brand, margin: "0 0 14px" }}>Estimate Form</h2>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        <div style={card}>
          <div style={cardHead}>Prepared for</div>
          <div style={cardBody}>
            <Field name="Name">{m.customer.customer_name}</Field>
            <Field name="Phone">{m.customer.customer_phone}</Field>
            <Field name="Email">{m.customer.customer_email}</Field>
          </div>
        </div>
        <div style={card}>
          <div style={cardHead}>Service address</div>
          <div style={cardBody}>
            <Field name="Street">{m.customer.customer_street}</Field>
            <Field name="City, state, ZIP">{m.customer.customer_city_state_zip}</Field>
          </div>
        </div>
      </div>

      {m.equipment.length > 0 && <h5 style={h5}>Your new comfort system</h5>}
      <div style={{ display: "grid", gap: 10 }}>
        {m.equipment.map((e) => (
          <div key={e.key} style={{ ...card, breakInside: "avoid" }}>
            <div style={{ display: "flex", gap: 14, padding: 13 }}>
              <div style={{ flex: "0 0 130px", height: 110, border: "1px dashed #adb5bd", borderRadius: 5, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", background: "#f8fafc", color: muted, fontSize: 12 }}>
                {e.image ? <img src={e.image} alt={e.name} style={{ width: "100%", height: "100%", objectFit: "contain" }} /> : "No photo"}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                {e.badge && <span style={{ float: "right", marginLeft: 8, marginBottom: 4, padding: "3px 8px", fontSize: 11, fontWeight: 700, borderRadius: 5, background: theme.accent, color: "#fff", textTransform: "uppercase" }}>{e.badge}</span>}
                <div style={{ fontSize: 16, fontWeight: 700, color: theme.brand, lineHeight: 1.25 }}>{e.name}{e.qty > 1 ? ` × ${e.qty}` : ""}</div>
                {e.part && <div style={{ fontSize: 13, color: muted }}>Part # {e.part}</div>}
                {e.keySpecs.length > 0 && (
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px 14px", margin: "8px 0", fontSize: 13 }}>
                    {e.keySpecs.map((s) => <div key={s.label}><div style={{ ...label, fontSize: 11.5 }}>{s.label}</div>{s.value}</div>)}
                  </div>
                )}
                {e.warranty && <div style={{ fontSize: 13 }}><b style={{ color: "#15803d" }}>Warranty</b> {e.warranty}</div>}
              </div>
            </div>
            {e.specs.length > 0 && (
              <details className="estimate-specs" style={{ borderTop: border, padding: "7px 13px", fontSize: 13 }}>
                <summary style={{ cursor: "pointer", fontWeight: 600, color: theme.brand }}>Full specifications</summary>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: 20, marginTop: 6 }}>
                  {e.specs.map((s) => (
                    <div key={s.label} style={{ display: "flex", justifyContent: "space-between", gap: 10, borderBottom: "1px dotted #dee2e6", padding: "2px 0" }}>
                      <span style={{ color: muted }}>{s.label}</span><span style={{ textAlign: "right" }}>{s.value}</span>
                    </div>
                  ))}
                </div>
              </details>
            )}
          </div>
        ))}
      </div>

      <div style={{ breakInside: "avoid" }}>
        <h5 style={h5}>Your investment</h5>
        {m.items.length > 0 && (
          <div style={{ ...card, marginBottom: 10 }}>
            {m.items.map((i, n) => (
              <div key={i.id} style={{ display: "flex", justifyContent: "space-between", gap: 14, padding: "7px 13px", borderTop: n ? border : undefined, fontSize: 13.5 }}>
                <div>
                  <b>{i.title}</b>{i.qty > 1 ? ` × ${i.qty}` : ""}
                  {i.description && <div style={{ color: muted, fontSize: 12.5 }}>{i.description}</div>}
                  {i.finance.length > 0 && <div style={{ color: muted, fontSize: 12.5 }}>Financing: {i.finance.map((f) => `${f.name} ${money(f.monthly)}/mo`).join(" · ")}</div>}
                </div>
                <div style={{ fontWeight: 600, whiteSpace: "nowrap" }}>{money(i.total)}</div>
              </div>
            ))}
            {m.totals.discount > 0 && (<>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "7px 13px", borderTop: border, fontSize: 13.5 }}><span>Subtotal</span><span>{money(m.totals.subtotal)}</span></div>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "7px 13px", borderTop: border, fontSize: 13.5 }}><span>Discount</span><span>−{money(m.totals.discount)}</span></div>
            </>)}
          </div>
        )}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: theme.brand, color: "#fff", borderBottom: `4px solid ${theme.accent}`, borderRadius: 5, padding: "12px 18px" }}>
          <span style={{ fontWeight: 600 }}>Estimate total</span>
          <span style={{ fontSize: 28, fontWeight: 800 }}>{money(m.totals.total)}</span>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginTop: 12 }}>
          <div style={card}><div style={cardBody}><div style={label}>Deposit to schedule</div><div style={{ fontSize: 20, fontWeight: 800, color: theme.brand }}>{money(m.deposit)}</div></div></div>
          {m.financing.map((f) => (
            <div key={`${f.name}-${f.term}-${f.apr}`} style={card}><div style={cardBody}>
              <div style={label}>{f.name === f.term ? f.term : `${f.name} · ${f.term}`} · {f.apr}% APR</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: theme.brand }}>{money(f.monthly)}<small style={{ fontSize: 12, fontWeight: 400, color: muted }}> / month</small></div>
            </div></div>
          ))}
        </div>
      </div>

      <div style={{ breakInside: "avoid" }}>
        <h5 style={h5}>Our warranty</h5>
        {m.warrantyText && <div style={{ ...tint, marginBottom: 10, fontWeight: 700, whiteSpace: "pre-line" }}>{m.warrantyText}</div>}
        <div style={{ ...tint, fontSize: 13 }}>
          <b>Must maintain:</b> annual service appointments and records are required for each piece of equipment during the warranty term.<br />
          <b>Not covered by the manufacturer warranty:</b> power surge; direct or indirect physical damage; water damage; negligent service or repairs; and claims after lengthy periods without proper service or maintenance.<br />
          <b>Protect your equipment:</b> keep the area free of airflow blockage, dirt, dust, standing water and high traffic. Where applicable, place 36" of gravel or stone around outdoor units.
        </div>
      </div>

      <div style={{ breakInside: "avoid" }}>
        <h5 style={h5}>Acceptance</h5>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginTop: 8 }}>
          <div><div style={{ borderBottom: "2px solid #000", height: 42 }} /><div style={{ fontSize: 13, color: muted }}>Customer signature</div></div>
          <div><div style={{ borderBottom: "2px solid #000", height: 42 }} /><div style={{ fontSize: 13, color: muted }}>Date</div></div>
        </div>
      </div>

      <div style={{ marginTop: 16, paddingTop: 7, borderTop: border, fontSize: 13, color: muted, display: "flex", justifyContent: "space-between", gap: 16 }}>
        <span>{[rep?.name && `Prepared by ${rep.name}`, rep?.phone || company?.phone, rep?.email || company?.email].filter(Boolean).join(" · ")}</span>
        <span>{company?.address}</span>
      </div>
    </section>
  );
}
