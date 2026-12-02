// Page Builder sections for the uploaded Best Comfort template.
// The editors save the same settings shapes as Blue Flame; this file reads the template's own
// text (editor defaults) and applies saved settings to the template's markup. Blank fields keep the template.
import {
  blueFlameHeroDefaults, faqWanted, footerLinksWanted,
  type WebsiteAboutUs, type WebsiteCoreServices, type WebsiteDirectoryCard, type WebsiteFaq, type WebsiteFlagship,
  type WebsiteFooter, type WebsiteHero, type WebsiteServiceDirectory, type WebsiteServiceGuides, type WebsiteTopBar, type WebsiteTrustBar,
} from "./blueFlameWebsite";
import { applyServicesPage, readServicesPage, type ServicesSectionDef, type WebsiteServicesPage } from "./blueFlameServicesPage";

export interface BestComfortSettings {
  top_bar?: WebsiteTopBar | null; hero?: WebsiteHero | null; trust_bar?: WebsiteTrustBar | null;
  core_services?: WebsiteCoreServices | null; service_directory?: WebsiteServiceDirectory | null;
  service_guides?: WebsiteServiceGuides | null; flagship?: WebsiteFlagship | null; faq?: WebsiteFaq | null;
  footer?: WebsiteFooter | null; about_us?: WebsiteAboutUs | null; services_page?: WebsiteServicesPage | null;
}
export const BEST_COMFORT_SETTING_COLUMNS = "top_bar,hero,trust_bar,core_services,service_directory,service_guides,flagship,faq,footer,about_us,services_page";

/** services.html sections of the Best Comfort template (same config shape as Blue Flame's Service Page). */
export const BEST_COMFORT_SERVICES_SECTIONS: ServicesSectionDef[] = [
  { key: "page-heading", title: "Page Heading", selector: "section.subpage-hero", hero: true,
    head: { badge: ".badge", title: "h1", subtitle: "h1 + p" } },
  { key: "sector-directory", title: "Service Categories", selector: "#consulting", cardSelector: ".accordion-wrapper > .accordion-item", cardLabel: "Category",
    head: { badge: ".section-header .badge", title: ".section-header h2", subtitle: ".section-header .section-subtitle" },
    fields: [{ key: "title", label: "Title", selector: ".accordion-header-left > span:last-child" }, { key: "text", label: "Intro", selector: ".accordion-content p", long: true }],
    bullets: "ul.emoji-bullet-list li" },
];
const SERVICES_GUARD = "#consulting";

const TEMPLATE_PHONE = /\(773\) 249[-\u2013]4733/g;
const TEMPLATE_TEL = "tel:7732494733";
const clean = (s?: string | null) => (s || "").replace(/\s+/g, " ").trim();
const ok = (s?: unknown) => (typeof s === "string" && s.trim() ? s.trim() : null);
const isUrl = (s?: unknown) => typeof s === "string" && /^https?:\/\//i.test(s.trim());
const set = (el: Element | null | undefined, v?: unknown) => { const t = ok(v); if (el && t) el.textContent = t; };
const txt = (root: ParentNode | null | undefined, sel: string) => clean(root?.querySelector(sel)?.textContent);
const parse = (html: string) => new DOMParser().parseFromString(html, "text/html");

/** Replace the words in an element while keeping its icon. */
function setKeepIcon(doc: Document, el: Element | null | undefined, v?: unknown) {
  const t = ok(v);
  if (!el || !t) return;
  const icons = Array.from(el.children).filter(c => c.tagName.toLowerCase() === "svg" || c.tagName.toLowerCase() === "img");
  el.textContent = "";
  icons.forEach(i => el.appendChild(i));
  el.appendChild(doc.createTextNode((icons.length ? " " : "") + t));
}
function iconImage(doc: Document, box: Element | null | undefined, url?: unknown, size = 18) {
  if (!box || !isUrl(url)) return;
  const img = doc.createElement("img");
  img.src = String(url).trim(); img.alt = "";
  img.setAttribute("style", `width:${size}px;height:${size}px;object-fit:contain;`);
  box.replaceChildren(img);
}
function photo(el: Element | null | undefined, url?: unknown) { if (el && isUrl(url)) el.setAttribute("src", String(url).trim()); }
function link(el: Element | null | undefined, href?: unknown) { const h = ok(href); if (el && h && !/^\s*javascript:/i.test(h)) el.setAttribute("href", h); }
const lastSpan = (root: Element | null | undefined) => root?.querySelector(":scope > span:last-child") ?? null;

