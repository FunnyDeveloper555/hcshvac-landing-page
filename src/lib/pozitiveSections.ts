/** Read and apply Page Builder content without changing Pozitive's uploaded layout or scripts. */
import type { BestComfortDefaults, BestComfortSettings } from './bestComfortSections';
import type { WebsiteAirQuality, WebsiteFinancing } from './blueFlameWebsite';
import { applyServicesPage, readServicesPage, type ServicesSectionDef } from './blueFlameServicesPage';

export interface PozitiveSettings extends BestComfortSettings { financing?: WebsiteFinancing; air_quality?: WebsiteAirQuality }
export interface PozitiveDefaults extends BestComfortDefaults { financing: WebsiteFinancing; air_quality: WebsiteAirQuality }
export const POZITIVE_SETTING_COLUMNS = 'top_bar,hero,trust_bar,core_services,service_directory,service_guides,flagship,faq,footer,about_us,financing,air_quality,services_page';
const clean = (v: unknown): string => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '';
const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html');
const txt = (root: ParentNode, selector: string) => clean(root.querySelector(selector)?.textContent);
const arr = <T>(v: T[] | undefined): T[] => Array.isArray(v) ? v : [];
/** Never put editable values in HTML, and reject executable link/image schemes. */
export function pozitiveContentUrl(value: unknown): string | null {
  const v = clean(value);
  return v && !/[\u0000-\u0020]/.test(v) && !v.startsWith('//') && (/^(https?:|tel:|mailto:)/i.test(v) || !/^[a-z][a-z\d+.-]*:/i.test(v)) ? (/^(https?:|tel:|mailto:|\/|#|\?)/i.test(v) ? v : `/${v}`) : null;
}
function text(root: ParentNode, selector: string, value: unknown) {
  const v = clean(value), el = root.querySelector(selector);
  if (!v || !el) return;
  const icons = Array.from(el.children).filter(c => c.tagName.toLowerCase() === 'svg');
  el.replaceChildren(...icons, el.ownerDocument.createTextNode(v));
}
function link(root: ParentNode, selector: string, value: unknown, attribute = 'href') {
  const v = pozitiveContentUrl(value); if (v) root.querySelector(selector)?.setAttribute(attribute, v);
}
function icon(root: ParentNode, selector: string, value: unknown) {
  const v = pozitiveContentUrl(value), el = root.querySelector(selector);
  if (!v || !el) return;
  const img = el.ownerDocument.createElement('img'); img.src = v; img.alt = ''; img.width = 22; img.height = 22;
  el.replaceChildren(img);
}
function section(doc: Document, selector: string, cfg: object | null | undefined) {
  const root = doc.querySelector(selector);
  if (!root || !cfg || !Object.keys(cfg).length) return null;
  if ((cfg as {enabled?: boolean}).enabled === false) { root.remove(); return null; }
  return root;
}

function extra(root: Element, selector: string, className: string, value: unknown, tag = 'p') {
  if (!clean(value)) return;
  if (!root.querySelector(selector)) {const el=root.ownerDocument.createElement(tag);el.className=className;root.append(el);}
  text(root,selector,value);
}
function fields(root: ParentNode, cfg: object, map: Record<string, string>) {
  for (const [key, selector] of Object.entries(map)) text(root, selector, (cfg as Record<string, unknown>)[key]);
}
function readFields(root: ParentNode, map: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(map).map(([key, selector]) => [key, txt(root, selector)]));
}
function bullets(root: ParentNode, selector: string, values?: string[]) {
  if (!Array.isArray(values)) return;
  const list = root.querySelector(selector); if (!list) return;
  const sample = list.querySelector('li');
  list.replaceChildren(...values.filter(v => clean(v)).map(value => {
    const li = sample?.cloneNode(true) as HTMLElement || list.ownerDocument.createElement('li');
    if (li.querySelector('span')) text(li, 'span', value); else li.textContent = value;
    return li;
  }));
}
const heroMap = { badge: '.live-pill > span:last-child', lead: '.hero-impact__lead', cta1_text: '.hero-impact__actions a:first-child > span', cta2_text: '.hero-impact__actions a:nth-child(2) > span' };
const heading = { badge: '.eyebrow-tag', title: '.section-heading', subtitle: '.section-lead' };
const aboutMap = { hero_badge: '.masthead .eyebrow-tag', hero_title: '.masthead__title', hero_intro: '.masthead__lead', story_badge: '#our-story .eyebrow-tag', story_title: '#story-heading', story_p1: '.story-editorial__body > p:first-of-type', story_p2: '.story-editorial__body > p:nth-of-type(2)', card_title: '.story-editorial__aside-title', pledges_badge: '#qualifications .eyebrow-tag', pledges_title: '#qualifications-heading', pledges_subtitle: '#qualifications .section-lead' };
const flagshipMap = { badge: '.eyebrow-tag', title: '.section-heading', intro: '.section-lead', button_text: '.page-header__cta a:first-child', caption: '.pb-caption', preview_label: '.pb-preview-label', efficiency: '.pb-efficiency' };
const financeMap = { hero_badge: '.masthead .eyebrow-tag', hero_title: '.masthead__title', hero_intro: '.masthead__lead', hero_button1: '.masthead__actions a:first-child', hero_button2: '.masthead__actions a:nth-child(2)', plans_badge: '#plan-options .eyebrow-tag', plans_title: '#paths-heading', plans_subtitle: '#plan-options .section-lead', steps_badge: '#approval-steps .eyebrow-tag', steps_title: '#steps-heading', steps_subtitle: '#approval-steps .section-lead', form_badge: '[aria-labelledby="fin-cta-heading"] .eyebrow-tag', form_title: '#fin-cta-heading', form_subtitle: '[aria-labelledby="fin-cta-heading"] .brand-callout__text', form_button: '[aria-labelledby="fin-cta-heading"] .brand-callout__actions a:first-child', faq_badge: '#financing-faq .eyebrow-tag', faq_title: '#financing-faq .section-heading' };
const airMap = { hero_badge: '.service-story__num', hero_title: '.service-story__title', hero_intro: '.service-story__lead', hero_button1: '.service-story__actions a:first-child', hero_button2: '.service-story__actions a:nth-child(2)', pillars_badge: '.pb-air-pillars .eyebrow-tag', pillars_title: '.pb-air-pillars .section-heading', pillars_subtitle: '.pb-air-pillars .section-lead', audit_badge: '.offer-campaign__code', audit_title: '#featured-promo-heading', audit_text: '.offer-campaign__text', audit_form_title: '.offer-campaign__terms', audit_form_button: '.offer-campaign__meta a:first-of-type' };
const serviceIds = ['new-installation', 'upgrade-replacement', 'repair-service', 'preventive-maintenance', 'service-agreements', 'extended-warranties', 'indoor-air-quality', 'sheet-metal-fabrication'];
export const POZITIVE_SERVICES_SECTIONS: ServicesSectionDef[] = [
  { key: 'page-heading', title: 'Page Heading', selector: 'main .masthead', hero: true, head: { badge: '.live-pill > span:last-child', title: 'h1', subtitle: '.masthead__lead' } },
  ...serviceIds.map((id, i) => ({ key: id, title: ['New Installation', 'Upgrade & Replacement', '24/7 Repair', 'Preventive Maintenance', 'Service Agreements', 'Extended Warranties', 'Indoor Air Quality', 'Sheet Metal Fabrication'][i], selector: `#${id}`, hero: true, head: { badge: '.service-story__num', title: '.service-story__title', subtitle: '.service-story__lead' }, cardSelector: ':scope', fields: [], bullets: '.card__bullets li' })),
];

/** Original template text, not another company's sample content. */
export function readPozitiveDefaults(pages: {index: string; about: string; services: string; support: string; glossary: string; financing: string; offers: string}): PozitiveDefaults {
  const home = parse(pages.index), about = parse(pages.about), services = parse(pages.services), support = parse(pages.support), glossary = parse(pages.glossary), finance = parse(pages.financing), offers = parse(pages.offers);
  const h = home.querySelector('.hero-impact__title')!.cloneNode(true) as HTMLElement;
  h.querySelector('.hero-impact__highlight')?.remove();
  const rows = (root: ParentNode, selector: string) => Array.from(root.querySelectorAll(selector));
  const footerLinks = (n: number) => rows(home, `.site-footer__intents > div:nth-child(${n}) a`).map(a => ({text: clean(a.textContent), link: a.getAttribute('href') || ''}));
  return {
    top_bar: {enabled: true, emergency_text: txt(home, '.announcement-bar__left > span:first-of-type'), service_area_text: txt(home, '.announcement-bar__meta'), urgent_label: txt(home, '.announcement-bar__meta:last-child'), phone: txt(home, '.announcement-bar__phone')},
    hero: {...readFields(home, heroMap), headline: clean(h.textContent), highlight: txt(home, '.hero-impact__highlight'), cta1_link: home.querySelector('.hero-impact__actions a')?.getAttribute('href') || '', cta2_link: home.querySelector('.hero-impact__actions a:nth-child(2)')?.getAttribute('href') || '', stats: rows(home, '.hero-proof-list__item').map(el => ({value: txt(el, 'strong'), label: txt(el, '.hero-proof-list__ext')}))},
    trust_bar: {enabled: true, items: rows(home, '.action-tile').map(el => ({title: txt(el, 'h2'), text: txt(el, '.action-tile__desc')}))},
    core_services: {enabled: true, ...readFields(home.querySelector('[aria-labelledby="worlds-heading"]')!, heading), cards: rows(home, '.world-feature').map(el => ({title: txt(el, 'h3'), text: txt(el, '.world-feature__text'), button_text: txt(el, '.world-feature__links a'), button_link: el.querySelector('a')?.getAttribute('href') || '', bullets: []}))},
    service_directory: {enabled: true, ...readFields(home.querySelector('.inside-band')!, heading), items: rows(home, '.inside-node').map(el => ({title: txt(el, 'h3'), subtitle: txt(el, 'p'), cards: []}))},
    service_guides: {enabled: true, ...readFields(support.querySelector('[aria-labelledby="guides-heading"]')!, heading), columns: rows(support, '.guide-row').map(el => ({title: txt(el, 'h3'), items: [{title: '', text: txt(el, 'p')}]}))},
    flagship: {enabled: true, ...readFields(home.querySelector('.metal-band')!, flagshipMap), image: home.querySelector('.metal-visual__img')?.getAttribute('src') || '', button_link: home.querySelector('.metal-band a')?.getAttribute('href') || '', bullets: rows(home, '.metal-tag').map(el => ({label: clean(el.textContent), text: ''}))},
    faq: {enabled: true, ...readFields(glossary.querySelector('#faq')!, heading), items: rows(glossary, '.faq-entry').map(el => ({question: txt(el, 'h3'), answer: txt(el, 'p')}))},
    footer: {enabled: true, logo: home.querySelector('.site-footer__logo')?.getAttribute('src') || '', brand_name: txt(home, '.site-footer__brand-title'), brand_tagline: txt(home, '.site-footer__brand-loc'), description: txt(home, '.site-footer__tagline'), services_title: txt(home, '.site-footer__intents > div:first-child h2'), services: footerLinks(1), quick_title: txt(home, '.site-footer__intents > div:nth-child(2) h2'), quick_links: footerLinks(2), contact_title: txt(home, '.site-footer__intents > div:nth-child(3) h2'), phone_label: txt(home, '.site-footer__urgent-label'), phone: txt(home, '.site-footer__phone'), hours_text: txt(home, '.site-footer__hours'), copyright: txt(home, '.site-footer__bottom > p')},
    about_us: {enabled: true, ...readFields(about, aboutMap), story_bullets: rows(about, '.story-editorial__aside li').map(el => ({label: '', text: txt(el, 'span')})), card_items: rows(about, '.cred-item').map(el => ({title: txt(el, 'h3'), text: txt(el, 'p')})), pledges: []},
    services_page: readServicesPage(pages.services, POZITIVE_SERVICES_SECTIONS),
    financing: {enabled: true, ...readFields(finance, financeMap), plans: rows(finance, '.path-col').map(el => ({badge: txt(el, '.eyebrow-sticker'), title: txt(el, 'h3'), text: txt(el, '.path-col__text'), bullets: rows(el, 'li').map(b => clean(b.textContent)), button_text: txt(el, 'a')})), steps: rows(finance, '.fin-step').map(el => ({title: txt(el, 'h3'), text: txt(el, 'p')})), faqs: []},
    air_quality: {enabled: true, ...readFields(services.querySelector('#indoor-air-quality')!, airMap), ...Object.fromEntries(Object.entries(readFields(offers, airMap)).filter(([key]) => key.startsWith('audit_'))), pillars: rows(services, '#indoor-air-quality li').map(el => ({title: txt(el, 'span'), text: '', bullets: []})), audit_bullets: []},
  };
}

function faqRows(doc: Document, root: Element, items: {question?: string; answer?: string}[], selector: string) {
  const list = root.querySelector(selector); if (!list) return;
  list.replaceChildren(...items.filter(it => it && (clean(it.question) || clean(it.answer))).map(it => {
    const article = doc.createElement('article'); article.className = 'faq-entry';
    const h = doc.createElement('h3'); h.className = 'faq-entry__q'; h.textContent = clean(it.question);
    const p = doc.createElement('p'); p.className = 'faq-entry__a'; p.textContent = clean(it.answer);
    article.append(h, p); return article;
  }));
}
export function applyPozitiveSettings(html: string, cfg: PozitiveSettings | null | undefined): string {
  if (!cfg || !Object.values(cfg).some(v => v && typeof v === 'object' && Object.keys(v).length)) return html;
  const doc = parse(html);
  let root = section(doc, '.announcement-bar', cfg.top_bar);
  if (root) {
    fields(root, cfg.top_bar!, {emergency_text: '.announcement-bar__left > span:first-of-type', service_area_text: '.announcement-bar__meta', urgent_label: '.announcement-bar__meta:last-child', phone: '.announcement-bar__phone > span'});
  }
  root = section(doc, '.hero-impact', cfg.hero);
  if (root) {
    fields(root, cfg.hero!, heroMap);
    const title = root.querySelector('.hero-impact__title'), highlight = root.querySelector('.hero-impact__highlight');
    if (title && clean(cfg.hero?.headline)) title.replaceChildren(doc.createTextNode(clean(cfg.hero?.headline) + ' '), ...(highlight ? [highlight] : []));
    text(root, '.hero-impact__highlight', cfg.hero?.highlight);
    link(root, '.hero-impact__actions a:first-child', cfg.hero?.cta1_link); link(root, '.hero-impact__actions a:nth-child(2)', cfg.hero?.cta2_link);
    arr(cfg.hero?.stats).forEach((it, i) => { fields(root!, it, {value: `.hero-proof-list__item:nth-child(${i+1}) strong`, label: `.hero-proof-list__item:nth-child(${i+1}) .hero-proof-list__ext`}); });
  }
  root = section(doc, '.action-deck-wrap', cfg.trust_bar);
  if (root) arr(cfg.trust_bar?.items).forEach((it, i) => { const tile = root!.querySelectorAll('.action-tile')[i]; if (tile && it) {fields(tile, it, {title: 'h2', text: '.action-tile__desc'}); icon(tile, '.action-tile__cta svg', it.icon);} });
  root = section(doc, '[aria-labelledby="worlds-heading"]', cfg.core_services);
  if (root) {
    fields(root, cfg.core_services!, heading);
    arr(cfg.core_services?.cards).forEach((it, i) => { const card = root!.querySelectorAll('.world-feature')[i]; if (!card || !it) return; fields(card, it, {title: 'h3', text: '.world-feature__text', button_text: '.world-feature__links a:first-child'}); link(card, '.world-feature__links a:first-child', it.button_link); icon(card, '.world-feature__kicker svg', it.icon); if (arr(it.bullets).length) {const ul = doc.createElement('ul'); ul.className = 'card__bullets'; card.querySelector('.world-feature__body')?.append(ul); bullets(card, '.card__bullets', it.bullets);} });
  }
  root = section(doc, '.inside-band', cfg.service_directory);
  if (root) {fields(root, cfg.service_directory!, heading); arr(cfg.service_directory?.items).forEach((it, i) => {const node = root!.querySelectorAll('.inside-node')[i]; if (node && it) {fields(node, it, {title: 'h3', subtitle: 'p'}); icon(node, '.inside-node__dot', it.icon);} });}
  root = section(doc, '[aria-labelledby="guides-heading"]', cfg.service_guides);
  if (root) {fields(root, cfg.service_guides!, heading); arr(cfg.service_guides?.columns).forEach((it, i) => {const row = root!.querySelectorAll('.guide-row')[i]; if (!row || !it) return; text(row, 'h3', it.title); icon(row, '.guide-row__num', it.icon); const item = arr(it.items)[0]; if (item) {text(row, 'p', item.text); if (clean(item.title)) {const h = doc.createElement('h4'); h.textContent = clean(item.title); row.querySelector('p')?.before(h);} } });}
  root = section(doc, '.metal-band', cfg.flagship);
  if (root) {extra(root,'.pb-caption','pb-caption',cfg.flagship?.caption);extra(root,'.pb-preview-label','eyebrow-tag pb-preview-label',cfg.flagship?.preview_label);extra(root,'.pb-efficiency','metal-tag pb-efficiency',cfg.flagship?.efficiency);fields(root, cfg.flagship!, flagshipMap); link(root, 'a:first-child', cfg.flagship?.button_link); link(root, '.metal-visual__img', cfg.flagship?.image, 'src'); arr(cfg.flagship?.bullets).forEach((it,i) => text(root!, `.metal-tag:nth-child(${i+1})`, [clean(it.label),clean(it.text)].filter(Boolean).join(': ')));}
  root = section(doc, '#faq', cfg.faq);
  if (root) {fields(root, cfg.faq!, heading); if (Array.isArray(cfg.faq?.items)) faqRows(doc, root, cfg.faq.items, '.faq-editorial');}
  if (doc.querySelector('#about-heading') && cfg.about_us && Object.keys(cfg.about_us).length) {
    if (cfg.about_us.enabled === false) doc.querySelectorAll('main > section:not(#service-area)').forEach(el => el.remove());
    else {extra(doc.querySelector('#qualifications')!,'.section-lead','section-lead',cfg.about_us.pledges_subtitle);fields(doc, cfg.about_us, aboutMap); arr(cfg.about_us.story_bullets).forEach((it,i) => text(doc, `.story-editorial__aside li:nth-child(${i+1}) span`, [clean(it.label),clean(it.text)].filter(Boolean).join(': '))); arr(cfg.about_us.pledges).forEach(it => {if(!it)return;const el=doc.createElement('article');el.className='cred-item';el.innerHTML='<div><h3 class="cred-item__title"></h3><p class="cred-item__text"></p></div>';fields(el,it,{title:'h3',text:'p'});doc.querySelector('#qualifications .cred-list')?.append(el);}); arr(cfg.about_us.card_items).forEach((it,i) => {const el = doc.querySelectorAll('.cred-item')[i]; if (el && it) {fields(el,it,{title:'h3',text:'p'}); icon(el,'.cred-item__icon',it.icon);} });}
  }
  if (doc.querySelector('#financing-heading') && cfg.financing && Object.keys(cfg.financing).length) {
    const f = cfg.financing; if (f.enabled === false) doc.querySelector('main')?.replaceChildren();
    else {fields(doc,f,financeMap); arr(f.plans).forEach((it,i) => {const el = doc.querySelectorAll('.path-col')[i]; if (el && it) {fields(el,it,{badge:'.eyebrow-sticker',title:'h3',text:'.path-col__text',button_text:'a'}); bullets(el,'.card__bullets',it.bullets);extra(el,'.pb-apr','path-col__title pb-apr',[clean(it.apr),clean(it.apr_unit)].filter(Boolean).join(' '));} }); arr(f.steps).forEach((it,i) => {const el=doc.querySelectorAll('.fin-step')[i]; if(el && it) {fields(el,it,{title:'h3',text:'p'});icon(el,'.fin-step__num',it.icon);} }); if(arr(f.faqs).length) {const sec=doc.createElement('section');sec.id='financing-faq';sec.className='section section--neutral';sec.innerHTML='<div class="container"><span class="eyebrow-tag"></span><h2 class="section-heading"></h2><div class="faq-editorial"></div></div>';doc.querySelector('main')?.append(sec); fields(doc,f,financeMap);faqRows(doc,sec,arr(f.faqs),'.faq-editorial');} }
  }
  root = section(doc, '#indoor-air-quality', cfg.air_quality);
  if(root) {fields(root,cfg.air_quality!,airMap); extra(root,'.pb-pillars-badge','eyebrow-tag pb-pillars-badge',cfg.air_quality?.pillars_badge);extra(root,'.pb-pillars-title','section-heading pb-pillars-title',cfg.air_quality?.pillars_title,'h3');extra(root,'.pb-pillars-subtitle','section-lead pb-pillars-subtitle',cfg.air_quality?.pillars_subtitle);const pillars=arr(cfg.air_quality?.pillars); pillars.forEach((it,i)=> {const el=root!.querySelectorAll('li')[i];if(el && it) text(el,'span',[clean(it.pollutant),clean(it.title),clean(it.text),...arr(it.bullets).map(clean)].filter(Boolean).join(' — '));});}
  root = section(doc, '[aria-labelledby="featured-promo-heading"]', cfg.air_quality);
  if(root) {fields(root,cfg.air_quality!,airMap); if(arr(cfg.air_quality?.audit_bullets).length) {const ul=doc.createElement('ul');ul.className='card__bullets';root.querySelector('.offer-campaign__meta')?.before(ul);bullets(root,'.card__bullets',cfg.air_quality?.audit_bullets);} }
  root = section(doc, '.site-footer', cfg.footer);
  if(root) {const f=cfg.footer!;const contact=root.querySelector('.site-footer__urgent');if(contact) {extra(contact,'.pb-hq-label','site-footer__urgent-label pb-hq-label',f.hq_label);extra(contact,'.pb-hq-text','site-footer__hours pb-hq-text',f.hq_text);extra(contact,'.pb-hours-label','site-footer__urgent-label pb-hours-label',f.hours_label);extra(contact,'.pb-emergency','site-footer__hours pb-emergency',f.emergency_text);} extra(root,'.pb-reference','site-footer__hours pb-reference',f.reference); fields(root,f,{brand_name:'.site-footer__brand-title',brand_tagline:'.site-footer__brand-loc',description:'.site-footer__tagline',services_title:'.site-footer__intents > div:first-child h2',quick_title:'.site-footer__intents > div:nth-child(2) h2',contact_title:'.site-footer__intents > div:nth-child(3) h2',phone_label:'.site-footer__urgent-label',phone:'.site-footer__phone > span',hours_text:'.site-footer__hours',copyright:'.site-footer__bottom > p'});link(root,'.site-footer__logo',f.logo,'src');link(root,'.site-footer__phone',f.phone?`tel:${f.phone.replace(/\D/g,'')}`:null); [f.services,f.quick_links].forEach((items,i)=> {if(!Array.isArray(items))return; const ul=root!.querySelector(`.site-footer__intents > div:nth-child(${i+1}) ul`);if(!ul)return;ul.replaceChildren(...items.filter(it=>it&&clean(it.text)).map(it=>{const li=doc.createElement('li'),a=doc.createElement('a');a.className='site-footer__link';a.textContent=clean(it.text);a.setAttribute('href',pozitiveContentUrl(it.link)||'#');li.append(a);return li;}));});}
  // Top Header phone controls original template phone references, never a custom section number.
  const phone=clean(cfg.top_bar?.phone);if(phone && cfg.top_bar?.enabled!==false && phone.replace(/\D/g,'').length>=7) {doc.querySelectorAll('a[href="tel:+18159095272"]').forEach(a=>a.setAttribute('href',`tel:${phone.replace(/\D/g,'')}`));const walk=doc.createTreeWalker(doc.body,4);while(walk.nextNode()){const n=walk.currentNode;if(!['SCRIPT','STYLE'].includes(n.parentElement?.tagName||''))n.textContent=n.textContent?.split('(815) 909-5272').join(phone)||'';}doc.querySelectorAll('[aria-label]').forEach(el=>el.setAttribute('aria-label',el.getAttribute('aria-label')!.split('(815) 909-5272').join(phone)));}
  const out='<!DOCTYPE html>\n'+doc.documentElement.outerHTML;
  return cfg.services_page ? applyServicesPage(out,cfg.services_page,POZITIVE_SERVICES_SECTIONS,'#services-heading') : out;
}
