import type { CSSProperties, ReactNode } from "react";
import { InstallationAgreement, agreementThankYou, agreementTheme, formatLongDate, formatStamp } from "@/lib/installationAgreement";

export interface AgreementCompany {
  name?: string | null; slug?: string | null; logo_url?: string | null; phone?: string | null;
  email?: string | null; tagline?: string | null; primary_color?: string | null; address?: string | null;
}

const border = "1px solid #dee2e6";
const muted = "#64748b";
const card: CSSProperties = { border, borderRadius: 5, background: "#fff", height: "100%" };
const cardHead: CSSProperties = { padding: "7px 13px", background: "rgba(0,0,0,.02)", borderBottom: border, fontWeight: 600, fontSize: 14 };
const cardBody: CSSProperties = { padding: "10px 13px", fontSize: 14 };
const label: CSSProperties = { fontSize: 12.5, fontWeight: 600, color: muted, marginBottom: 2 };
const h5: CSSProperties = { fontSize: 16, fontWeight: 700, margin: "18px 0 8px" };

const Field = ({ name, children }: { name: string; children: ReactNode }) => (
  <div style={{ marginBottom: 8 }}><div style={label}>{name}</div><div>{children || "—"}</div></div>
);
const Box = ({ children }: { children: ReactNode }) => (
  <div style={{ display: "flex", gap: 8, alignItems: "flex-start", marginBottom: 4 }}>
    <span aria-hidden style={{ fontWeight: 700 }}>☑</span><span>{children}</span>
  </div>
);

