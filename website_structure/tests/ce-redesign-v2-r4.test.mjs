import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => readFileSync(join(site, name), 'utf8');
const pages = ['index.html', 'podcast.html', 'articles.html', 'vault.html', 'app.html', 'work-with-me.html', 'contact.html'];
const assets = [
  'assets/ce-redesign-v2.css',
  'assets/ce-redesign-v2.js',
  'assets/ce-signup.js',
  'assets/ce-enquiry.js',
  'assets/ce-guest.js',
  'api/vault-signup.js',
  'api/enquiry.js',
  'api/guest.js',
  'api/_lib/ce-lead.js'
];

class MemoryStorage {
  constructor() { this.map = new Map(); }
  getItem(key) { return this.map.has(key) ? this.map.get(key) : null; }
  setItem(key, value) { this.map.set(key, String(value)); }
  removeItem(key) { this.map.delete(key); }
}

test('redesign pages have no eyebrow kickers or back-to-home links', () => {
  for (const page of pages) {
    const html = read(page);
    assert.doesNotMatch(html, /ce-kicker/, `${page} still has a kicker`);
    assert.doesNotMatch(html, /ce-back/, `${page} still has a back link`);
    assert.doesNotMatch(html, /Back to home/, `${page} still says Back to home`);
  }
  const css = read('assets/ce-redesign-v2.css');
  assert.doesNotMatch(css, /\.ce-kicker|\.ce-kicker-dot|\.ce-back\{|\.ce-status\{/);
});

test('work-with-me has one top and one bottom enquiry CTA and no offer pills', () => {
  const wwm = read('work-with-me.html');
  assert.equal((wwm.match(/href="\/contact#enquire"/g) || []).length, 2);
  assert.match(wwm, /class="ce-overlay-contact ce-overlay-btn" href="\/contact">Get in touch</);
  assert.doesNotMatch(wwm, /ce-offer-tags|Paid engagements|as a paid or free/);
});

test('contact enquiry and all Get in touch paths use the new form', () => {
  const contact = read('contact.html');
  assert.match(contact, /action="\/api\/enquiry"/);
  assert.match(contact, /<h1 id="enquire-title">Get in touch\.<\/h1>/);
  for (const page of pages) {
    const html = read(page);
    const nav = html.slice(html.indexOf('<nav class="overlay-nav'), html.indexOf('</nav>', html.indexOf('<nav class="overlay-nav')));
    assert.match(nav, /href="\/contact"/, `${page} menu`);
  }
});

test('signup modal gates Vault downloads without opening on page load', () => {
  const client = read('assets/ce-signup.js');
  assert.match(client, /window\.ceSignup = api|root\.ceSignup = api/);
  assert.match(client, /watchForEngagement/);
  assert.match(client, /idleMs/);
  assert.match(client, /STORAGE_KEY = "ce_vault_email"/);
  assert.match(client, /source: "map_launch"/);
  assert.match(client, /a\.ce-download/);
  assert.match(client, /newsletter_signup/);
  assert.match(client, /It does not subscribe you to emails/);
  assert.match(client, /download any infographic in the Vault on this device/);
  assert.match(client, /Subscribe to my newsletter/);
  assert.match(client, /connecting-energy-logo-horizontal\.svg/);
  assert.match(client, /Follow or listen to the podcast/);
  assert.match(client, /ce-signup-podcast-links/);
  assert.match(client, /podcast_click/);
  assert.match(client, /open\.spotify\.com\/show\/18I4TQdVF2LiZjsyaVVILN/);
  assert.match(client, /podcasts\.apple\.com\/gb\/podcast\/connecting-energy\/id6844244317/);
  assert.match(client, /youtube\.com\/@ConnectingEnergyPodcast/);
  assert.doesNotMatch(client, /source === "map_launch" && apiFailed/);
  assert.doesNotMatch(client, /open\(\{source: "vault_download"\}\);\s*$/m);
  const vault = read('vault.html');
  assert.match(vault, /ce-signup\.js\?v=\d+/);
  assert.match(vault, /Enter your email once to unlock every infographic in the Vault on this device/);
  assert.match(vault, /This does not subscribe you to emails/);
  assert.doesNotMatch(vault, /watchForEngagement/);
});

test('signup localStorage skips the gate after one successful signup', () => {
  const store = new MemoryStorage();
  globalThis.localStorage = store;
  const signup = require(join(site, 'assets/ce-signup.js'));
  assert.equal(signup.STORAGE_KEY, 'ce_vault_email');
  assert.equal(signup.hasSignedUp(), false);
  signup.rememberSignup();
  assert.equal(store.getItem('ce_vault_email'), '1');
  assert.equal(signup.hasSignedUp(), true);
  delete globalThis.localStorage;
});

test('vault signup and enquiry API payloads tag distinct CE lead sources and the vault card slug', () => {
  const {buildVaultSignupFields, normaliseSource, normaliseCard} = require(join(site, 'api/vault-signup.js'));
  const {mergeLeadSources, mergeVaultCards, firstLeadSource} = require(join(site, 'api/_lib/ce-lead.js'));
  const {buildEnquiryFields} = require(join(site, 'api/enquiry.js'));
  const {buildGuestFields} = require(join(site, 'api/guest.js'));

  const vault = buildVaultSignupFields({email: 'ada@example.com', leadSource: 'vault_download', card: 'morgan'});
  const vaultMap = Object.fromEntries(vault.map((field) => [field.name, field.value]));
  assert.equal(vaultMap.email, 'ada@example.com');
  assert.equal(vaultMap.ce_lead_source, 'vault_download');
  assert.equal(vaultMap.ce_lead_sources, 'vault_download');
  assert.equal(vaultMap.ce_vault_cards, 'morgan');
  assert.equal(vaultMap.acquisition_source, 'vault_download');

  const map = buildVaultSignupFields({email: 'ada@example.com', leadSource: 'map_launch', card: ''});
  const mapFields = Object.fromEntries(map.map((field) => [field.name, field.value]));
  assert.equal(mapFields.ce_lead_source, 'map_launch');
  assert.equal(mapFields.ce_lead_sources, 'map_launch');
  assert.equal(mapFields.ce_vault_cards, undefined);

  assert.equal(normaliseSource('vault_download'), 'vault_download');
  assert.equal(normaliseSource('something_else'), '');
  assert.equal(normaliseCard('Morgan!'), 'morgan');

  assert.equal(mergeLeadSources('vault_download', 'map_launch'), 'vault_download;map_launch');
  assert.equal(mergeLeadSources('vault_download;map_launch', 'vault_download'), 'vault_download;map_launch');
  assert.equal(firstLeadSource('vault_download', 'map_launch'), 'vault_download');
  assert.equal(firstLeadSource('', 'map_launch'), 'map_launch');
  assert.equal(mergeVaultCards('morgan', 'cfd-prices'), 'morgan;cfd-prices');
  assert.equal(mergeVaultCards('morgan', 'morgan'), 'morgan');

  const enquiry = buildEnquiryFields({
    firstname: 'Ada',
    lastname: 'Khan',
    email: 'ada@example.com',
    organisation: 'North Sea Power',
    topic: 'speaking',
    message: 'A conference in March.'
  });
  const enquiryMap = Object.fromEntries(enquiry.map((field) => [field.name, field.value]));
  assert.equal(enquiryMap.ce_lead_source, 'enquiry_speaking');
  assert.equal(enquiryMap.ce_lead_sources, 'enquiry_speaking');
  assert.match(enquiryMap.message, /Speaking/);
  assert.match(enquiryMap.website_enquiry_message, /A conference in March/);

  const guest = buildGuestFields({
    firstname: 'Ada',
    lastname: 'Khan',
    email: 'ada@example.com',
    organisation: 'North Sea Power',
    role: 'Director',
    topic: 'Grid queues in Britain',
    linkedin: 'https://www.linkedin.com/in/ada-khan/'
  });
  const guestMap = Object.fromEntries(guest.map((field) => [field.name, field.value]));
  assert.equal(guestMap.ce_lead_source, 'podcast_guest');
  assert.equal(guestMap.ce_lead_sources, 'podcast_guest');
});

test('homepage vault teaser no longer uses a removed draft card', () => {
  const home = read('index.html');
  assert.doesNotMatch(home, /vault-ar8-offshore|vault-who-pays|vault-supply-risk|vault-ijv/);
  assert.match(home, /vault-consented-68gw-540x675\.webp/);
});

test('round 4 files keep house rules', () => {
  for (const file of [...pages, ...assets]) {
    const text = read(file);
    assert.doesNotMatch(text, /[\u2013\u2014]/, `${file} has an en or em dash`);
    assert.doesNotMatch(text, /FORGE|Carlos|Dajin/, `${file} names a banned term`);
    assert.doesNotMatch(text, /book a call/i, `${file} says book a call`);
  }
  assert.doesNotMatch(readFileSync('/workspace/ce-redesign-v2-work/welcome-email.md', 'utf8'), /[\u2013\u2014]/);
});
