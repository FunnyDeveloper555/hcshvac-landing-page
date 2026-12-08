import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3";

// Staff only: asks one or more vendors for price & availability on a repair part.
// Each vendor gets its own request row and private link to the response form.

const SID = Deno.env.get("TWILIO_ACCOUNT_SID");
const TOKEN = Deno.env.get("TWILIO_AUTH_TOKEN");
const FROM = Deno.env.get("TWILIO_PHONE_NUMBER");
const DEFAULT_ORIGIN = "https://hcshvac.com";

const str = (max: number) => z.string().trim().max(max);
const Body = z.object({
  estimate_id: z.string().uuid(),
  line_id: str(60).optional(),
  vendor_ids: z.array(z.string().uuid()).min(1).max(12),
  method: z.enum(["text", "email", "both"]),
  include_customer: z.boolean().default(false),
  origin: str(200).optional(),
  part: z.object({
    item_name: str(200).min(1),
    brand: str(120).optional(),
    sku: str(120).optional(),
    mpn: str(120).optional(),
    specs: str(400).optional(),
    part_type: str(120).optional(),
    qty: z.number().int().min(1).max(999).optional(),
    applies_to: str(300).optional(),
  }),
  /** Last known cost per vendor id; each vendor only ever sees its own. */
  vendor_costs: z.record(z.string().uuid(), z.object({ cost: z.number().min(0).max(1_000_000), date: str(40).optional() })).optional(),
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

function safeOrigin(o?: string) {
  try {
    const u = new URL(o || "");
    const h = u.hostname;
    if (h === "hcshvac.com" || h.endsWith(".hcshvac.com") || h.endsWith(".lovable.app") || h === "localhost") return u.origin;
  } catch { /* fall through */ }
  return DEFAULT_ORIGIN;
}

function normalizePhone(raw?: string | null): string | null {
  if (!raw) return null;
  let d = raw.replace(/\D/g, "");
  if (d.length === 10) d = "1" + d;
  if (d.length < 11) return null;
  return "+" + d;
}

async function sendSms(to: string, body: string) {
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${SID}/Messages.json`, {
    method: "POST",
    headers: { Authorization: `Basic ${btoa(`${SID}:${TOKEN}`)}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ To: to, From: FROM!, Body: body }).toString(),
  });
  const result = await res.json();
  if (!res.ok) throw new Error(result?.message || `Text provider error ${res.status}`);
}

