import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => readFileSync(join(site, name), 'utf8');
const id = 'uk-energy-bill-breakdown-2027';
const canonical = 'https://connecting-energy.com/vault/' + id;
const title = 'Energy price cap January 2027: why UK energy bills are rising | Connecting Energy';
const description = 'Energy price cap January 2027 explained: the typical British bill rises 26% to £2,166, with wholesale energy driving 91% of the £443 increase.';

test('January 2027 energy price cap vault page has searchable metadata and structured data', () => {
  const page = read('vault/' + id + '.html');
  assert.ok(page.includes('<title>' + title + '</title>'));
  assert.ok(page.includes('<meta name="description" content="' + description + '">'));
  assert.ok(page.includes('<link rel="canonical" href="' + canonical + '">'));
  assert.ok(page.includes('<meta name="robots" content="index, follow">'));
  for (const value of [title, description]) assert.match(value, /^Energy price cap January 2027/);
  assert.ok(description.length <= 155);
  const data = [...page.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  assert.equal(data.length, 2);
  assert.equal(data[0]['@type'], 'ImageObject');
  assert.equal(data[0].description, description);
  assert.equal(data[0].datePublished, '2026-12-30T00:00:00+00:00');
  assert.ok(existsSync(join(site, new URL(data[0].contentUrl).pathname)));
  assert.equal(data[1]['@type'], 'BreadcrumbList');
  assert.equal(data[1].itemListElement.at(-1).item, canonical);
  assert.ok(read('sitemap.xml').includes('<loc>' + canonical + '</loc>'));
  assert.ok(read('llms.txt').includes(canonical));
});

test('January 2027 energy price cap card is listed and its page explains the infographic', () => {
  const vault = read('vault.html');
  const first = [...vault.matchAll(/<article[^>]*class="ce-vault-item"[^>]*>[\s\S]*?<\/article>/g)].map((m) => m[0]).find((card) => card.includes('id="' + id + '"'));
  assert.ok(first.includes('id="' + id + '"'));
  assert.ok(first.includes('30 Dec 2026'));
  assert.ok(first.includes('href="/vault/' + id + '"'));
  assert.match(read('assets/ce-redesign-v2.js'), /"uk-energy-bill-breakdown-2027": \{ label: "Energy market"/);

  const page = read('vault/' + id + '.html');
  const main = page.slice(page.indexOf('<main'), page.indexOf('</main>'));
  const copy = main.match(/<div class="vd-copy">([\s\S]*?)<\/div>/)[1];
  const paragraphs = [...copy.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((m) => m[1]);
  const words = paragraphs.join(' ').replace(/<[^>]+>/g, '').trim().split(/\s+/).length;
  assert.ok(words >= 200 && words <= 400, 'explainer has ' + words + ' words');
  assert.match(paragraphs[0], /energy price cap from January 2027/i);
  assert.ok(copy.includes('Ofgem Energy Price Cap update for 1 Jan to 31 Mar 2027 (25 Nov 2026) and Annex 9 v1.12 sheet 1b. Typical dual-fuel Direct Debit household (2026 TDCV: 2,700 kWh electricity, 11,500 kWh gas).'));
  assert.ok(main.indexOf('class="vd-side"') < main.indexOf('class="vd-related"'));
  assert.ok(main.includes('data-ce-signup="vault_download" data-ce-card="' + id + '"'));
  assert.ok(existsSync(join(site, 'assets/img/vault/vault-' + id + '-540x675.webp')));
  const related = main.slice(main.indexOf('<section class="vd-related"'), main.indexOf('</section>', main.indexOf('<section class="vd-related"')));
  const links = [...related.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(links.length >= 4 && links.length <= 6);
  assert.ok(links.includes('https://www.youtube.com/watch?v=bKTG_j2zpWQ'));
  assert.ok(links.includes('https://www.youtube.com/@ConnectingEnergyPodcast'));
  assert.doesNotMatch(page, /\/insights\/gas-sets-british-power-price/);
  assert.doesNotMatch(main, /[\u2013\u2014]|FORGE|Carlos|Dajin|\bIPPs?\b|book a call/i);
});
