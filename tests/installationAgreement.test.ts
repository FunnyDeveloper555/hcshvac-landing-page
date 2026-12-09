import { test } from "node:test";
import assert from "node:assert/strict";
import { agreementAppointment, agreementGuidelines, DEFAULT_GUIDELINES, emptyAgreement, manufacturersFromEstimate, sendBlockers } from "../src/lib/installationAgreement";

const base = {
  ...emptyAgreement(), company_id: "co", agreement_number: "BCJ-AGR260001", customer_name: "Thomas Anderson",
  customer_email: "t@example.com", customer_phone: "8157253310", customer_street: "1714 Western Ave",
  customer_city_state_zip: "Joliet, IL 60435", start_date: "2026-12-10", start_time: "8 AM to 10 AM",
};

test("new agreements snapshot guidelines independently", () => {
  const first = emptyAgreement();
  const second = emptyAgreement();
  assert.ok(first.guidelines);
  if (!first.guidelines) return;
  first.guidelines.coverage = "Customer-specific coverage";
  assert.equal(second.guidelines?.coverage, DEFAULT_GUIDELINES.coverage);
});

test("manual warranty terms survive normalization without replacement", () => {
  const guidelines = { ...DEFAULT_GUIDELINES, coverage: "5-year labor coverage", cancellation: "Customer-specific cancellation terms" };
  assert.deepEqual(agreementGuidelines({ status: "draft", guidelines }), guidelines);
});

test("legacy signed agreements do not acquire unsigned new terms", () => {
  assert.equal(agreementGuidelines({ status: "signed", guidelines: null }), null);
});

test("the appointment is built from the tentative start date and time", () => {
  const ap = agreementAppointment(base);
  assert.equal(ap.scheduled_date, "2026-12-10");
  assert.equal(ap.scheduled_time, "8 AM to 10 AM");
  assert.equal(ap.visit_type, "New Installation");
  assert.equal(ap.customer_address, "1714 Western Ave, Joliet, IL 60435");
});

test("the appointment can be built before installers are assigned", () => {
  const ap = agreementAppointment(base);
  assert.deepEqual(ap.assigned_team, []);
  assert.equal(ap.assigned_employee_id, null);
  assert.match(ap.notes, /Installers not assigned yet/);
});

test("checked installers land on the appointment team", () => {
  const ap = agreementAppointment({ ...base, installers: [{ id: "e1", name: "Trey" }, { id: "e2", name: "Brian" }] });
  assert.deepEqual(ap.assigned_team.map((m) => m.name), ["Trey", "Brian"]);
  assert.equal(ap.assigned_employee_id, "e1");
});

test("an agreement cannot be sent without a customer email and a start date and time", () => {
  assert.deepEqual(sendBlockers(base), []);
  assert.ok(sendBlockers({ ...base, customer_email: "" }).length);
  assert.ok(sendBlockers({ ...base, start_date: null }).length);
  assert.ok(sendBlockers({ ...base, start_time: null }).length);
});

test("manufacturers come from the original estimate without duplicates", () => {
  const data = { lines: [
    { product: { brand: "Bryant" } },
    { items: { furnace: { product: { brand: "Carrier" }, comesWith: [{ brand: "bryant" }] }, comfort: [{ brand: "Amana" }], addons: [] } },
  ] };
  assert.deepEqual(manufacturersFromEstimate(data), ["Bryant", "Carrier", "Amana"]);
});
