import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { applyPozitiveSettings, readPozitiveDefaults, pozitiveContentUrl } from '../src/lib/pozitiveSections';
const window = new JSDOM('').window;
(globalThis as any).DOMParser = window.DOMParser;
const page = (name: string) => readFileSync(name === 'index' ? 'public/pozitive-site/index.html' : `public/pozitive-site/pages/${name}.html`, 'utf8');
const pages = {index:page('index'),about:page('about'),services:page('services'),support:page('support'),glossary:page('glossary'),financing:page('financing'),offers:page('special-offers')};
const doc = (html: string) => new window.DOMParser().parseFromString(html,'text/html');

test('every editor starts from the Pozitive template, including service bullets', () => {
  const d=readPozitiveDefaults(pages);
  assert.equal(d.hero.highlight,'Done Right the First Time.');
  assert.equal(d.trust_bar.items?.length,4);
  assert.equal(d.core_services.cards?.length,3);
  assert.equal(d.service_directory.items?.length,4);
  assert.equal(d.service_guides.columns?.length,6);
  assert.equal(d.faq.items?.length,4);
  assert.equal(d.financing.plans?.length,3);
  assert.equal(d.financing.steps?.length,4);
  assert.equal(d.air_quality.pillars?.length,3);
  assert.equal(Object.keys(d.services_page).length,9);
  assert.equal(d.services_page['new-installation'].cards?.[0].bullets?.length,3);
  assert.ok(!JSON.stringify(d).includes('Best Comfort'));
});
test('empty settings preserve the exact template; blank saved fields preserve original wording',()=> {
  assert.equal(applyPozitiveSettings(pages.index,{}),pages.index);
  const d=doc(applyPozitiveSettings(pages.index,{hero:{headline:''},footer:{description:''}}));
  assert.ok(d.querySelector('.hero-impact__title')?.textContent?.includes('Fast, Honest'));
  assert.ok(d.querySelector('.site-footer__tagline')?.textContent?.includes('Licensed'));
});
test('all home sections update without replacing images, navigation, or scripts',()=> {
  const d=doc(applyPozitiveSettings(pages.index, {top_bar:{emergency_text:'Header edit',phone:'(815) 555-0100'},hero:{headline:'Hero edit',highlight:'Highlight edit',lead:'Lead edit',cta1_text:'Call us',cta1_link:'tel:8155550100',stats:[{value:'Proof edit',label:'Proof detail'}]},trust_bar:{items:[{title:'Trust edit'}]},core_services:{title:'Core edit',cards:[{title:'Card edit'}]},service_directory:{title:'Directory edit',items:[{title:'Node edit'}]},flagship:{title:'Feature edit'},footer:{brand_name:'Footer edit',services:[{text:'New link',link:'/contact.html'}]}}));
  for(const value of ['Header edit','Hero edit','Highlight edit','Trust edit','Core edit','Card edit','Directory edit','Node edit','Feature edit','Footer edit']) assert.ok(d.body.textContent?.includes(value),value);
  assert.equal(d.querySelector('.hero-impact__actions a')?.textContent?.trim(),'Call us');
  assert.ok(d.querySelector('.hero-focal__img'));
  assert.equal(d.querySelectorAll('script').length,doc(pages.index).querySelectorAll('script').length);
  assert.equal(d.querySelector('.announcement-bar__phone')?.getAttribute('href'),'tel:8155550100');
});
test('About, guides, FAQ, financing, Air Quality, offers and service page use their own matching locations',()=> {
  const cases: [string,object,string][]=[
    ['about',{about_us:{hero_title:'About edit',story_title:'Story edit',card_items:[{title:'Credential edit'}]}},'Credential edit'],
    ['support',{service_guides:{title:'Guide edit',columns:[{title:'Guide row edit',items:[{text:'Guide text edit'}]}]}},'Guide text edit'],
    ['glossary',{faq:{title:'FAQ edit',items:[{question:'Question edit',answer:'Answer edit'}]}},'Answer edit'],
    ['financing',{financing:{hero_title:'Financing edit',plans:[{title:'Plan edit'}],steps:[{title:'Step edit'}]}},'Step edit'],
    ['services',{air_quality:{hero_title:'Air edit',pillars:[{title:'Pillar edit'}]}},'Pillar edit'],
    ['special-offers',{air_quality:{audit_title:'Offer edit',audit_text:'Offer text edit'}},'Offer text edit'],
    ['services',{services_page:{'new-installation':{title:'Install edit',cards:[{bullets:['Install bullet edit']}]} }},'Install bullet edit'],
  ];
  for(const [name,cfg,value] of cases) assert.ok(doc(applyPozitiveSettings(page(name),cfg)).body.textContent?.includes(value),`${name}: ${value}`);
});
test('disabled sections disappear and FAQ/footer lists follow intentional removal',()=> {
  assert.equal(doc(applyPozitiveSettings(pages.index,{trust_bar:{enabled:false}})).querySelector('.action-deck-wrap'),null);
  assert.equal(doc(applyPozitiveSettings(pages.glossary,{faq:{items:[]}})).querySelectorAll('.faq-entry').length,0);
  assert.equal(doc(applyPozitiveSettings(pages.index,{footer:{services:[]}})).querySelectorAll('.site-footer__intents > div:first-child a').length,0);
});
test('editable text is literal and executable URLs never reach the page',()=> {
  assert.equal(pozitiveContentUrl('contact.html'),'/contact.html');
  assert.equal(pozitiveContentUrl('services.html#repair-service'),'/services.html#repair-service');
  for(const v of ['javascript:alert(1)','data:text/html,hi','//evil.example','java\nscript:alert(1)']) assert.equal(pozitiveContentUrl(v),null);
  const d=doc(applyPozitiveSettings(pages.index,{hero:{headline:'<script>alert(1)</script>',cta1_link:'javascript:alert(1)'},footer:{logo:'data:text/html,bad'}}));
  assert.ok(d.querySelector('.hero-impact__title')?.textContent?.includes('<script>'));
  assert.ok(!d.querySelector('.hero-impact__title script'));
  assert.equal(d.querySelector('.hero-impact__actions a')?.getAttribute('href'),'tel:+18159095272');
});
