/**
 * Mass pages (service x county x city) on the uploaded template websites
 * (Blue Flame, Best Comfort). The page is written into the template's own
 * header/footer shell so it looks like the rest of that website, and uses the
 * same rules, addresses and saved campaign content as the React company sites.
 */
import {
  MASS_SERVICES, MassCountyGroup, MassService, MassPageRef, MassTextBlock, CityRow,
  buildCountyGroups, chooseCityMeta, cityLookup, defaultMassOverrides, defaultMassTextBlocks,
  enabledServices, locationLabel, massCampaignTemplate, massPagePath, massTemplatePath,
  mergeMassContentRows, mergeMassOverrides, resolveMassPage, serviceBrands, MassContentRow, activeMassPages,
} from "./massPages";
import { isBlueFlameHost } from "./blueFlameWebsite";
import { BEST_COMFORT_SETTINGS_SLUG, BEST_COMFORT_SLUG, isBestComfortHost } from "./bestComfortWebsite";
import { isPozitiveHost, POZITIVE_SLUG } from "./pozitiveWebsite";

export type MassSkin = "blueflame" | "bestcomfort" | "pozitive";

export interface TemplateMassSite {
  skin: MassSkin;
  /** Companies whose service areas, brands and campaigns build the pages, in order of preference. */
  slugs: string[];
  /** Website name used on the Service Areas page. */
  name: string;
  /** Template page whose header and footer wrap the mass page. */
  shell: string;
}

export const MASS_INDEX_PATH = "/mass-pages";
/** Where the settings step leaves room for the mass page body. */
export const MASS_BODY_SLOT = "<!--mass-page-body-->";