// ---------- Top bar (every page) ----------
// The Top Header phone replaces the template's number wherever it is still shown once every section is applied,
// so a section saved with the template's number follows it, and a number typed into a section is kept.
function topBarParts(doc: Document) {
  const content = doc.querySelector(".bc-top-bar-content");
  const words = clean(Array.from(content?.childNodes || []).filter(n => n.nodeType === 3).map(n => n.textContent).join(" "));
  const [emergency, ...rest] = words.split("\u2022").map(s => s.trim());
  return { content, emergency: emergency || "", area: rest.join(" \u2022 "), phone: txt(content, "a") };
}
export function readTopBar(doc: Document): WebsiteTopBar {
  const p = topBarParts(doc);
  return { enabled: true, emergency_text: p.emergency, service_area_text: p.area, urgent_label: "", phone: p.phone };
}
function replacePhone(doc: Document, phone: string) {
  const tel = phone.replace(/\D/g, "");
  if (tel.length < 7) return;
  doc.querySelectorAll(`a[href="${TEMPLATE_TEL}"]`).forEach(a => {
    a.setAttribute("href", `tel:${tel}`);
    const title = a.getAttribute("title");
    if (title) a.setAttribute("title", title.replace(TEMPLATE_PHONE, phone));
  });
  const walk = (node: Node) => node.childNodes.forEach(n => {
    if (n.nodeType === 3) { if (n.textContent && TEMPLATE_PHONE.test(n.textContent)) n.textContent = n.textContent.replace(TEMPLATE_PHONE, phone); TEMPLATE_PHONE.lastIndex = 0; }
    else if (n.nodeType === 1 && !/^(script|style)$/i.test((n as Element).tagName)) walk(n);
  });
  if (doc.body) walk(doc.body);
}
function applyTopBar(doc: Document, bar?: WebsiteTopBar | null) {
  if (!bar || typeof bar !== "object") return;
  const p = topBarParts(doc);
  if (!p.content) return;
  if (bar.enabled === false) { doc.querySelector(".bc-top-bar")?.remove(); return; }
  if (!ok(bar.emergency_text) && !ok(bar.service_area_text) && !ok(bar.urgent_label)) return;
  const words = [ok(bar.emergency_text) ?? p.emergency, ok(bar.service_area_text) ?? p.area, ok(bar.urgent_label)].filter(Boolean).join(" \u2022 ");
  const a = p.content.querySelector("a");
  p.content.textContent = words + " ";
  if (a) p.content.appendChild(a);
}

