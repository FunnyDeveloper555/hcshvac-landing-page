import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { applyBestComfortSettings, readBestComfortDefaults } from "../src/lib/bestComfortSections";
import { blueFlameHeroDefaults } from "../src/lib/blueFlameWebsite";

(globalThis as { DOMParser?: unknown }).DOMParser = new JSDOM("").window.DOMParser;
const page = (name: string) => readFileSync(`public/bestcomfort-site/${name}.html`, "utf8");
const dom = (html: string) => new JSDOM(html).window.document;
const text = (d: Document, sel: string) => (d.querySelector(sel)?.textContent || "").replace(/\s+/g, " ").trim();
const index = page("index");

test("editor defaults come from the Best Comfort template itself", () => {
  const d = readBestComfortDefaults({ index, about: page("about"), services: page("services") });
  assert.equal(d.top_bar.emergency_text, "24/7 Emergency HVAC Service");
  assert.equal(d.top_bar.service_area_text, "Chicago");
  assert.equal(d.top_bar.phone, "(773) 249-4733");
  assert.equal(d.hero.badge, "NO SERVICE CALL FEES");
  assert.equal(d.hero.headline, "24 Hours Emergency");
  assert.equal(d.hero.highlight, "Heating & Cooling Repair");
  assert.equal(d.hero.stats?.length, 3);
  assert.equal(d.trust_bar.items?.length, 4);
  assert.equal(d.core_services.cards?.length, 6);
  assert.equal(d.service_directory.items?.length, 12);
  assert.equal(d.service_directory.items?.[0].cards?.[0].title, "Air Conditioning & Cooling (35 Services)");
  assert.equal(d.service_directory.items?.[0].cards?.[0].bullets?.length, 6);
  assert.equal(d.service_guides.columns?.[0].items?.length, 4);
  assert.equal(d.flagship.bullets?.length, 4);
  assert.equal(d.faq.items?.[0].question, "Do you offer emergency service?");
  assert.equal(d.footer.phone, "(773) 249-4733");
  assert.equal(d.footer.hq_text, "8729 S Commercial Ave, Chicago, IL 60617");
  assert.equal(d.footer.services?.length, 5);
  assert.equal(d.about_us.hero_title, "About Best Comfort Heating & Cooling");
  assert.equal(d.about_us.story_bullets?.[0].label, "Master Technicians");
  assert.equal(d.services_page["page-heading"].title, "Consulting, Brokerage & Boiler Services");
  assert.equal(d.services_page["sector-directory"].cards?.length, 4);
});

test("a company with nothing saved keeps the template page untouched", () => {
  assert.equal(applyBestComfortSettings(index, { top_bar: {}, hero: {}, faq: {}, footer: {}, services_page: null }), index);
});

test("saving the template's own text back changes nothing a visitor reads", () => {
  const d = readBestComfortDefaults({ index, about: page("about"), services: page("services") });
  const before = dom(index);
  const after = dom(applyBestComfortSettings(index, d));
  for (const sel of [".bc-top-bar", ".bc-hero-content", ".bc-directory-section", ".bc-services-section", ".bc-why-section", ".bc-catalog-section", ".bc-faq-section", ".bc-footer"]) {
    assert.equal(text(after, sel).replace(/\s/g, ""), text(before, sel).replace(/\s/g, ""), sel);
  }
});

test("top header text and phone reach the whole page", () => {
  const d = dom(applyBestComfortSettings(index, { top_bar: { enabled: true, emergency_text: "Same Day Service", service_area_text: "Joliet", phone: "(815) 555-0100" } }));
  assert.equal(text(d, ".bc-top-bar-content"), "Same Day Service • Joliet (815) 555-0100");
  assert.ok(!d.body.textContent!.includes("249-4733"));
  assert.ok(Array.from(d.querySelectorAll('a[href^="tel:"]')).every(a => a.getAttribute("href") === "tel:8155550100"));
  assert.equal(dom(applyBestComfortSettings(index, { top_bar: { enabled: false } })).querySelector(".bc-top-bar"), null);
});