/** True for an address that could be a mass page: "/mass-pages" or "/Service-County-CitySTZIP". */
export const isMassCandidatePath = (pathname: string): boolean => {
  const raw = pathname.replace(/^\//, "").replace(/\/$/, "");
  if (!raw || raw.includes("/") || raw.includes(".")) return false;
  return raw === "mass-pages" || raw.split("-").filter(Boolean).length >= 3;
};

/** The template website (if any) that should try to show a mass page at this address. */
export const templateMassSite = (hostname: string, pathname: string): TemplateMassSite | null => {
  if (!isMassCandidatePath(pathname)) return null;
  if (isBlueFlameHost(hostname)) return { skin: "blueflame", slugs: ["blueflameheatingcooling"], name: "Blue Flame Heating and Cooling", shell: "/blueflame-site/about.html" };
  if (isBestComfortHost(hostname)) return { skin: "bestcomfort", slugs: [BEST_COMFORT_SLUG, BEST_COMFORT_SETTINGS_SLUG], name: "Best Comfort Heating & Cooling", shell: "/bestcomfort-site/about.html" };
  if (isPozitiveHost(hostname)) return { skin: "pozitive", slugs: [POZITIVE_SLUG], name: "Pozitive Heating and Cooling", shell: "/pozitive-site/pages/about.html" };
  return null;
};

const esc = (v: unknown) =>
  String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Only real web addresses are allowed as image sources. */
const safeUrl = (v: unknown): string | null => {
  const s = typeof v === "string" ? v.trim() : "";
  return /^(https?:\/\/|\/(?!\/))/i.test(s) ? s : null;
};

const SKIN_STYLE: Record<MassSkin, string> = {
  pozitive: ".mass-page{--m-text:var(--color-charcoal);--m-muted:var(--color-muted);--m-card:#fff;--m-border:var(--color-border);--m-accent:var(--color-red);--m-link:var(--color-blue)}",
  blueflame:
    ".mass-page{--m-text:#fff;--m-muted:var(--text-light);--m-card:rgba(255,255,255,.04);--m-border:rgba(255,255,255,.14);--m-accent:var(--electric-salmon);--m-link:var(--rich-blue-electric)}",
  bestcomfort:
    ".mass-page{--m-text:var(--bc-text-dark);--m-muted:var(--bc-text-muted);--m-card:#fff;--m-border:var(--bc-border);--m-accent:var(--bc-coral);--m-link:var(--bc-blue)}",
};

const BASE_STYLE = `
.mass-page{color:var(--m-muted);line-height:1.7}
.mass-page>*+*{margin-top:48px}
.mass-page h1,.mass-page h2{color:var(--m-text);font-weight:800;line-height:1.25;margin:0 0 14px}
.mass-page h1{font-size:2.2rem}.mass-page h2{font-size:1.7rem}
.mass-page h3{color:var(--m-text);font-size:1.1rem;font-weight:700;margin:0 0 8px}
.mass-page p{margin:0}
.mass-page a{color:var(--m-link)}
.mass-crumbs{font-size:.88rem}
.mass-bullets{list-style:none;margin:0;padding:0;display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(260px,1fr))}
.mass-bullets li{position:relative;padding:14px 16px 14px 42px;border:1px solid var(--m-border);border-radius:12px;background:var(--m-card);color:var(--m-text);font-weight:600}
.mass-bullets li::before{content:"\\2713";position:absolute;left:16px;top:13px;color:var(--m-accent);font-weight:800}
.mass-chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}
.mass-chips span{padding:6px 14px;border:1px solid var(--m-border);border-radius:999px;background:var(--m-card);color:var(--m-text);font-size:.9rem;font-weight:600}
.mass-note{margin-top:12px!important;font-size:.9rem}
.mass-cards{display:grid;gap:18px;grid-template-columns:repeat(auto-fit,minmax(260px,1fr))}
.mass-card{padding:22px;border:1px solid var(--m-border);border-radius:14px;background:var(--m-card)}
.mass-images{display:grid;gap:18px;grid-template-columns:repeat(auto-fit,minmax(240px,1fr))}
.mass-images figure{margin:0;border:1px solid var(--m-border);border-radius:14px;overflow:hidden;background:var(--m-card)}
.mass-images img{display:block;width:100%;height:220px;object-fit:cover}
.mass-images figcaption{padding:10px 14px;font-size:.9rem}
.mass-cta{padding:32px;border:1px solid var(--m-accent);border-radius:16px;background:var(--m-card);text-align:center}
.mass-cta-actions{display:flex;flex-wrap:wrap;gap:12px;justify-content:center;margin-top:20px}
.mass-cta-actions a{display:inline-block;padding:12px 26px;border-radius:999px;font-weight:700;text-decoration:none;border:2px solid var(--m-accent)}
.mass-cta-actions a.mass-primary{background:var(--m-accent);color:#fff}
.mass-cta-actions a.mass-secondary{color:var(--m-text)}
.mass-links{list-style:none;margin:0;padding:0;display:grid;gap:6px 18px;grid-template-columns:repeat(auto-fill,minmax(210px,1fr))}
.mass-links a{text-decoration:none;font-size:.95rem}
.mass-links a:hover{text-decoration:underline}
.mass-tree details{border:1px solid var(--m-border);border-radius:12px;background:var(--m-card);margin-top:10px}
.mass-tree details details{border:0;border-top:1px solid var(--m-border);border-radius:0;background:none;margin:0}
.mass-tree summary{cursor:pointer;padding:14px 18px;color:var(--m-text);font-weight:700}
.mass-tree details details summary{padding:10px 18px 10px 34px;font-weight:600;color:var(--m-link)}
.mass-tree .mass-links{padding:4px 18px 16px 34px}
@media(max-width:600px){.mass-page h1{font-size:1.7rem}.mass-page h2{font-size:1.35rem}.mass-cta{padding:22px}}
`;

const heroHtml = (skin: MassSkin, kicker: string, title: string, subtitle: string) =>
  skin === "pozitive" ? `<section class="masthead"><div class="container"><p>${esc(kicker)}</p><h1 class="masthead__title">${esc(title)}</h1><p>${esc(subtitle)}</p></div></section>` : skin === "blueflame"
    ? `<section class="page-hero"><div class="container page-hero-inner">${kicker ? `<div class="badge-pill badge-salmon">${esc(kicker)}</div>` : ""}<h1>${esc(title)}</h1>${subtitle ? `<p>${esc(subtitle)}</p>` : ""}</div></section>`
    : `<section class="subpage-hero"><div class="container">${kicker ? `<span class="badge badge-gradient">${esc(kicker)}</span>` : ""}<h1>${esc(title)}</h1>${subtitle ? `<p>${esc(subtitle)}</p>` : ""}</div></section>`;

const wrapMain = (skin: MassSkin, inner: string) =>
  skin === "blueflame"
    ? `<main class="section section-navy"><div class="container mass-page">${inner}</div></main>`
    : `<section class="section"><div class="container mass-page">${inner}</div></section>`;

type MassCompany = Record<string, unknown> & { id?: string; slug?: string; name: string; company_phone?: string | null };

export interface MassDocumentParts { title: string; description: string; body: string }

/** One service + city page, in the campaign's section order and with its saved content. */
export const massPageParts = (
  skin: MassSkin,
  company: MassCompany,
  page: MassPageRef,
  groups: MassCountyGroup[],
  saved: { blocks: MassTextBlock[] | null; overrides: Parameters<typeof mergeMassOverrides>[1] },
  activePaths: ReadonlySet<string> = new Set(),
): MassDocumentParts => {
  const { service, location, visitType, locationType, serviceType } = page;
  const opts = { visitType, locationType, serviceType };
  const content = mergeMassOverrides(defaultMassOverrides(company, service, location, opts), saved.overrides);
  const on = content.sections;
  const blocks = saved.blocks ?? defaultMassTextBlocks(company, service, location, opts);
  const brands = serviceBrands(service, company);
  const phone = typeof company.company_phone === "string" ? company.company_phone.trim() : "";
  const tel = phone.replace(/[^\d+]/g, "");
  const images = content.images.map((i) => ({ ...i, url: safeUrl(i.url) })).filter((i) => i.url);
  const county = groups.find((g) => g.county === location.county && g.state === location.state);
  const nearby = (county?.locations || []).filter((l) => l.city !== location.city && activePaths.has(massPagePath(service, l, opts)));

  const built: Record<string, string> = {
    intro: on.intro === false ? "" : `<section><${on.hero === false ? "h1" : "h2"}>${esc(content.heading)}</${on.hero === false ? "h1" : "h2"}><p>${esc(content.intro)}</p></section>`,
    bullets: on.bullets === false || !content.bullets.length ? "" : `<section><ul class="mass-bullets">${content.bullets.map((b) => `<li>${esc(b)}</li>`).join("")}</ul></section>`,
    brands: on.brands === false || !brands.length ? "" : `<section><h2>${esc(content.brandsHeading)}</h2><div class="mass-chips">${brands.map((b) => `<span>${esc(b)}</span>`).join("")}</div><p class="mass-note">${brands.length} ${esc(content.brandsNote)}</p></section>`,
    blocks: on.blocks === false || !blocks.length ? "" : `<section class="mass-cards">${blocks.map((b) => `<article class="mass-card"><h3>${esc(b.heading)}</h3><p>${esc(b.body)}</p></article>`).join("")}</section>`,
    images: on.images === false || !images.length ? "" : `<section class="mass-images">${images.map((i) => `<figure><img src="${esc(i.url)}" alt="${esc(i.alt)}" loading="lazy">${i.caption ? `<figcaption>${esc(i.caption)}</figcaption>` : ""}</figure>`).join("")}</section>`,
    cta: on.cta === false ? "" : `<section class="mass-cta"><h2>${esc(content.ctaHeading)}</h2><p>${esc(content.ctaBody)}</p><div class="mass-cta-actions"><a class="mass-primary" href="/contact.html">${esc(content.ctaButton)}</a>${tel ? `<a class="mass-secondary" href="tel:${esc(tel)}">Call ${esc(phone)}</a>` : ""}</div></section>`,
  };
  const order = massCampaignTemplate(content.template).order.filter((k) => k !== "hero" && k !== "homeBody");
  const crumbs = `<p class="mass-crumbs"><a href="/">Home</a> &rsaquo; <a href="${MASS_INDEX_PATH}">Service Areas</a> &rsaquo; ${esc(service.label)} &rsaquo; ${esc(locationLabel(location))}</p>`;
  const more = nearby.length
    ? `<section><h2>${esc(service.label)} across ${esc(location.county)}</h2><ul class="mass-links">${nearby.map((l) => `<li><a href="${esc(massPagePath(service, l, opts))}">${esc(locationLabel(l))}</a></li>`).join("")}</ul></section>`
    : "";
  const hero = on.hero === false ? "" : heroHtml(skin, content.heroKicker, content.heroTitle, content.heroSubtitle);
  return {
    title: content.metaTitle,
    description: content.metaDescription,
    body: hero + wrapMain(skin, crumbs + order.map((k) => built[k] || "").join("") + more),
  };
};

/** The "Service Areas" page: service -> county -> city links to every mass page. */
export const massIndexParts = (skin: MassSkin, company: MassCompany, groups: MassCountyGroup[], pages: ReturnType<typeof activeMassPages> = []): MassDocumentParts => {
  const unique = [...new Map(pages.map((p) => [p.path, p])).values()];
  const services = [...new Set(unique.map((p) => p.page.service.label))];
  const counties = new Set(unique.map((p) => `${p.page.location.county}|${p.page.location.state}`));
  const tree = services.map((label, i) => {
    const entries = unique.filter((p) => p.page.service.label === label);
    return `<details${i === 0 ? " open" : ""}><summary>${esc(label)}</summary>${groups.map((g) => {
      const links = entries.filter((p) => p.page.location.county === g.county && p.page.location.state === g.state);
      return links.length ? `<details><summary>${esc(g.county)} (${links.length})</summary><ul class="mass-links">${links.map(({ path, page }) =>
        `<li><a href="${esc(path)}">${esc(locationLabel(page.location))}${page.locationType || page.visitType || page.serviceType ? ` — ${esc([page.locationType, page.visitType, page.serviceType].filter(Boolean).join(" / "))}` : ""}</a></li>`).join("")}</ul></details>` : "";
    }).join("")}</details>`;
  }).join("");
  const inner = unique.length
    ? `<section><h2>Find your service and city</h2><p>${unique.length.toLocaleString("en-US")} active ${unique.length === 1 ? "page" : "pages"} across ${counties.size} ${counties.size === 1 ? "county" : "counties"} — pick a service, then a county, then your city.</p><div class="mass-tree">${tree}</div></section>`
    : `<section><p>No active campaign pages are available for ${esc(company.name)} yet.</p></section>`;
  return {
    title: `Service Areas | ${company.name}`.slice(0, 60),
    description: `Cities and counties where ${company.name} provides heating and cooling service, repair and installation.`.slice(0, 158),
    body: heroHtml(skin, "Service Areas", `Cities ${company.name} Serves`, "Heating and cooling service, repair and installation close to home.") + wrapMain(skin, inner),
  };
};

/**
 * Turn a template page into the mass page shell: its own content is replaced
 * by a slot, the title/description are set and no menu item is highlighted.
 */
export const massShell = (skin: MassSkin, shellHtml: string, parts: Pick<MassDocumentParts, "title" | "description">, canonical: string): string | null => {
  const range = skin === "blueflame"
    ? /<section class="page-hero">[\s\S]*<\/main>/
    : skin === "pozitive" ? /(<main id="main-content">)[\s\S]*?<\/main>/ : /<section class="subpage-hero">[\s\S]*?(?=<footer class="bc-footer">)/;
  if (!range.test(shellHtml)) return null;
  const head = `<link rel="canonical" href="${esc(canonical)}">\n<style>${SKIN_STYLE[skin]}${BASE_STYLE}</style>\n</head>`;
  return shellHtml
    .replace(range, () => skin === "pozitive" ? `<main id="main-content">${MASS_BODY_SLOT}</main>` : MASS_BODY_SLOT + "\n")
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(parts.title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/, (_m, a, b) => a + esc(parts.description) + b)
    .replace(/class="((?:bc-)?nav-link) active"/g, 'class="$1"')
    .replace(/(<a href="about\.html") class="active"/g, "$1")
    .replace("</head>", () => head);
};

/** Put the mass page body into the shell once the website settings have been applied. */
export const fillMassShell = (html: string, body: string): string => html.replace(MASS_BODY_SLOT, () => body);

/** Link the mass pages from both website menus and the footer. */
export const addCitiesLink = (html: string, skin: MassSkin): string => {
  if (typeof DOMParser === "undefined") return html;
  const doc = new DOMParser().parseFromString(html, "text/html");
  const menus = doc.querySelectorAll(skin === "blueflame"
    ? "header .nav-menu, .mobile-menu-list"
    : "header .bc-nav-menu, .bc-drawer-links");
  menus.forEach((menu) => {
    if (menu.querySelector(`a[href="${MASS_INDEX_PATH}"]`)) return;
    const link = doc.createElement("a");
    link.href = MASS_INDEX_PATH;
    link.textContent = "Mass Pages";
    if (skin === "blueflame") link.className = "nav-link";
    else if (menu.matches(".bc-nav-menu")) link.className = "bc-nav-link";
    if (window.location.pathname.replace(/\/$/, "") === MASS_INDEX_PATH) {
      link.classList.add("active");
      link.setAttribute("aria-current", "page");
    }
    const contact = menu.querySelector('a[href="contact.html"]');
    menu.insertBefore(link, contact);
  });
  const footer = doc.querySelector(skin === "blueflame" ? "footer.site-footer" : "footer.bc-footer");
  if (footer && !footer.querySelector(`a[href="${MASS_INDEX_PATH}"]`) && skin === "blueflame") {
    const box = footer.querySelectorAll(".footer-col")[1]?.querySelector(".footer-links");
    if (box) {
      const a = doc.createElement("a");
      a.setAttribute("href", MASS_INDEX_PATH);
      a.innerHTML = '<svg class="svg-icon"><use href="#icon-map-pin"></use></svg> Cities We Serve';
      box.appendChild(a);
    }
  } else if (footer && !footer.querySelector(`a[href="${MASS_INDEX_PATH}"]`)) {
    const list = footer.querySelectorAll("ul.bc-footer-links")[1];
    if (list) {
      const li = doc.createElement("li");
      li.innerHTML = `<a href="${MASS_INDEX_PATH}">Cities We Serve</a>`;
      list.appendChild(li);
    }
  }
  return "<!DOCTYPE html>\n" + doc.documentElement.outerHTML;
};

const COMPANY_COLUMNS = ["id", "slug", "name", "company_phone", "service_areas", ...new Set(MASS_SERVICES.flatMap((s) => s.brandFields))].join(",");

export interface MassApi { url: string; key: string }

const quoted = (list: string[]) => `(${list.map((v) => `"${v.replace(/"/g, '\\"')}"`).join(",")})`;