// ---------- Hero (home) ----------
export function readHero(doc: Document): WebsiteHero {
  const root = doc.querySelector(".bc-hero-section");
  const h1 = root?.querySelector(".bc-hero-title");
  const coral = clean(h1?.querySelector(".bc-text-coral")?.textContent);
  const all = clean(h1?.textContent);
  const at = coral ? all.indexOf(coral) : -1;
  const ctas = [root?.querySelector(".bc-btn-hero-primary"), root?.querySelector(".bc-btn-hero-call")];
  return {
    badge: txt(root, ".bc-hero-eyebrow"),
    headline: at > 0 ? all.slice(0, at).trim() : all,
    highlight: at > 0 ? all.slice(at).trim() : "",
    lead: txt(root, ".bc-hero-desc"),
    cta1_text: clean(ctas[0]?.textContent), cta1_link: ctas[0]?.getAttribute("href") || "",
    cta2_text: clean(ctas[1]?.textContent), cta2_link: ctas[1]?.getAttribute("href") || "",
    stats: Array.from(root?.querySelectorAll(".bc-hero-pill") || []).map(p => ({ value: clean(p.textContent), label: "" })),
  };
}
/** Older saves stored Blue Flame's sample hero text on every company; that text was never typed for this site. */
export function bestComfortOwnHero(hero: WebsiteHero): WebsiteHero {
  const d = blueFlameHeroDefaults;
  const out: WebsiteHero = { ...hero };
  (["badge", "headline", "highlight", "lead", "cta1_text", "cta1_link", "cta2_text", "cta2_link"] as const).forEach(k => {
    if (clean(hero[k]) === d[k]) out[k] = "";
  });
  out.stats = (hero.stats || []).map((s, i) => (clean(s?.value) === d.stats[i]?.[0] && clean(s?.label) === d.stats[i]?.[1] ? {} : s));
  return out;
}
function applyHero(doc: Document, saved?: WebsiteHero | null) {
  const root = doc.querySelector(".bc-hero-section");
  if (!saved || typeof saved !== "object" || !root) return;
  const hero = bestComfortOwnHero(saved);
  set(root.querySelector(".bc-hero-eyebrow"), hero.badge);
  const h1 = root.querySelector(".bc-hero-title");
  if (h1 && (ok(hero.headline) || ok(hero.highlight))) {
    const now = readHero(doc);
    const head = ok(hero.headline) ?? now.headline ?? "";
    const hl = ok(hero.highlight) ?? now.highlight ?? "";
    h1.textContent = head;
    if (hl) {
      const span = doc.createElement("span");
      span.className = "bc-text-coral"; span.textContent = hl;
      h1.append(doc.createElement("br"), span);
    }
  }
  set(root.querySelector(".bc-hero-desc"), hero.lead);
  const primary = root.querySelector(".bc-btn-hero-primary");
  set(primary?.querySelector("span") ?? primary, hero.cta1_text); link(primary, hero.cta1_link);
  const second = root.querySelector(".bc-btn-hero-call");
  set(second, hero.cta2_text); link(second, hero.cta2_link);
  const pills = root.querySelectorAll(".bc-hero-pill");
  (hero.stats || []).forEach((s, i) => set(pills[i]?.querySelector("span"), [ok(s?.value), ok(s?.label)].filter(Boolean).join(" ")));
}

// ---------- Trust bar = the four badges under the hero buttons ----------
export function readTrustBar(doc: Document): WebsiteTrustBar {
  return { enabled: true, items: Array.from(doc.querySelectorAll(".bc-hero-badges-row .bc-hero-badge-item")).map(b => ({ title: clean(b.textContent), text: "", icon: "" })) };
}
function applyTrustBar(doc: Document, bar?: WebsiteTrustBar | null) {
  const row = doc.querySelector(".bc-hero-badges-row");
  if (!bar || typeof bar !== "object" || !row) return;
  if (bar.enabled === false) { row.remove(); return; }
  const items = row.querySelectorAll(".bc-hero-badge-item");
  (bar.items || []).forEach((it, i) => {
    const el = items[i];
    if (!el || !it) return;
    set(el.querySelector("span"), it.title);
    if (isUrl(it.icon)) {
      const img = doc.createElement("img");
      img.src = it.icon!.trim(); img.alt = ""; img.setAttribute("style", "width:18px;height:18px;object-fit:contain;");
      const old = el.querySelector("svg, img");
      if (old) old.replaceWith(img); else el.prepend(img);
    }
  });
}

