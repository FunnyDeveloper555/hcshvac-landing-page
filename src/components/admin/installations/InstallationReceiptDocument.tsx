import type { CSSProperties } from "react";
import type { AgreementCompany } from "./AgreementDocument";
import { agreementTheme } from "@/lib/installationAgreement";
import { InstallationReceipt, receiptLineTotal, receiptMoney, receiptStamp, receiptTotals, safeWarrantyUrl } from "@/lib/installationReceipt";
import "./InstallationReceiptDocument.css";
import { serviceReceiptTotals } from "@/lib/fieldServiceReceipt";

/** Only customer-safe saved fields are passed to this document. */
export default function InstallationReceiptDocument({ receipt: r, company, service = false }: { service?: boolean; receipt: InstallationReceipt; company?: AgreementCompany | null }) {
  const totals = receiptTotals(r.items, r.data.tax);
  const title = service ? "Field Service Receipt" : "New Installation Receipt";
  const payment = serviceReceiptTotals(r);
  const c = r.customer;
  const bill = c.bill_to || c.ship_to || {};
  const theme = agreementTheme(company?.slug, company?.primary_color);
  return <section className="installation-receipt-sheet mx-auto shadow print:shadow-none" style={{ "--receipt-brand": theme.brand } as CSSProperties}>
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {company?.logo_url && <img src={company.logo_url} alt={`${company.name} logo`} className="h-16 w-16 shrink-0 object-contain" />}
        <div><h1 className="text-2xl font-bold">{company?.name || "Our company"}</h1>{company?.tagline && <p className="mt-1 text-sm">{company.tagline}</p>}</div>
      </div>
      <div className="text-sm"><b>{title}</b><p>No. {r.receipt_number || "—"}</p><p>Date {r.data.install_date || "—"}</p><p>{r.status === "completed" ? `Completed ${receiptStamp(r.completed_at)}` : "Draft"}</p></div>
    </header>
    <h2 className="mb-4 text-xl font-bold">{title}</h2>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 print:grid-cols-2">
      <div className="receipt-box"><div className="receipt-box-title">Bill to</div><div className="space-y-2 p-3"><p><span className="receipt-label">Name</span><br />{bill.name || c.name || "—"}</p>{bill.street && <p>{bill.street}<br />{bill.city_state_zip}</p>}<p><span className="receipt-label">Phone</span><br />{c.phone || "—"}</p><p><span className="receipt-label">Email</span><br />{c.email || "—"}</p></div></div>
      <div className="receipt-box"><div className="receipt-box-title">Service address</div><div className="space-y-2 p-3"><p><span className="receipt-label">Street</span><br />{c.ship_to?.street || "—"}</p><p><span className="receipt-label">City, state, ZIP</span><br />{c.ship_to?.city_state_zip || "—"}</p>{c.account_number && <p>Customer ID: {c.account_number}</p>}{r.data.technician && <p>Technician: {r.data.technician}</p>}</div></div>
    </div>
    <h3 className="mb-2 mt-5 font-bold">{service ? "Service performed" : "Items installed"}</h3>
    <div className="overflow-x-auto"><table><thead><tr>{["Qty", "Item name", "SKU / model", "Type", "Description", "Unit price", "Line total"].map((t) => <th key={t}>{t}</th>)}</tr></thead><tbody>{r.items.map((i) => <tr key={i.id}><td>{i.quantity}</td><td>{i.name}</td><td>{i.model || "—"}</td><td>{i.type || "—"}</td><td className="whitespace-pre-line">{i.description || "—"}</td><td className="whitespace-nowrap">{receiptMoney(i.unit_price)}</td><td className="whitespace-nowrap">{receiptMoney(receiptLineTotal(i))}</td></tr>)}</tbody></table></div>
    <dl className="ml-auto mt-3 w-64 space-y-1"><div className="flex justify-between"><dt>Subtotal</dt><dd>{receiptMoney(totals.subtotal)}</dd></div><div className="flex justify-between"><dt>Tax</dt><dd>{receiptMoney(totals.tax)}</dd></div><div className="flex justify-between text-base font-bold"><dt>Total</dt><dd>{receiptMoney(totals.total)}</dd></div></dl>
    {service && <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3 print:grid-cols-3"><div><p className="receipt-label">Payment method</p><p>{r.data.payment_method || "—"}</p></div><div><p className="receipt-label">Paid</p><p>{receiptMoney(payment.paid)}</p></div><div><p className="receipt-label">Balance due</p><p className="font-bold">{receiptMoney(payment.balance)}</p></div></div>}
    {!service && r.units.length > 0 && <><h3 className="mb-2 mt-5 font-bold">Installed units</h3><div className="grid gap-3 sm:grid-cols-2 print:grid-cols-2">{r.units.map((u, n) => <div key={u.id} className="receipt-box"><div className="receipt-box-title">Unit {n + 1}</div><dl className="space-y-2 p-3">{[["Brand", u.brand], ["Equipment type", u.type], ["Model number", u.model], ["Serial number", u.serial]].map(([k, v]) => <div key={k}><dt className="receipt-label">{k}</dt><dd>{v || "—"}</dd></div>)}{u.warranty_url && <div><dt className="receipt-label">Warranty registration URL</dt><dd>{safeWarrantyUrl(u.warranty_url) ? <a href={safeWarrantyUrl(u.warranty_url) || undefined} target="_blank" rel="noopener noreferrer" className="underline">{u.warranty_url}</a> : u.warranty_url}</dd></div>}</dl></div>)}</div></>}
    {!service && r.data.warranty?.trim() && <div className="receipt-box mt-5"><div className="receipt-box-title">Warranty</div><p className="whitespace-pre-line p-3">{r.data.warranty}</p></div>}
    <footer className="mt-8 pt-3 text-center text-xs"><p>{[company?.phone, company?.email].filter(Boolean).join(" · ")}</p><p>{company?.address}</p><p>Last saved {receiptStamp(r.updated_at)}</p></footer>
  </section>;
}