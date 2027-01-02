import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => readFileSync(join(site, name), 'utf8');
const id = "uk-gas-networks-18bn-riio3";
const canonical = 'https://connecting-energy.com/vault/' + id;
const title = "UK gas networks: the £18bn RIIO-3 plan | Connecting Energy";
const description = "UK gas networks need £18bn under RIIO-3 from 2026 to 2031. See where the money goes and how its effect on bills compares with the electricity grid.";
const sources = "Ofgem RIIO-3 Final Determinations (Dec 2025: GD3 £14.8bn, GT3 £3.2bn); Ofgem RIIO-GD1 (2020/21) & RIIO-GD2 (2024/25) Annual Reports; HSE IMRRP Policy (2026 to 2031); National Gas; Grain LNG; Centrica (Rough); ArcGIS UK/Europe Gas Networks.";

test('UK gas networks RIIO-3 vault page has searchable metadata and licensed image data', () => {
  const page = read('vault/' + id + '.html');
  assert.ok(page.includes('<title>' + title + '</title>'));
  assert.ok(page.includes('<meta name="description" content="' + description + '">'));
  assert.ok(page.includes('<link rel="canonical" href="' + canonical + '">'));
  assert.ok(page.includes('<meta name="robots" content="index, follow">'));
  assert.ok(page.includes('<meta property="og:title" content="' + title + '">'));
  assert.ok(page.includes('<meta property="og:description" content="' + description + '">'));
  for (const value of [title, description]) assert.match(value, /^UK gas networks/);
  assert.ok(description.length <= 155);
  const data = [...page.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  assert.equal(data.length, 2);
  assert.equal(data[0]['@type'], 'ImageObject');
  assert.equal(data[0].description, description);
  assert.equal(data[0].datePublished, '2027-01-02T00:00:00+00:00');
  assert.equal(data[0].creditText, 'Yorik Tisseau / Connecting Energy');
  assert.equal(data[0].copyrightNotice, '© Connecting Energy');
  assert.equal(data[0].license, 'https://connecting-energy.com/image-use');
  assert.equal(data[0].acquireLicensePage, 'https://connecting-energy.com/image-use');
  assert.deepEqual(data[0].citation, [sources]);
  assert.ok(existsSync(join(site, new URL(data[0].contentUrl).pathname)));
  assert.equal(data[1]['@type'], 'BreadcrumbList');
  assert.equal(data[1].itemListElement.at(-1).item, canonical);
  assert.ok(read('sitemap.xml').includes('<loc>' + canonical + '</loc>'));
  assert.ok(read('llms.txt').includes(canonical));
});

test('UK gas networks RIIO-3 card is listed first and its page explains the infographic', () => {
  const vault = read('vault.html');
  const first = vault.match(/<article[^>]*class="ce-vault-item"[^>]*>[\s\S]*?<\/article>/)[0];
  assert.ok(first.includes('id="' + id + '"'));
  assert.ok(first.includes('2 Jan 2027'));
  assert.ok(first.includes('href="/vault/' + id + '"'));
  assert.match(read('assets/ce-redesign-v2.js'), /"uk-gas-networks-18bn-riio3": \{ label: "Grid"/);

  const page = read('vault/' + id + '.html');
  const main = page.slice(page.indexOf('<main'), page.indexOf('</main>'));
  const copy = main.match(/<div class="vd-copy">([\s\S]*?)<\/div>/)[1];
  const paragraphs = [...copy.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((m) => m[1]);
  const words = paragraphs.join(' ').replace(/<[^>]+>/g, '').trim().split(/\s+/).length;
  assert.ok(words >= 200 && words <= 400, 'explainer has ' + words + ' words');
  assert.match(paragraphs[0], /UK gas networks/i);
  assert.ok(copy.replace(/&amp;/g, '&').includes(sources));
  assert.match(copy, /reduces the increase in bills/);
  assert.ok(main.indexOf('class="vd-side"') < main.indexOf('class="vd-related"'));
  assert.ok(main.includes('data-ce-signup="vault_download" data-ce-card="' + id + '"'));
  assert.ok(existsSync(join(site, 'assets/img/vault/vault-' + id + '-540x675.webp')));
  const related = main.slice(main.indexOf('<section class="vd-related"'), main.indexOf('</section>', main.indexOf('<section class="vd-related"')));
  const links = [...related.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(links.length >= 4 && links.length <= 6);
  assert.ok(links.includes('/vault/uk-energy-bill-breakdown-2027'));
  for (const link of links.filter((l) => l.startsWith('/'))) assert.ok(existsSync(join(site, link.slice(1) + '.html')), link);
  assert.doesNotMatch(main, /[\u2013\u2014]|FORGE|Carlos|Dajin|Ignis|\bIPPs?\b|book a call/i);
});