// ---------- Core services = "One team for every season" cards ----------
export function readCoreServices(doc: Document): WebsiteCoreServices {
  const sec = doc.querySelector(".bc-services-section");
  return {
    enabled: true, badge: txt(sec, ".bc-section-tag"), title: txt(sec, ".bc-section-title"), subtitle: txt(sec, ".bc-section-subtitle"),
    cards: Array.from(sec?.querySelectorAll(".bc-service-card") || []).map(c => ({
      icon: "", title: txt(c, ".bc-service-title"), text: txt(c, ".bc-service-desc"), bullets: [],
      button_text: txt(c, ".bc-service-link span"), button_link: c.querySelector(".bc-service-link")?.getAttribute("href") || "",
    })),
  };
}
function applyCoreServices(doc: Document, cs?: WebsiteCoreServices | null) {
  const sec = doc.querySelector(".bc-services-section");
  if (!cs || typeof cs !== "object" || !sec) return;
  if (cs.enabled === false) { sec.remove(); return; }
  set(sec.querySelector(".bc-section-tag"), cs.badge); set(sec.querySelector(".bc-section-title"), cs.title); set(sec.querySelector(".bc-section-subtitle"), cs.subtitle);
  const cards = sec.querySelectorAll(".bc-service-card");
  (cs.cards || []).forEach((c, i) => {
    const card = cards[i];
    if (!card || !c) return;
    set(card.querySelector(".bc-service-title"), c.title); set(card.querySelector(".bc-service-desc"), c.text);
    const a = card.querySelector(".bc-service-link");
    set(a?.querySelector("span"), c.button_text); link(a, c.button_link);
    photo(card.querySelector(".bc-service-img"), c.icon);
  });
}

// ---------- Service directory (accordion) ----------
const DIRECTORY_PANELS = "#servicesDirectoryAccordion > .accordion-item";
/** Each list in a panel is one editable card; its title is the sub-heading right above it. */
function directoryLists(panel: Element) {
  const nodes = Array.from(panel.querySelectorAll(".bs-child-title, ul.bs-items-grid"));
  return nodes.flatMap((n, i) => {
    if (n.tagName.toLowerCase() !== "ul") return [];
    const inner = n.closest(".accordion-item");
    const sub = inner && inner !== panel ? inner.querySelector(".bs-sub-title") : null;
    const prev = nodes[i - 1];
    return [{ list: n, heading: sub ?? (prev && prev.tagName.toLowerCase() !== "ul" ? prev : null) }];
  });
}
export function readServiceDirectory(doc: Document): WebsiteServiceDirectory {
  const sec = doc.querySelector(".bc-directory-section");
  return {
    enabled: true, badge: txt(sec, ".bc-directory-badge"), title: txt(sec, ".bc-directory-title"), subtitle: txt(sec, ".bc-directory-desc"),
    items: Array.from(doc.querySelectorAll(DIRECTORY_PANELS)).map(panel => ({
      title: clean(lastSpan(panel.querySelector(".bs-acc-title"))?.textContent), subtitle: txt(panel, ".bs-acc-badge"), icon: "",
      cards: directoryLists(panel).map(({ list, heading }): WebsiteDirectoryCard => ({
        tag: "", title: clean(heading?.textContent), text: "",
        bullets: Array.from(list.querySelectorAll(".bs-tree-text")).map(t => clean(t.textContent)),
      })),
    })),
  };
}
function applyServiceDirectory(doc: Document, s?: WebsiteServiceDirectory | null) {
  const sec = doc.querySelector(".bc-directory-section");
  if (!s || typeof s !== "object" || !sec) return;
  if (s.enabled === false) { sec.remove(); return; }
  setKeepIcon(doc, sec.querySelector(".bc-directory-badge"), s.badge);
  set(sec.querySelector(".bc-directory-title"), s.title); set(sec.querySelector(".bc-directory-desc"), s.subtitle);
  const panels = doc.querySelectorAll(DIRECTORY_PANELS);
  (s.items || []).forEach((item, i) => {
    const panel = panels[i];
    if (!panel || !item) return;
    const title = panel.querySelector(".bs-acc-title");
    set(lastSpan(title), item.title); set(panel.querySelector(".bs-acc-badge"), item.subtitle);
    if (isUrl(item.icon)) {
      const img = doc.createElement("img");
      img.src = item.icon!.trim(); img.alt = ""; img.setAttribute("style", "width:20px;height:20px;object-fit:contain;");
      title?.querySelector("svg, img")?.replaceWith(img);
    }
    const lists = directoryLists(panel);
    (item.cards || []).forEach((c, j) => {
      const target = lists[j];
      if (!target || !c) return;
      set(target.heading, c.title);
      const wanted = (c.bullets || []).map(b => (typeof b === "string" ? b.trim() : "")).filter(Boolean);
      if (!wanted.length) return;
      const rows = Array.from(target.list.querySelectorAll(":scope > li"));
      const model = rows[rows.length - 1];
      wanted.forEach((b, k) => {
        let li = rows[k];
        if (!li && model) { li = model.cloneNode(true) as Element; target.list.appendChild(li); }
        set(li?.querySelector(".bs-tree-text"), b);
      });
      rows.slice(wanted.length).forEach(li => li.remove());
    });
  });
}

