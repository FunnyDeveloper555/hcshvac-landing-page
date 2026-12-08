import { supabase } from "@/integrations/supabase/client";

const digits = (v?: string | null) => (v || "").replace(/\D/g, "").slice(-10);

/** The customer profile behind an appointment (appointments carry contact details, not a customer id). */
export async function customerForAppointment(appt: { customer_phone?: string | null; customer_email?: string | null; company_id?: string | null }) {
  const phone = digits(appt.customer_phone);
  const email = (appt.customer_email || "").trim();
  const found: any[] = [];
  if (email) {
    const { data } = await supabase.from("customer_registrations").select("*").ilike("email", email).limit(10);
    found.push(...(data || []));
  }
  if (phone.length === 10) {
    const { data } = await supabase.from("customer_registrations").select("*").ilike("phone", `%${phone.slice(-4)}`).limit(50);
    found.push(...(data || []).filter((c: any) => digits(c.phone) === phone));
  }
  if (!found.length) return null;
  return found.find((c) => appt.company_id && c.company_id === appt.company_id) || found[0];
}

const person = (c: any, k: "ship_to" | "bill_to") =>
  [c?.[`${k}_first_name`], c?.[`${k}_last_name`]].filter(Boolean).join(" ") || c?.[`${k}_business_name`] || "";
const street = (c: any, k: "ship_to" | "bill_to") => [c?.[`${k}_address`], c?.[`${k}_suite_number`]].filter(Boolean).join(" ");
const cityLine = (c: any, k: "ship_to" | "bill_to") =>
  [c?.[`${k}_city`], [c?.[`${k}_state`], c?.[`${k}_zip_code`]].filter(Boolean).join(" ")].filter(Boolean).join(", ");

/** Ship To / Bill To blocks for a customer profile; Bill To falls back to Ship To when they are the same. */
export function shipBillBlocks(c: any) {
  const ship = { name: person(c, "ship_to") || person(c, "bill_to"), street: street(c, "ship_to") || street(c, "bill_to"), city_state_zip: cityLine(c, "ship_to") || cityLine(c, "bill_to") };
  const same = c?.bill_to_same_as_ship_to || !street(c, "bill_to");
  const bill = same ? ship : { name: person(c, "bill_to") || ship.name, street: street(c, "bill_to"), city_state_zip: cityLine(c, "bill_to") };
  return { ship_to: ship, bill_to: bill };
}