/** The printable New Installation Agreement, laid out like the uploaded form template. */
export default function AgreementDocument({ agreement: a, company }: { agreement: InstallationAgreement; company?: AgreementCompany | null }) {
  const theme = agreementTheme(company?.slug, company?.primary_color);
  const co = company?.name || "Our company";
  const when = [formatLongDate(a.start_date), a.start_time].filter(Boolean).join(", ");
  const docDate = formatLongDate(a.sent_at || a.created_at || new Date().toISOString());
  return (
    <section
      className="agreement-sheet mx-auto bg-white text-left shadow print:shadow-none"
      style={{ width: "210mm", maxWidth: "100%", minHeight: "297mm", padding: "14mm 16mm", boxSizing: "border-box", color: "#1e293b", fontFamily: "Roboto, system-ui, sans-serif", fontSize: 14, lineHeight: 1.5, WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" } as CSSProperties}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, color: "#fff", background: theme.brand, margin: "-14mm -16mm 20px", padding: "14mm 16mm 16px" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            {company?.logo_url && <img src={company.logo_url} alt={`${co} logo`} style={{ width: 68, height: 68, objectFit: "contain", background: "#fff", borderRadius: 6, padding: 3 }} />}
            <div style={{ fontSize: 23, fontWeight: 800, lineHeight: 1.1 }}>{co}</div>
          </div>
          {company?.tagline && <div style={{ color: "rgba(255,255,255,.88)", fontSize: 14, marginTop: 4 }}>{company.tagline}</div>}
        </div>
        <div style={{ textAlign: "right", fontSize: 13, whiteSpace: "nowrap" }}>
          <span style={{ display: "inline-block", padding: "3px 8px", fontSize: 12, fontWeight: 700, borderRadius: 5, background: theme.accent, color: "#fff" }}>New Installation Agreement</span>
          <div style={{ marginTop: 12 }}>
            Agreement ID # {a.agreement_number || "—"}<br />
            {a.bid_number && <>Bid ID # {a.bid_number}<br /></>}
            {a.estimate_number && <>Estimate ID # {a.estimate_number}<br /></>}
            {a.service_call_number && <>Service Call ID # {a.service_call_number}<br /></>}
            Date {docDate}<br />
            {a.sent_at ? `Sent ${formatStamp(a.sent_at)}` : `Saved ${formatStamp(a.updated_at || a.created_at || new Date().toISOString())}`}
          </div>
        </div>
      </div>

      <h2 style={{ fontSize: 22, fontWeight: 800, color: theme.brand, margin: "0 0 14px" }}>New Installation Agreement</h2>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        <div style={card}>
          <div style={cardHead}>Customer</div>
          <div style={cardBody}>
            <Field name="Name">{a.customer_name}</Field>
            <Field name="Phone">{a.customer_phone}</Field>
            <Field name="Email">{a.customer_email}</Field>
          </div>
        </div>
        <div style={card}>
          <div style={cardHead}>Installation address</div>
          <div style={cardBody}>
            <Field name="Street">{a.customer_street}</Field>
            <Field name="City, state, ZIP">{a.customer_city_state_zip}</Field>
            <Field name="Identifies as">{a.identifies_as}</Field>
          </div>
        </div>
      </div>

      <div style={{ ...card, height: "auto", marginTop: 14 }}>
        <div style={cardBody}>
          <p style={{ margin: "0 0 8px" }}>
            <b>{co}</b> has provided you a fully understandable written estimate of your new installation at the location listed above.
          </p>
          <p style={{ margin: "0 0 8px" }}>
            We are setting a tentative start date of <b>{when || "to be scheduled"}</b>
            {a.expected_completion_date && <>, with an expected completion date of <b>{formatLongDate(a.expected_completion_date)}</b></>}
            , with the standard expectation that all logistics will be properly delivered on the provided date and time from the local authorized supplier(s).
          </p>
          {a.multiple_suppliers && <Box>Yes — multiple suppliers will be utilized to fulfil this work order.</Box>}
          {a.installers.length > 0 && <Box>Yes — your installers will be: <b>{a.installers.map((i) => i.name).join(", ")}</b></Box>}
        </div>
      </div>

      {a.scope && (<>
        <h5 style={h5}>Scope of work</h5>
        <div style={{ ...card, height: "auto" }}><div style={{ ...cardBody, whiteSpace: "pre-line" }}>{a.scope}</div></div>
      </>)}

      {a.needs.length > 0 && (<>
        <h5 style={h5}>What we need from you</h5>
        <div style={{ ...card, height: "auto" }}>
          <div style={{ ...cardBody, display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: 16 }}>
            {a.needs.map((n) => <Box key={n}>{n}</Box>)}
          </div>
        </div>
      </>)}

      {([["We will", a.we_will], ["Included in your first year", a.first_year]] as const).map(([title, items]) => (items || []).length > 0 && (
        <div key={title} style={{ breakInside: "avoid" }}>
          <h5 style={h5}>{title}</h5>
          <div style={{ ...card, height: "auto" }}>
            <div style={{ ...cardBody, display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: 16 }}>
              {items.map((n) => <Box key={n}>{n}</Box>)}
            </div>
          </div>
        </div>
      ))}

      {a.manufacturers.length > 0 && (<>
        <h5 style={h5}>Equipment manufacturers &amp; warranty registration</h5>
        <div style={{ ...card, height: "auto" }}>
          <div style={cardBody}>
            {a.manufacturers.map((m) => (
              <Box key={m.name}>
                <b>{m.name}</b>
                {m.warranty_url && <> — warranty registration: <a href={m.warranty_url} target="_blank" rel="noopener noreferrer" style={{ color: theme.brand, textDecoration: "underline", wordBreak: "break-all" }}>{m.warranty_url}</a></>}
              </Box>
            ))}
          </div>
        </div>
      </>)}

      {a.guidelines && <>
        <p className="mt-4 text-sm font-medium">{agreementThankYou(company?.name)}</p>
        <h5 style={h5}>Please review your installation Warranty Guidelines.</h5>
        <div className="rounded border border-border p-3 text-sm whitespace-pre-line">
          {([a.guidelines.coverage, a.guidelines.maintenance, a.guidelines.exclusions]).map((text, i) => (
            <p key={i} className="mb-2 last:mb-0">{i + 1}. {text}</p>
          ))}
        </div>
        {([["4. Service/Installation Agreement", a.guidelines.cancellation], ["5. Electronic Parts", a.guidelines.electronic_parts]] as const).map(([title, text]) => (
          <div key={title} className="mt-4 rounded border border-border p-3 text-sm whitespace-pre-line" style={{ breakInside: "avoid" }}>
            <h5 className="mb-2 font-semibold">{title}</h5><p>{text}</p>
          </div>
        ))}
      </>}

      {a.terms && (<>
        <h5 style={h5}>Terms</h5>
        <div style={{ ...card, height: "auto" }}><div style={{ ...cardBody, fontSize: 13, whiteSpace: "pre-line" }}>{a.terms}</div></div>
      </>)}

      {a.closing_statement && (
        <div style={{ padding: "8px 13px", border: `1px solid ${theme.brand}4d`, background: `${theme.brand}0f`, borderRadius: 5, marginTop: 16, fontSize: 13, whiteSpace: "pre-line" }}>
          {a.closing_statement}
        </div>
      )}

      {[
        { who: "Customer signature", name: a.signed_name, date: a.signed_at },
        { who: "Company representative", name: a.rep_name, date: a.sent_at },
      ].map((s) => (
        <div key={s.who} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginTop: 16, breakInside: "avoid" }}>
          <div>
            <div style={{ borderBottom: "2px solid #000", height: 42, display: "flex", alignItems: "flex-end", paddingBottom: 2, fontFamily: "'Brush Script MT', 'Segoe Script', cursive", fontSize: 26 }}>{s.name}</div>
            <div style={{ fontSize: 13, color: muted }}>{s.who}</div>
          </div>
          <div>
            <div style={{ borderBottom: "2px solid #000", height: 42, display: "flex", alignItems: "flex-end", paddingBottom: 2 }}>{formatStamp(s.date)}</div>
            <div style={{ fontSize: 13, color: muted }}>Date and time</div>
          </div>
        </div>
      ))}

      <div style={{ marginTop: 16, paddingTop: 7, borderTop: border, fontSize: 13, color: muted, display: "flex", justifyContent: "space-between", gap: 16 }}>
        <span>{[company?.phone, company?.email].filter(Boolean).join(" · ")}</span>
        <span>{company?.address}</span>
      </div>
    </section>
  );
}