// ---------- Accordion cards shared by "Why Best Comfort" and the FAQ ----------
const accQuestion = (card: Element) => lastSpan(card.querySelector(".bc-acc-header-left"));
function setAccCard(doc: Document, card: Element | undefined, title?: unknown, body?: unknown, icon?: unknown) {
  if (!card) return;
  set(accQuestion(card), title); set(card.querySelector(".bc-acc-body"), body);
  iconImage(doc, card.querySelector(".bc-acc-icon-circle"), icon, 16);
}

// ---------- Service guides = "Why Best Comfort" ----------
export function readServiceGuides(doc: Document): WebsiteServiceGuides {
  const sec = doc.querySelector(".bc-why-section");
  return {
    enabled: true, badge: txt(sec, ".bc-section-tag"), title: txt(sec, ".bc-section-title"), subtitle: txt(sec, ".bc-section-subtitle"),
    columns: [{
      title: txt(sec, ".bc-why-float-badge"), icon: "",
      items: Array.from(sec?.querySelectorAll(".bc-acc-card") || []).map(c => ({ title: clean(accQuestion(c)?.textContent), text: txt(c, ".bc-acc-body"), icon: "" })),
    }],
  };
}
function applyServiceGuides(doc: Document, g?: WebsiteServiceGuides | null) {
  const sec = doc.querySelector(".bc-why-section");
  if (!g || typeof g !== "object" || !sec) return;
  if (g.enabled === false) { sec.remove(); return; }
  set(sec.querySelector(".bc-section-tag"), g.badge); set(sec.querySelector(".bc-section-title"), g.title); set(sec.querySelector(".bc-section-subtitle"), g.subtitle);
  const col = g.columns?.[0];
  set(sec.querySelector(".bc-why-float-badge"), col?.title);
  const cards = sec.querySelectorAll(".bc-acc-card");
  (col?.items || []).forEach((it, i) => setAccCard(doc, cards[i], it?.title, it?.text, it?.icon));
}