/** One list of counties and cities for a website that several offices share (each city once). */
export const mergeCountyGroups = (lists: MassCountyGroup[][]): MassCountyGroup[] => {
  const out = new Map<string, MassCountyGroup>();
  lists.flat().forEach((g) => {
    const key = `${g.county}|${g.state}`.toLowerCase();
    const group = out.get(key) || { county: g.county, state: g.state, locations: [] };
    g.locations.forEach((l) => {
      if (!group.locations.some((x) => x.city.toLowerCase() === l.city.toLowerCase() && x.zip === l.zip)) group.locations.push(l);
    });
    out.set(key, group);
  });
  const merged = Array.from(out.values());
  merged.forEach((g) => g.locations.sort((a, b) => a.city.localeCompare(b.city)));
  return merged.sort((a, b) => a.county.localeCompare(b.county));
};

export interface MassOfficeMatch<T> { office: T; blocked: boolean; hasContent: boolean }

/**
 * When several offices serve the same city, the page comes from the first
 * office with a live saved campaign for it, otherwise the first office whose
 * page is not suspended. Null when every office has it suspended.
 */
export const pickMassOffice = <T,>(matches: MassOfficeMatch<T>[]): T | null => {
  const live = matches.filter((m) => !m.blocked);
  return (live.find((m) => m.hasContent) || live[0])?.office ?? null;
};

