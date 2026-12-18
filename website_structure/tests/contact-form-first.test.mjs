import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(join(site, path), 'utf8');

test('Contact page uses the Connecting Energy enquiry form, not the old HubSpot embed', () => {
  const contact = read('contact.html');
  assert.match(contact, /<body class="ce-page" data-header="light">/);
  assert.match(contact, /class="wordmark ce-wordmark"/);
  assert.match(contact, /src="\/assets\/img\/connecting-energy-logo-horizontal\.svg"/);
  assert.doesNotMatch(contact, /class="brand-icon"|favicon-light-128/);
  assert.match(contact, /<h1 id="enquire-title">Get in touch\.<\/h1>/);
  assert.equal((contact.match(/<h1\b/g) || []).length, 1);
  assert.match(contact, /id="enquire"/);
  assert.match(contact, /data-enquiry-form/);
  assert.match(contact, /action="\/api\/enquiry"/);
  assert.match(contact, /name="topic"/);
  for (const topic of ['Speaking', 'Advisory work', 'Board advisor', 'International transition advisory', 'Sponsorship', 'Something else']) {
    assert.ok(contact.includes(topic), topic);
  }
  assert.match(contact, /Yorik reads every message personally and replies within 2 working days/);
  assert.doesNotMatch(contact, /calendly|talk it through in 30 minutes/i);
  assert.match(contact, /id="enquiry-thanks"/);
  assert.doesNotMatch(contact, /id="hubspot-contact-form"|js-eu1\.hsforms\.net|hbspt\.forms\.create/);
  assert.doesNotMatch(contact, /Where does it hurt|class="page-hero|class="band band-dark home-community"/);
  assert.ok(existsSync(join(site, 'api/enquiry.js')));
  assert.match(read('api/enquiry.js'), /3c83d1fd-334f-4bf6-9068-47e7f2044ad8/);
  assert.match(read('assets/ce-enquiry.js'), /mailto:yorik@connecting-energy\.com/);
  assert.match(read('assets/capability.css'), /\.contact-page \.contact-thanks,\.wp-gate-ready,\.signal-signup-success\{scroll-margin-top:112px\}/);
  assert.match(read('scripts/sync-site-chrome.mjs'), /"contact\.html"/);
});