// ---------- Flagship = "Featured equipment" cards ----------
export function readFlagship(doc: Document): WebsiteFlagship {
  const sec = doc.querySelector(".bc-catalog-section");
  const btn = sec?.querySelector(".bc-section-header-row a");
  return {
    enabled: true, badge: txt(sec, ".bc-section-tag"), title: txt(sec, ".bc-section-title"), intro: txt(sec, ".bc-section-subtitle"),
    bullets: Array.from(sec?.querySelectorAll(".bc-catalog-card") || []).map(c => ({ label: txt(c, ".bc-cat-title"), text: txt(c, ".bc-cat-desc"), icon: "" })),
    button_text: clean(btn?.textContent), button_link: btn?.getAttribute("href") || "",
    image: "", preview_label: "", efficiency: "", caption: "",
  };
}
function applyFlagship(doc: Document, f?: WebsiteFlagship | null) {
  const sec = doc.querySelector(".bc-catalog-section");
  if (!f || typeof f !== "object" || !sec) return;
  if (f.enabled === false) { sec.remove(); return; }
  set(sec.querySelector(".bc-section-tag"), f.badge); set(sec.querySelector(".bc-section-title"), f.title); set(sec.querySelector(".bc-section-subtitle"), f.intro);
  const btn = sec.querySelector(".bc-section-header-row a");
  set(btn, f.button_text); link(btn, f.button_link);
  const cards = sec.querySelectorAll(".bc-catalog-card");
  (f.bullets || []).forEach((b, i) => {
    const card = cards[i];
    if (!card || !b) return;
    set(card.querySelector(".bc-cat-title"), b.label); set(card.querySelector(".bc-cat-desc"), b.text);
    photo(card.querySelector(".bc-cat-img"), b.icon);
  });
}

// ---------- FAQ ----------
export function readFaq(doc: Document): WebsiteFaq {
  const sec = doc.querySelector(".bc-faq-section");
  return {
    enabled: true, badge: txt(sec, ".bc-section-tag"), title: txt(sec, ".bc-section-title"), subtitle: txt(sec, ".bc-section-subtitle"),
    items: Array.from(sec?.querySelectorAll(".bc-acc-card") || []).map(c => ({ question: clean(accQuestion(c)?.textContent), answer: txt(c, ".bc-acc-body"), icon: "" })),
  };
}
function applyFaq(doc: Document, f?: WebsiteFaq | null) {
  const sec = doc.querySelector(".bc-faq-section");
  if (!f || typeof f !== "object" || !sec) return;
  if (f.enabled === false) { sec.remove(); return; }
  set(sec.querySelector(".bc-section-tag"), f.badge); set(sec.querySelector(".bc-section-title"), f.title); set(sec.querySelector(".bc-section-subtitle"), f.subtitle);
  const wanted = faqWanted(f.items);
  const holder = sec.querySelector(".bc-faq-accordions");
  if (!wanted.length || !holder) return;
  const cards = Array.from(holder.querySelectorAll(".bc-acc-card"));
  const model = cards[cards.length - 1];
  wanted.forEach((it, i) => {
    let card = cards[i];
    if (!card && model) {
      card = model.cloneNode(true) as Element;
      card.classList.remove("is-open");
      set(card.querySelector(".bc-acc-toggle-icon"), "+");
      holder.appendChild(card);
    }
    setAccCard(doc, card, it.question, it.answer, it.icon);
  });
  cards.slice(wanted.length).forEach(c => c.remove());
}