/**
 * Build the mass page for this address, or null when the address is not a
 * mass page of this website (the caller then shows what it showed before).
 */
export async function loadTemplateMassPage(
  site: TemplateMassSite,
  pathname: string,
  search: string,
  origin: string,
  api: MassApi,
): Promise<{ shell: string; body: string; path: string } | null> {
  const get = async (q: string) => {
    const r = await fetch(`${api.url}/rest/v1/${q}`, { headers: { apikey: api.key, Authorization: `Bearer ${api.key}` } });
    if (!r.ok) throw new Error(`mass page lookup failed (${r.status})`);
    return r.json();
  };
  try {
    const [shellHtml, found] = await Promise.all([
      fetch(site.shell).then((r) => (r.ok ? r.text() : Promise.reject(new Error("template page missing")))),
      get(`companies?slug=in.${encodeURIComponent(quoted(site.slugs))}&is_active=eq.true&select=${COMPANY_COLUMNS}`),
    ]);
    const companies = site.slugs.map((slug) => (found as MassCompany[]).find((c) => c.slug === slug)).filter(Boolean) as MassCompany[];
    if (!companies.length) return null;

    const lookups = companies.map((c) => cityLookup(c.service_areas));
    const names = Array.from(new Set(lookups.flatMap((l) => l.names)));
    const states = Array.from(new Set(lookups.flatMap((l) => l.states)));
    const rows: CityRow[] = [];
    for (let i = 0; i < names.length && states.length; i += 80) {
      rows.push(...(await get(`cities?select=name,county,state_code,zip_codes&name=in.${encodeURIComponent(quoted(names.slice(i, i + 80)))}&state_code=in.${encodeURIComponent(quoted(states))}`)));
    }
    const meta = chooseCityMeta(rows);
    const offices = companies.map((company) => ({ company, groups: buildCountyGroups(company.service_areas as string[], meta) }));
    const allGroups = mergeCountyGroups(offices.map((o) => o.groups));
    const content: Array<MassContentRow & { company_id: string }> = [];
    for (let offset = 0; ; ) {
      const batch = await get(`mass_page_content?company_id=in.${encodeURIComponent(quoted(companies.map((c) => String(c.id))))}&select=company_id,page_path,blocks,overrides,status&order=company_id.asc,page_path.asc&offset=${offset}&limit=500`);
      if (!batch.length) break;
      content.push(...batch);
      offset += batch.length;
    }
    const published = offices.flatMap((o) => activeMassPages(content.filter((r) => r.company_id === o.company.id), o.company, o.groups));
    const activePaths = new Set(published.map((p) => p.path));

    const slug = pathname.replace(/^\//, "").replace(/\/$/, "");
    let parts: MassDocumentParts | null = null;
    let path = MASS_INDEX_PATH;
    if (slug !== "mass-pages") {
      const resolved = offices
        .map((o) => ({ ...o, page: resolveMassPage(slug, o.company, o.groups) }))
        .filter((o): o is typeof o & { page: MassPageRef } => !!o.page);
      if (!resolved.length) return null;
      const { page } = resolved[0];
      const opts = { visitType: page.visitType, locationType: page.locationType, serviceType: page.serviceType };
      const pagePath = `/${slug}`;
      const templatePath = massTemplatePath(page.service, opts);
      const matches = resolved.map((o) => {
        const saved = mergeMassContentRows(content.filter((r) => r.company_id === o.company.id), pagePath, templatePath);
        return { office: { ...o, saved }, blocked: saved.blocked, hasContent: !!(saved.overrides || saved.blocks) };
      });
      // A suspended or deleted campaign is not shown; visitors get the list of live pages instead.
      const chosen = pickMassOffice(matches);
      if (chosen) {
        parts = massPageParts(site.skin, chosen.company, chosen.page, allGroups, chosen.saved, activePaths);
        path = pagePath;
      }
    }
    if (!parts) {
      parts = massIndexParts(site.skin, { ...companies[0], name: site.name }, allGroups, published);
    }
    const shell = massShell(site.skin, shellHtml, parts, origin + path);
    return shell ? { shell, body: parts.body, path } : null;
  } catch (e) {
    console.error(e);
    return null;
  }
}