test("the Top Header phone also replaces the template number saved inside other sections, but keeps a number typed there", () => {
  const d = readBestComfortDefaults({ index, about: page("about"), services: page("services") });
  const followed = dom(applyBestComfortSettings(index, { top_bar: { phone: "(815) 555-0100" }, hero: d.hero, footer: d.footer }));
  assert.equal(text(followed, ".bc-btn-hero-primary"), "Call (815) 555-0100");
  assert.equal(followed.querySelector(".bc-btn-hero-primary")!.getAttribute("href"), "tel:8155550100");
  assert.equal(text(followed, ".bc-footer-contact-item a"), "(815) 555-0100");
  const own = dom(applyBestComfortSettings(index, { top_bar: { phone: "(815) 555-0100" }, footer: { phone: "(312) 555-0199" } }));
  assert.equal(text(own, ".bc-footer-contact-item a"), "(312) 555-0199");
  assert.equal(own.querySelector(".bc-footer-contact-item a")!.getAttribute("href"), "tel:3125550199");
});

test("hero, badges and featured sections take the saved words", () => {
  const d = dom(applyBestComfortSettings(index, {
    hero: { badge: "FREE ESTIMATES", headline: "Fast Local", highlight: "Furnace Repair", lead: "New intro.", cta2_text: "Book Now", cta2_link: "contact.html#book", stats: [{ value: "No Hidden Fees", label: "" }] },
    trust_bar: { items: [{ title: "A+ Rated" }] },
    core_services: { title: "All seasons covered.", cards: [{ title: "Heating" , button_link: "services.html#heat" }] },
    flagship: { title: "Featured systems", bullets: [{ label: "AC Units", text: "Cool air." }] },
    service_guides: { title: "Why us", columns: [{ items: [{ title: "Honest work", text: "We explain everything." }] }] },
  }));
  assert.equal(text(d, ".bc-hero-eyebrow"), "FREE ESTIMATES");
  assert.equal(text(d, ".bc-hero-title"), "Fast LocalFurnace Repair");
  assert.equal(text(d, ".bc-hero-title .bc-text-coral"), "Furnace Repair");
  assert.equal(text(d, ".bc-hero-desc"), "New intro.");
  assert.equal(text(d, ".bc-btn-hero-call"), "Book Now");
  assert.equal(d.querySelector(".bc-btn-hero-call")!.getAttribute("href"), "contact.html#book");
  assert.equal(text(d, ".bc-hero-pill"), "No Hidden Fees");
  assert.equal(text(d, ".bc-hero-badge-item"), "A+ Rated");
  assert.equal(text(d, ".bc-services-section .bc-section-title"), "All seasons covered.");
  assert.equal(text(d, ".bc-service-title"), "Heating");
  assert.equal(d.querySelector(".bc-service-link")!.getAttribute("href"), "services.html#heat");
  assert.equal(text(d, ".bc-catalog-section .bc-section-title"), "Featured systems");
  assert.equal(text(d, ".bc-cat-title"), "AC Units");
  assert.equal(text(d, ".bc-why-section .bc-acc-body"), "We explain everything.");
});

test("Blue Flame's sample hero text saved by the old editor never shows on Best Comfort", () => {
  const d = blueFlameHeroDefaults;
  const out = dom(applyBestComfortSettings(index, { hero: { ...d, stats: d.stats.map(([value, label]) => ({ value, label })) }, top_bar: { emergency_text: "x" } }));
  assert.equal(text(out, ".bc-hero-eyebrow"), "NO SERVICE CALL FEES");
  assert.equal(text(out, ".bc-hero-title"), "24 Hours Emergency Heating & Cooling Repair");
  assert.equal(text(out, ".bc-hero-pill"), "No Overtime Rates");
});

test("FAQ follows the saved list: questions can be added and removed", () => {
  const two = dom(applyBestComfortSettings(index, { faq: { title: "Questions", items: [{ question: "Q1?", answer: "A1" }, { question: "Q2?", answer: "A2" }] } }));
  assert.equal(two.querySelectorAll(".bc-faq-accordions .bc-acc-card").length, 2);
  assert.equal(text(two, ".bc-faq-section .bc-section-title"), "Questions");
  const five = dom(applyBestComfortSettings(index, { faq: { items: [1, 2, 3, 4, 5].map(n => ({ question: `Q${n}?`, answer: `A${n}` })) } }));
  const cards = five.querySelectorAll(".bc-faq-accordions .bc-acc-card");
  assert.equal(cards.length, 5);
  assert.equal(cards[4].querySelector(".bc-acc-body")!.textContent, "A5");
  assert.equal(five.querySelectorAll(".bc-faq-accordions .bc-acc-card.is-open").length, 1);
  assert.equal(dom(applyBestComfortSettings(index, { faq: { enabled: false } })).querySelector(".bc-faq-section"), null);
});