// ---------- Footer (every page) ----------
const footerColumns = (footer: Element | null) => Array.from(footer?.querySelectorAll(".bc-footer-grid > div") || []).filter(d => d.querySelector(".bc-footer-heading"));
const readLinks = (col?: Element) => Array.from(col?.querySelectorAll(".bc-footer-links a") || []).map(a => ({ text: clean(a.textContent), link: a.getAttribute("href") || "" }));
export function readFooter(doc: Document): WebsiteFooter {
  const footer = doc.querySelector(".bc-footer");
  const [services, company, contact] = footerColumns(footer);
  const lines = contact?.querySelectorAll(".bc-footer-contact-item") || [];
  const bottom = footer?.querySelectorAll(".bc-footer-bottom > div") || [];
  return {
    enabled: true, logo: "", brand_name: "", brand_tagline: "", description: txt(footer, ".bc-footer-desc"),
    services_title: txt(services, ".bc-footer-heading"), services: readLinks(services),
    quick_title: txt(company, ".bc-footer-heading"), quick_links: readLinks(company),
    contact_title: txt(contact, ".bc-footer-heading"),
    hq_label: "", hq_text: clean(lines[2]?.textContent),
    phone_label: "Phone", phone: clean(lines[0]?.querySelector("a")?.textContent),
    hours_label: "", hours_text: "", emergency_text: clean(lines[3]?.textContent),
    copyright: clean(bottom[0]?.textContent), reference: clean(bottom[1]?.textContent),
  };
}
function applyFooter(doc: Document, s?: WebsiteFooter | null) {
  const footer = doc.querySelector(".bc-footer");
  if (!s || typeof s !== "object" || !footer) return;
  if (s.enabled === false) { footer.remove(); return; }
  photo(footer.querySelector(".bc-footer-logo-wrap img"), s.logo);
  set(footer.querySelector(".bc-footer-desc"), s.description);
  const [services, company, contact] = footerColumns(footer);
  ([[services, s.services_title, s.services], [company, s.quick_title, s.quick_links]] as const).forEach(([col, title, links]) => {
    if (!col) return;
    set(col.querySelector(".bc-footer-heading"), title);
    const wanted = footerLinksWanted(links as WebsiteFooter["services"]);
    const ul = col.querySelector(".bc-footer-links");
    if (!wanted.length || !ul) return;
    ul.replaceChildren(...wanted.map(l => {
      const li = doc.createElement("li"); const a = doc.createElement("a");
      a.textContent = String(l.text).trim(); a.setAttribute("href", "#"); link(a, l.link);
      li.appendChild(a); return li;
    }));
  });
  if (contact) {
    set(contact.querySelector(".bc-footer-heading"), s.contact_title);
    const lines = contact.querySelectorAll(".bc-footer-contact-item");
    const phone = ok(s.phone);
    const phoneLink = lines[0]?.querySelector("a");
    if (phone && phoneLink) {
      phoneLink.setAttribute("href", `tel:${phone.replace(/\D/g, "")}`);
      set(phoneLink.querySelector("strong") ?? phoneLink, phone);
    }
    if (ok(s.phone_label) && lines[0]?.firstChild?.nodeType === 3) lines[0].firstChild.textContent = `${ok(s.phone_label)!.replace(/:$/, "")}: `;
    if (ok(s.hq_text)) set(lines[2], [ok(s.hq_label)?.replace(/:$/, ""), ok(s.hq_text)].filter(Boolean).join(": "));
    if (ok(s.hours_text) && lines[2]) {
      const p = doc.createElement("p");
      p.className = "bc-footer-contact-item";
      p.textContent = `${(ok(s.hours_label) ?? "Hours").replace(/:$/, "")}: ${ok(s.hours_text)}`;
      lines[2].after(p);
    }
    set(lines[3], s.emergency_text);
  }
  const bottom = footer.querySelectorAll(".bc-footer-bottom > div");
  set(bottom[0], s.copyright); set(bottom[1], s.reference);
}

