import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => readFileSync(join(site, name), 'utf8');

test('europe-2027 page has required metadata, JSON-LD Article + Dataset + ImageObject, and house rules', () => {
  const html = read('europe-2027.html');
  assert.ok(html.includes('<title>What Europe is building in 2027: power projects map and data | Connecting Energy</title>'));
  assert.ok(html.includes('<link rel="canonical" href="https://connecting-energy.com/europe-2027">'));
  assert.ok(html.includes('Data snapshot: 2 January 2027'));
  assert.ok(html.includes('https://app.connecting-energy.com/static/company-leaders.html?stage=Building,Consented'));
  assert.ok(html.includes('Where the data is incomplete'));
  // House rules: no em/en dashes, no Ignis/FORGE/IPP/book a call
  assert.equal(/[\u2013\u2014]/.test(html), false, 'Page must not contain em or en dashes');
  assert.equal(/\b(Ignis|FORGE|IPP|book a call|Carlos|Dajin)\b/i.test(html), false, 'Page must follow brand and tone rules');

  // Validate JSON-LD blocks
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const article = blocks.find((b) => b['@type'] === 'Article');
  const dataset = blocks.find((b) => b['@type'] === 'Dataset');
  assert.ok(article, 'Article JSON-LD required');
  assert.ok(dataset, 'Dataset JSON-LD required');
  assert.equal(article.author.name, 'Yorik Tisseau');
  assert.equal(article.publisher.name, 'Connecting Energy');
  assert.equal(article.datePublished, '2027-01-02T00:00:00+00:00');
  assert.equal(dataset.license, 'https://connecting-energy.com/image-use');
  assert.ok(Array.isArray(article.image) && article.image.length >= 15, 'ImageObject entries required');
  for (const img of article.image) {
    assert.equal(img['@type'], 'ImageObject');
    assert.equal(img.creditText, 'Yorik Tisseau / Connecting Energy');
    assert.equal(img.copyrightNotice, '© Connecting Energy');
    assert.equal(img.license, 'https://connecting-energy.com/image-use');
    assert.equal(img.acquireLicensePage, 'https://connecting-energy.com/image-use');
  }

  // All local image assets referenced on the page must exist
  const srcs = [...html.matchAll(/src="(\/assets\/img\/europe-2027\/[^"]+)"/g)].map((m) => m[1]);
  assert.ok(srcs.length >= 15, 'Expected map images on page');
  for (const src of srcs) {
    assert.ok(existsSync(join(site, src.slice(1))), 'Missing image asset: ' + src);
  }
});

test('electricity-maps.html, sitemap.xml and llms.txt link to /europe-2027', () => {
  const elec = read('electricity-maps.html');
  assert.ok(elec.includes('id="maps-europe-2027"'));
  assert.ok(elec.includes('What Europe is building in 2027'));
  assert.ok(elec.includes('href="/europe-2027"'));
  assert.ok(read('sitemap.xml').includes('https://connecting-energy.com/europe-2027'));
  assert.ok(read('llms.txt').includes('https://connecting-energy.com/europe-2027'));
});