test("service directory panels, sub headings and checklists are editable", () => {
  const d = dom(applyBestComfortSettings(index, { service_directory: { title: "Directory", items: [{ title: "What we do", subtitle: "Everything", cards: [{ title: "Cooling", bullets: ["One", "Two", "", "Three", "Four", "Five", "Six", "Seven"] }, { bullets: ["Only one"] }] }] } }));
  assert.equal(text(d, ".bc-directory-title"), "Directory");
  const panel = d.querySelector("#servicesDirectoryAccordion > .accordion-item")!;
  assert.equal(text(d, "#servicesDirectoryAccordion .bs-acc-title > span:last-child"), "What we do");
  assert.equal(text(d, "#servicesDirectoryAccordion .bs-acc-badge"), "Everything");
  const lists = panel.querySelectorAll("ul.bs-items-grid");
  assert.equal(panel.querySelector(".bs-sub-title")!.textContent, "Cooling");
  assert.deepEqual(Array.from(lists[0].querySelectorAll(".bs-tree-text")).map(t => t.textContent), ["One", "Two", "Three", "Four", "Five", "Six", "Seven"]);
  assert.equal(lists[1].querySelectorAll("li").length, 1);
  assert.equal(lists[2].querySelectorAll("li").length, 6);
});

test("footer links, contact details and copyright follow the saved footer on every page", () => {
  for (const name of ["index", "contact", "products"]) {
    const d = dom(applyBestComfortSettings(page(name), { footer: { description: "Local HVAC.", services_title: "What we do", services: [{ text: "Heating", link: "services.html#heating" }, { text: "", link: "x" }], phone: "815-555-0100", hq_text: "1 Main St, Joliet, IL", hours_label: "Hours", hours_text: "Mon-Fri 8-5", copyright: "© 2027 Best Comfort" } }));
    assert.equal(text(d, ".bc-footer-desc"), "Local HVAC.", name);
    assert.equal(text(d, ".bc-footer .bc-footer-heading"), "What we do");
    const links = d.querySelectorAll(".bc-footer-links")[0].querySelectorAll("a");
    assert.equal(links.length, 1);
    assert.equal(links[0].getAttribute("href"), "services.html#heating");
    const lines = Array.from(d.querySelectorAll(".bc-footer-contact-item")).map(p => p.textContent!.replace(/\s+/g, " ").trim());
    assert.equal(lines[0], "Phone: 815-555-0100");
    assert.equal(lines[2], "1 Main St, Joliet, IL");
    assert.equal(lines[3], "Hours: Mon-Fri 8-5");
    assert.equal(text(d, ".bc-footer-bottom > div"), "© 2027 Best Comfort");
  }
});

test("About and Service pages take their saved headings and bullet points", () => {
  const about = dom(applyBestComfortSettings(page("about"), { about_us: { hero_title: "About Us", story_title: "Our Story", story_bullets: [{ label: "Family Owned", text: "Since 1990." }] } }));
  assert.equal(text(about, ".subpage-hero h1"), "About Us");
  assert.equal(text(about, ".about-profile-section h2"), "Our Story");
  const li = about.querySelector(".about-profile-section .emoji-bullet-list li")!;
  assert.equal(li.querySelector("strong")!.textContent, "Family Owned:");
  assert.equal(li.textContent!.replace(/\s+/g, " ").trim(), "Family Owned: Since 1990.");
  assert.ok(li.querySelector(".bullet-emoji svg"));

  const services = dom(applyBestComfortSettings(page("services"), { services_page: { "page-heading": { title: "Our Services" }, "sector-directory": { title: "What we cover", cards: [{ title: "1. Cooling", text: "Intro text.", bullets: ["AC Repair: Fast fixes."] }] } } }));
  assert.equal(text(services, ".subpage-hero h1"), "Our Services");
  assert.equal(text(services, "#consulting .section-header h2"), "What we cover");
  assert.equal(text(services, "#air-conditioning .accordion-header-left > span:last-child"), "1. Cooling");
  assert.equal(text(services, "#air-conditioning .accordion-content p"), "Intro text.");
  const b = services.querySelector("#air-conditioning .emoji-bullet-list li")!;
  assert.equal(b.querySelector("strong")!.textContent, "AC Repair:");
  assert.ok(b.querySelector(".bullet-emoji"));
  // home page has no services sections, so services settings leave it alone
  assert.equal(applyBestComfortSettings(index, { services_page: { "page-heading": { title: "x" } } }), index);
});
