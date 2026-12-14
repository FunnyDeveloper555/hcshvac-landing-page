import type { CSSProperties } from "react";
import type { AgreementCompany } from "@/components/admin/installations/AgreementDocument";
import type { ServiceEstimateDoc } from "./ServiceEstimateDocument";
import { agreementTheme } from "@/lib/installationAgreement";
import { estimateSummary, fieldCharges, lineLabels, money, optionTotal, MODE_LABEL } from "@/lib/serviceEstimate";
import "./EstimateApprovalDocument.css";

/** Customer-safe approval sheet from the uploaded approval.html; prices remain owned by the estimate. */
export default function EstimateApprovalDocument({ estimate: e, company }: { estimate: ServiceEstimateDoc & { status?: string; declined_at?: string; declined_name?: string }; company?: AgreementCompany | null }) {
  const theme = agreementTheme(company?.slug, company?.primary_color);
  const charges = fieldCharges(e.field);
  const sum = estimateSummary(e.options, e.chosen_option, e.deposit, charges.total);
  const signed = e.status === "approved" || e.status === "declined";
  const at = e.status === "declined" ? e.declined_at : e.approved_at;
  const name = e.status === "declined" ? e.declined_name : e.approved_name;
  const stamp = (d?: string | null) => d ? new Date(d).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }) : "—";
  return <section className="estimate-approval-sheet mx-auto shadow print:shadow-none" style={{ "--approval-brand": theme.brand, "--approval-accent": theme.accent } as CSSProperties}>
    <header>
      <div className="flex items-center gap-3">
        {company?.logo_url && <img src={company.logo_url} alt={`${company.name} logo`} className="h-16 w-16 rounded bg-white object-contain p-1" />}
        <div><div className="text-2xl font-extrabold">{company?.name || "Our company"}</div><div className="mt-1 text-sm">{company?.tagline}</div></div>
      </div>
      <div className="mt-3 text-sm"><b>Field Service Estimate Approval</b><br />Estimate # {e.estimate_number || "—"}<br />Date {stamp(e.sent_at || e.updated_at || e.created_at)}</div>
    </header>
    <h2 className="mb-4 text-2xl font-bold">Field Service Estimate Approval</h2>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 print:grid-cols-2">
      <div className="approval-box"><h3>Customer</h3><div className="space-y-2 p-3"><div><b>Name:</b> {e.customer.name || e.customer.ship_to?.name || "—"}</div><div><b>Phone:</b> {e.customer.phone || "—"}</div><div><b>Email:</b> {e.customer.email || "—"}</div></div></div>
      <div className="approval-box"><h3>Service address</h3><div className="space-y-2 p-3"><div>{e.customer.ship_to?.street || "—"}</div><div>{e.customer.ship_to?.city_state_zip}</div><div><b>Provided by:</b> {e.header?.provided_by || "—"}</div></div></div>
    </div>
    <h3 className="mb-2 mt-5 text-lg font-bold">Recommended repair / service scope</h3>
    {e.options.map((o, i) => <div key={o.id} className="mb-4">
      <div className="mb-2 font-semibold">{e.options.length > 1 ? `Option ${i + 1} — ` : ""}{MODE_LABEL[o.mode]}{e.chosen_option === o.id ? " · Selected" : ""}</div>
      <div className="overflow-x-auto"><table><thead><tr>{["Qty", "Item name", "SKU / model", "Type", "Description", "Unit price", "Line total"].map(t => <th key={t}>{t}</th>)}</tr></thead><tbody>{o.lines.filter(l => l.name || l.description).map(l => { const label = lineLabels(o,l); return <tr key={l.id}><td>{l.qty}</td><td>{l.name}{l.special_order ? " (S/O)" : ""}</td><td>{l.sku}</td><td>{l.part_type}</td><td>{l.description}</td><td>{label.price}</td><td>{label.total}</td></tr>; })}</tbody></table></div>
      <div className="mt-2 text-right font-semibold">Option total: {money(optionTotal(o))}</div>
    </div>)}
    {charges.lines.map(l => <div key={l.label} className="flex justify-between gap-3 border-b py-1"><span>{l.label}</span><span>{money(l.amount)}</span></div>)}
    {e.customer_notes && <p className="mt-3 whitespace-pre-line">{e.customer_notes}</p>}
    <div className="ml-auto mt-4 w-full max-w-xs space-y-1">{[["Total",sum.total],["Deposit Amount",sum.deposit],["Final Due Upon Completion",sum.finalDue]].map(([k,v]) => <div key={k} className="flex justify-between border-b py-1"><b>{k}</b><b>{money(v as number)}</b></div>)}</div>
    {e.options.length > 1 && !e.chosen_option && <p className="mt-2 text-right text-xs">Total shows option 1 until an option is chosen.</p>}
    <div className="mt-5" style={{ breakInside: "avoid" }}>
      <h3 className="mb-2 text-lg font-bold">Customer decision</h3>
      <p>{e.status === "approved" ? "☑" : "☐"} I approve the work above at the total shown ({money(sum.total)}).</p>
      <p className="mt-2">{e.status === "declined" ? "☑" : "☐"} I decline the work above.</p>
      <div className="mt-5 grid grid-cols-2 gap-6"><div><div className="min-h-10 border-b-2 border-current text-lg italic">{signed ? name : ""}</div><div className="mt-1 text-xs">Customer signature{signed ? " (electronic)" : ""}</div></div><div><div className="min-h-10 border-b-2 border-current">{signed ? stamp(at) : ""}</div><div className="mt-1 text-xs">Date / time</div></div></div>
      {!signed && <p className="mt-3 text-xs">For online approval or decline, complete the decision section below. Blank signature lines are for a paper copy.</p>}
    </div>
    <footer className="mt-5 flex flex-wrap justify-between gap-3 border-t pt-2 text-xs"><span>{[company?.phone,company?.email].filter(Boolean).join(" · ")}</span><span>{company?.address}</span></footer>
  </section>;
}