// ---------- About page ----------
const aboutBullets = (doc: Document) => Array.from(doc.querySelectorAll(".about-profile-section .emoji-bullet-list li"));
export function readAboutUs(doc: Document): WebsiteAboutUs {
  const hero = doc.querySelector(".subpage-hero");
  const story = doc.querySelector(".about-profile-section");
  return {
    enabled: true, hero_badge: txt(hero, ".badge"), hero_title: txt(hero, "h1"), hero_intro: txt(hero, "h1 + p"),
    story_badge: txt(story, ".badge"), story_title: txt(story, "h2"), story_p1: txt(story, "h2 + p"), story_p2: "",
    story_bullets: aboutBullets(doc).map(li => {
      const label = clean(li.querySelector("strong")?.textContent);
      return { label: label.replace(/:$/, ""), text: clean(li.textContent).slice(label.length).trim(), icon: "" };
    }),
    card_title: "", card_items: [], pledges_badge: "", pledges_title: "", pledges_subtitle: "", pledges: [],
  };
}
function applyAboutUs(doc: Document, a?: WebsiteAboutUs | null) {
  const story = doc.querySelector(".about-profile-section");
  if (!a || typeof a !== "object" || !story) return;
  const hero = doc.querySelector(".subpage-hero");
  set(hero?.querySelector(".badge"), a.hero_badge); set(hero?.querySelector("h1"), a.hero_title); set(hero?.querySelector("h1 + p"), a.hero_intro);
  set(story.querySelector(".badge"), a.story_badge); set(story.querySelector("h2"), a.story_title); set(story.querySelector("h2 + p"), a.story_p1);
  const rows = aboutBullets(doc);
  const list = rows[0]?.parentElement;
  (a.story_bullets || []).forEach((b, i) => {
    const label = ok(b?.label); const text = ok(b?.text);
    if (!label && !text) return;
    let li = rows[i];
    if (!li) {
      const model = rows[rows.length - 1];
      if (!model || !list) return;
      li = model.cloneNode(true) as Element; list.appendChild(li);
    }
    const now = clean(li.querySelector("strong")?.textContent);
    const rest = clean(li.textContent).slice(now.length).trim();
    const icon = li.querySelector(".bullet-emoji");
    li.textContent = "";
    if (icon) { iconImage(doc, icon, b?.icon, 16); li.append(icon, doc.createTextNode(" ")); }
    const strong = doc.createElement("strong");
    strong.textContent = `${(label ?? now).replace(/:$/, "")}:`;
    li.append(strong, doc.createTextNode(" " + (text ?? rest)));
  });
}

// ---------- Everything together ----------
export interface BestComfortDefaults {
  top_bar: WebsiteTopBar; hero: WebsiteHero; trust_bar: WebsiteTrustBar; core_services: WebsiteCoreServices;
  service_directory: WebsiteServiceDirectory; service_guides: WebsiteServiceGuides; flagship: WebsiteFlagship;
  faq: WebsiteFaq; footer: WebsiteFooter; about_us: WebsiteAboutUs; services_page: WebsiteServicesPage;
}
/** The template's own text for every section, so the Page Builder editors start from the real website. */
export function readBestComfortDefaults(pages: { index: string; about: string; services: string }): BestComfortDefaults {
  const home = parse(pages.index);
  return {
    top_bar: readTopBar(home), hero: readHero(home), trust_bar: readTrustBar(home), core_services: readCoreServices(home),
    service_directory: readServiceDirectory(home), service_guides: readServiceGuides(home), flagship: readFlagship(home),
    faq: readFaq(home), footer: readFooter(home), about_us: readAboutUs(parse(pages.about)),
    services_page: readServicesPage(pages.services, BEST_COMFORT_SERVICES_SECTIONS),
  };
}

const hasSettings = (v: unknown) => Boolean(v && typeof v === "object" && Object.keys(v as object).length);

/** Applies every saved Page Builder section to one Best Comfort page. Sections a page does not have are skipped. */
export function applyBestComfortSettings(html: string, cfg: BestComfortSettings | null | undefined): string {
  if (!cfg || typeof DOMParser === "undefined") return html;
  const { services_page, ...sections } = cfg;
  let out = html;
  if (Object.values(sections).some(hasSettings)) {
    const doc = parse(html);
    applyTopBar(doc, cfg.top_bar); applyHero(doc, cfg.hero); applyTrustBar(doc, cfg.trust_bar);
    applyCoreServices(doc, cfg.core_services); applyServiceDirectory(doc, cfg.service_directory);
    applyServiceGuides(doc, cfg.service_guides); applyFlagship(doc, cfg.flagship); applyFaq(doc, cfg.faq);
    applyAboutUs(doc, cfg.about_us); applyFooter(doc, cfg.footer);
    const phone = ok(cfg.top_bar?.phone);
    if (phone && cfg.top_bar?.enabled !== false) replacePhone(doc, phone);
    out = "<!DOCTYPE html>\n" + doc.documentElement.outerHTML;
  }
  return hasSettings(services_page) ? applyServicesPage(out, services_page, BEST_COMFORT_SERVICES_SECTIONS, SERVICES_GUARD) : out;
}
