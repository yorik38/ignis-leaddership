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
  assert.ok(html.includes('Data snapshot: ' + JSON.parse(read('scripts/europe-2027-snapshot.json')).snapshotDate));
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

test('Europe 2027 leads with capacity under construction and uses the Building map images', () => {
  const html = read('europe-2027.html');
  const snap = JSON.parse(read('scripts/europe-2027-snapshot.json'));
  const first = html.match(/<div class="ce-e27-kpi"><strong>([^<]+)<\/strong><span>([^<]+)<\/span>/);
  assert.ok(first);
  assert.equal(first[1], (snap.totals.buildingMw / 1000).toFixed(1) + ' GW');
  assert.ok(first[2].startsWith('Under construction'));
  assert.ok(html.includes('Pipeline (under construction plus consented)'));
  assert.ok(html.includes('<p class="ce-lede">' + first[1] + ' of electricity generation'));
  for (const attr of ['name="description"', 'property="og:description"', 'name="twitter:description"']) {
    assert.ok(html.includes('<meta ' + attr + ' content="' + first[1] + ' under construction'));
  }
  const images = ['europe-building-2027.webp'];
  for (const file of images) {
    assert.ok(html.includes('src="/assets/img/europe-2027/' + file + '"'));
    assert.ok(read('electricity-maps.html').includes('src="/assets/img/europe-2027/' + file + '"'));
  }
  assert.ok(html.includes('property="og:image" content="https://connecting-energy.com/assets/img/europe-2027/share-card-building-1200x630.png"'));
  assert.equal(html.includes('europe-pipeline-2027.webp'), false);
  for (const img of [...html.matchAll(/src="(\/assets\/img\/europe-2027\/[^"]+)"/g)]) {
    assert.ok(img[1].endsWith('-building.webp') || img[1].endsWith('/europe-building-2027.webp'), img[1]);
  }
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const article = blocks.find((b) => b['@type'] === 'Article');
  const dataset = blocks.find((b) => b['@type'] === 'Dataset');
  assert.ok(article.image.some((img) => img.url.endsWith('/europe-building-2027.webp')));
  assert.ok(dataset.description.includes(first[1] + ' of electricity generation and battery storage is under construction'));
  assert.equal((html.match(/>Open the Europe map</g) || []).length, 6);
  const card = read('electricity-maps.html').match(/aria-labelledby="maps-europe-2027"[\s\S]*?<p>([\s\S]*?)<\/p>/);
  assert.ok(card && card[1].startsWith(first[1]));
  const llms = read('llms.txt').split('\n').find((line) => line.includes('https://connecting-energy.com/europe-2027'));
  assert.ok(llms && llms.startsWith('- [What Europe is building in 2027](https://connecting-energy.com/europe-2027): ' + first[1]));
});

test('Europe 2027 links every country to its profile on the maps app, and the home page links here', () => {
  const html = read('europe-2027.html');
  const snap = JSON.parse(read('scripts/europe-2027-snapshot.json'));
  assert.equal(snap.countries.length, 40);
  for (const country of snap.countries) {
    assert.ok(html.includes('<a href="https://app.connecting-energy.com/countries/' + country.slug + '"><strong>'), country.name);
  }
  for (const stage of ['building', 'consented']) {
    for (const rows of [snap.countries, snap.technologies]) {
      assert.ok(Math.abs(rows.reduce((sum, row) => sum + row[stage + 'Mw'], 0) - snap.totals[stage + 'Mw']) <= rows.length, 'Tables must add up to the total');
      assert.equal(rows.reduce((sum, row) => sum + row[stage + 'Projects'], 0), snap.totals[stage + 'Projects']);
    }
  }
  assert.ok(read('index.html').includes('<a href="/europe-2027">What Europe is building in 2027</a>'));
  assert.match(read('sitemap.xml'), new RegExp('/europe-2027</loc>\\s*<lastmod>' + snap.snapshotDateIso));
});