const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: u } = await sb.auth.getUser(jwt);
    const user = u?.user;
    if (!user) return json({ error: "Please sign in again" }, 401);
    const { data: staff } = await sb.rpc("is_staff", { _uid: user.id });
    if (!staff) return json({ error: "Staff only" }, 403);

    const parsed = Body.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return json({ error: "Invalid request", fields: parsed.error.flatten().fieldErrors }, 400);
    const b = parsed.data;

    const { data: est } = await sb.from("service_estimates").select("*").eq("id", b.estimate_id).maybeSingle();
    if (!est) return json({ error: "Estimate not found" }, 404);

    let companyName = "HCS HVAC";
    if (est.company_id) {
      const { data: c } = await sb.from("companies").select("name").eq("id", est.company_id).maybeSingle();
      if (c?.name) companyName = c.name;
    }
    const { data: prof } = await sb.from("profiles").select("display_name").eq("user_id", user.id).maybeSingle();
    const { data: emp } = await sb.from("employees").select("first_name, last_name, phone_number, email_address")
      .ilike("email_address", user.email || "").limit(1).maybeSingle();
    const requester = {
      name: [emp?.first_name, emp?.last_name].filter(Boolean).join(" ") || prof?.display_name || user.email || "",
      phone: emp?.phone_number || "",
      email: emp?.email_address || user.email || "",
      company: companyName,
    };

    const h = (est.header || {}) as Record<string, string>;
    const cust = (est.customer || {}) as Record<string, any>;
    const eq = (est.equipment || {}) as Record<string, string>;
    const ticket: Record<string, unknown> = {
      estimate_number: est.estimate_number, date: h.date, ticket_number: h.ticket_number, ticket_type: h.ticket_type,
      financial_terms: h.financial_terms, location_type: h.location_type, provided_by: h.provided_by || requester.name,
      we_installed: h.we_installed, equipment_type: eq.category || "",
    };
    // Same rule as task sourcing: name, address and phone only, and only when staff ticks the box.
    if (b.include_customer) {
      ticket.customer = { account_number: cust.account_number, phone: cust.phone, ship_to: cust.ship_to, bill_to: cust.bill_to };
    }

    const { data: vendors } = await sb.from("vendors")
      .select("id, vendor_name, phone, representative_phone, representative_email, our_account_number, text_orders_phone, email_orders_to")
      .in("id", b.vendor_ids);

    const origin = safeOrigin(b.origin);
    const now = new Date().toISOString();
    const results: Array<{ vendor: string; channel: string; status: string; error?: string }> = [];

    for (const v of vendors || []) {
      const last = b.vendor_costs?.[v.id];
      const part = { ...b.part, last_cost: last?.cost ?? null, last_cost_date: last?.date ?? null };
      const { data: row, error: insErr } = await sb.from("sourcing_requests").insert({
        service_estimate_id: est.id, company_id: est.company_id, vendor_id: v.id, vendor_name: v.vendor_name,
        line_id: b.line_id || null, part, ticket,
        requester: { ...requester, account_number: v.our_account_number || "" }, created_by: user.id,
      }).select("id, token").single();
      if (insErr || !row) { results.push({ vendor: v.vendor_name, channel: "-", status: "failed", error: insErr?.message }); continue; }

      const link = `${origin}/ticket/SPA/${row.token}`;
      const partLines = [
        `Item Name: ${part.item_name}`,
        part.brand ? `Brand Name: ${part.brand}` : "",
        part.sku ? `SKU: ${part.sku}` : "",
        part.mpn ? `Manufacture Part Number: ${part.mpn}` : "",
        part.specs ? `SPEC's: ${part.specs}` : "",
        part.part_type ? `Product Type: ${part.part_type}` : "",
        part.qty && part.qty > 1 ? `Qty: ${part.qty}` : "",
        part.applies_to ? `For: ${part.applies_to}` : "",
        part.last_cost ? `Last Known Our Cost${part.last_cost_date ? ` (${part.last_cost_date})` : ""}: ${money(part.last_cost)}` : "",
      ].filter(Boolean);
      const via: string[] = [];

      if (b.method !== "email") {
        const phone = normalizePhone(v.text_orders_phone || v.representative_phone || v.phone);
        if (!phone) results.push({ vendor: v.vendor_name, channel: "text", status: "failed", error: "No text number on the vendor profile" });
        else if (!SID || !TOKEN || !FROM) results.push({ vendor: v.vendor_name, channel: "text", status: "failed", error: "Text messaging is not set up" });
        else {
          const body = [
            `Account Name: ${companyName}`,
            v.our_account_number ? `Account Number: ${v.our_account_number}` : "",
            `Per: ${requester.name}`,
            requester.phone, requester.email,
            "----------",
            "Sourcing Price and Availability",
            "Re: Repair Part",
            ticket.equipment_type ? `Equipment Type: ${ticket.equipment_type}` : "",
            h.location_type ? `Location Type: ${h.location_type}` : "",
            "----------",
            v.vendor_name.toUpperCase(),
            ...partLines,
            `Click to respond: ${link}`,
            "Or text back on here",
          ].filter(Boolean).join("\n");
          try { await sendSms(phone, body); via.push("text"); results.push({ vendor: v.vendor_name, channel: "text", status: "sent" }); }
          catch (e) { results.push({ vendor: v.vendor_name, channel: "text", status: "failed", error: (e as Error).message }); }
        }
      }

      if (b.method !== "text") {
        const email = (v.email_orders_to || v.representative_email || "").trim();
        if (!email) results.push({ vendor: v.vendor_name, channel: "email", status: "failed", error: "No email on the vendor profile" });
        else {
          const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/send-transactional-email`, {
            method: "POST",
            headers: { Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`, "Content-Type": "application/json" },
            body: JSON.stringify({
              templateName: "sourcing-pa-request", recipientEmail: email, idempotencyKey: `spa-${row.id}`,
              templateData: {
                companyName, vendorName: v.vendor_name, accountNumber: v.our_account_number,
                requesterName: requester.name, requesterPhone: requester.phone, requesterEmail: requester.email,
                equipmentType: ticket.equipment_type, locationType: h.location_type, ticketNumber: h.ticket_number,
                partLines, link,
              },
            }),
          });
          if (res.ok) { via.push("email"); results.push({ vendor: v.vendor_name, channel: "email", status: "sent" }); }
          else results.push({ vendor: v.vendor_name, channel: "email", status: "failed", error: (await res.text()).slice(0, 200) });
        }
      }

      if (via.length) await sb.from("sourcing_requests").update({ sent_at: now, sent_via: via.join("+") }).eq("id", row.id);
      else await sb.from("sourcing_requests").update({ status: "not_sent" }).eq("id", row.id);
    }

    return json({ results });
  } catch (e) {
    console.error("sourcing-pa-send", e);
    return json({ error: (e as Error).message }, 500);
  }
});
