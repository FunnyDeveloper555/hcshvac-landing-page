import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3";

// Vendor response form behind a private link (no sign-in): the unguessable token in the
// link is the only key, and it opens exactly one price & availability request.
//   GET  ?token=…            -> what we are asking for
//   POST { token, response } -> saves the vendor's answer and texts the technician

const SID = Deno.env.get("TWILIO_ACCOUNT_SID");
const TOKEN = Deno.env.get("TWILIO_AUTH_TOKEN");
const FROM = Deno.env.get("TWILIO_PHONE_NUMBER");

const str = (max: number) => z.string().trim().max(max);
const Answer = z.object({
  availability: z.enum(["in_stock", "not_in_stock", "special_order", "discontinued_alt", "discontinued"]),
  cost: z.number().min(0).max(1_000_000).nullable().optional(),
  available_date: str(60).optional(),
  alt_kind: z.enum(["OEM", "After Market", ""]).optional(),
  alt_sku: str(120).optional(),
  alt_available: z.enum(["yes", "no", ""]).optional(),
  alt_when: str(60).optional(),
  other_locations: z.array(str(160)).max(40).optional(),
  notes: str(2000).optional(),
  completed_by: str(120).min(1),
  branch: str(120).min(1),
});
const Post = z.object({ token: z.string().uuid(), response: Answer });

const LABEL: Record<string, string> = {
  in_stock: "In stock", not_in_stock: "Available, not in stock", special_order: "Special order",
  discontinued_alt: "Discontinued, see alternative", discontinued: "Discontinued, no alternative",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

function normalizePhone(raw?: string | null): string | null {
  if (!raw) return null;
  let d = raw.replace(/\D/g, "");
  if (d.length === 10) d = "1" + d;
  if (d.length < 11) return null;
  return "+" + d;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    if (req.method === "GET") {
      const token = z.string().uuid().safeParse(new URL(req.url).searchParams.get("token"));
      if (!token.success) return json({ error: "This link is not valid" }, 400);
      const { data: row } = await sb.from("sourcing_requests")
        .select("vendor_id, vendor_name, part, ticket, requester, status, response, responded_at, created_at")
        .eq("token", token.data).maybeSingle();
      if (!row) return json({ error: "This link is not valid" }, 404);
      const { data: locations } = row.vendor_id
        ? await sb.from("vendor_locations").select("name, city, state").eq("vendor_id", row.vendor_id).order("sort_order").order("name")
        : { data: [] };
      const { vendor_id: _omit, ...safe } = row;
      return json({ ...safe, locations: locations || [] });
    }

    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
    const parsed = Post.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return json({ error: "Please check the form", fields: parsed.error.flatten().fieldErrors }, 400);
    const { token, response } = parsed.data;

    const { data: row } = await sb.from("sourcing_requests").select("id, vendor_name, part, requester, service_estimate_id").eq("token", token).maybeSingle();
    if (!row) return json({ error: "This link is not valid" }, 404);

    const { error } = await sb.from("sourcing_requests")
      .update({ response, status: "answered", responded_at: new Date().toISOString() }).eq("id", row.id);
    if (error) throw error;

    // Let the technician on site know right away.
    const phone = normalizePhone((row.requester as any)?.phone);
    if (phone && SID && TOKEN && FROM) {
      const part = (row.part as any) || {};
      const body = [
        `${row.vendor_name} answered: ${part.item_name || "part"}`,
        LABEL[response.availability],
        response.cost ? `Cost $${response.cost.toFixed(2)}` : "",
        response.available_date ? `Can have: ${response.available_date}` : "",
        response.alt_sku ? `Alt: ${[response.alt_kind, response.alt_sku].filter(Boolean).join(" ")}` : "",
        response.other_locations?.length ? `Also at: ${response.other_locations.join(", ")}` : "",
        `By ${response.completed_by}, ${response.branch}`,
      ].filter(Boolean).join(" | ").slice(0, 600);
      try {
        await fetch(`https://api.twilio.com/2010-04-01/Accounts/${SID}/Messages.json`, {
          method: "POST",
          headers: { Authorization: `Basic ${btoa(`${SID}:${TOKEN}`)}`, "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ To: phone, From: FROM, Body: body }).toString(),
        });
      } catch (e) { console.error("technician alert failed", e); }
    }
    return json({ ok: true });
  } catch (e) {
    console.error("sourcing-pa-respond", e);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
});
