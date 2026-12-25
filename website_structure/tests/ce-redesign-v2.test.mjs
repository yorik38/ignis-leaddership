import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => readFileSync(join(site, name), 'utf8');
const pages = ['index.html', 'vault.html', 'app.html'];

test('Connecting Energy homepage runs hero, follow strip, podcast card, value block', () => {
  const home = read('index.html');
  const hero = home.indexOf('class="ce-hero"');
  const follow = home.indexOf('class="ce-follow"');
  const podcast = home.indexOf('id="podcast"');
  const values = home.indexOf('class="ce-section ce-values"');
  assert.ok(hero > 0 && follow > hero && podcast > follow && values > podcast, 'section order');
  assert.match(home, /<h1 id="ce-hero-title">Making the transition work faster, together!<\/h1>/);
  assert.match(home, /class="ce-card ce-podcast-card[ "]/);
  assert.match(home, /yorik-green-portrait\.jpg/);
  assert.match(home, /class="ce-podcast-title">Making the transition<br> <span class="ce-podcast-tagline-line"><u>work<\/u> faster, together!</);
  assert.match(home, /class="ce-value-grid"/);
  for (const label of ['Latest long reads', 'Energy App [FREE]', 'The vault', 'Latest news']) assert.ok(home.includes(label), label);
  assert.match(home, /href="\/app"/);
  assert.match(home, /class="ce-card ce-side-card ce-link-card" href="\/app">\s*<div>\s*<h3>Energy App \[FREE\]<\/h3>/);
  assert.match(home, /href="\/vault"/);
});

test('follow links use only confirmed platform URLs and never show Facebook', () => {
  for (const page of pages) {
    const html = read(page);
    assert.doesNotMatch(html, /facebook/i, `${page} mentions Facebook`);
    assert.match(html, /href="https:\/\/connectingenergy\.substack\.com(\/subscribe)?"/);
    assert.match(html, /href="https:\/\/www\.linkedin\.com\/in\/yorik-tisseau\/"/);
    assert.match(html, /href="https:\/\/x\.com\/ConnectingEnrgy"/);
    assert.match(html, /href="https:\/\/www\.youtube\.com\/@ConnectingEnergyPodcast"/);
    assert.match(html, /<a class="ce-brand-instagram" href="https:\/\/www\.instagram\.com\/connectingenergy_\/"/);
  }
  assert.match(read('index.html'), /<a class="ce-platform ce-brand-instagram" href="https:\/\/www\.instagram\.com\/connectingenergy_\/"/);
});

test('podcast buttons link to the published channels without launch placeholders', () => {
  for (const file of ['index.html', 'podcast.html']) {
    const html = read(file);
    const listen = html.slice(html.indexOf('<ul class="ce-listen-list">'));
    const block = listen.slice(0, listen.indexOf('</ul>'));
    assert.match(block, /<a class="ce-listen-item" href="https:\/\/www\.youtube\.com\/@ConnectingEnergyPodcast"/);
    assert.match(block, /<a class="ce-listen-item" href="https:\/\/connectingenergy\.substack\.com"/);
    assert.doesNotMatch(block, /coming soon|launching soon/i);
    assert.equal((block.match(/<a class="ce-listen-item"/g) || []).length, 2, 'Only YouTube and Substack are linked');
  }
});

test('vault page offers 39 cards, including two MP4s, with downloads on disk', () => {
  const vault = read('vault.html');
  assert.equal((vault.match(/class="ce-vault-item[ "]/g) || []).length, 39);
  const png = [...vault.matchAll(/href="(\/assets\/img\/vault\/[^"]+-1080x1350\.png)" download=/g)].map((m) => m[1]);
  assert.equal(new Set(png).size, 37);
  for (const href of png) assert.ok(existsSync(join(site, href)), href);
  assert.match(vault, /href="\/assets\/img\/vault\/vault-battery-decade\.mp4" download="connecting-energy-battery-decade\.mp4"/);
  assert.ok(existsSync(join(site, 'assets/img/vault/vault-battery-decade.mp4')));
  const videos = [...vault.matchAll(/<source src="([^"]+\.mp4)" type="video\/mp4">/g)].map((match) => match[1]);
  assert.equal(new Set(videos).size, 2);
  for (const href of videos) {
    assert.ok(existsSync(join(site, href)), href);
    assert.ok(vault.includes('href="' + href + '" download='));
  }
  const thumbs = [...vault.matchAll(/src="(\/assets\/img\/vault\/[^"]+-540x675\.webp)"/g)].map((match) => match[1]);
  assert.equal(new Set(thumbs).size, 37);
  for (const href of thumbs) assert.ok(existsSync(join(site, href)), href);
  for (const gone of ['vault-who-pays', 'vault-supply-risk', 'vault-ar8-offshore', 'vault-ijv']) {
    assert.equal(vault.includes(gone), false, gone);
    assert.equal(existsSync(join(site, `assets/img/vault/${gone}-1080x1350.png`)), false, gone);
  }
});

test('vault filters cover every card and expose accessible category controls', () => {
  const vault = read('vault.html');
  const script = read('assets/ce-redesign-v2.js');
  for (const filter of ['all', 'grid', 'offshore-wind', 'storage', 'energy-market', 'nuclear', 'energy-system']) {
    assert.match(vault, new RegExp(`data-vault-filter="${filter}"`));
  }
  assert.match(vault, /Filter by topic/);
  assert.match(vault, /role="group" aria-labelledby="vault-filter-heading"/);
  assert.match(vault, /All \(<span data-filter-count><\/span>\)/);
  assert.match(vault, /data-vault-filter-status aria-live="polite"/);
  const slugs = [...vault.matchAll(/data-ce-card="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(slugs.length, 39);
  for (const slug of slugs) assert.match(script, new RegExp(`"${slug}"\\s*:`), slug);
  assert.match(script, /ce-vault-topic/);
  assert.match(script, /item\.hidden = filteredOut/);
  assert.match(script, /classList\.toggle\("is-filtered-out", filteredOut\)/);
  assert.match(script, /replace\(\/\\s\*\\\(\$\/[^;]+\.trim\(\)/);
});

test('app page presents Live, Europe and Great Britain and links to the live product', () => {
  const app = read('app.html');
  assert.match(app, /<h1 id="app-title">Energy Map &amp; Intelligence App <span class="ce-app-free">\[FREE\]<\/span><\/h1>/);
  assert.match(app, /Explore connected energy systems, from individual projects and company portfolios/);
  assert.match(app, /href="https:\/\/app\.connecting-energy\.com\/" data-app-launch>Explore the app<\/a>/);
  assert.doesNotMatch(app, /data-ce-signup="map_launch"|Get notified at launch/);
  assert.match(app, /class="ce-app-entry-grid"/);
  assert.match(app, /class="ce-app-preview"/);
  assert.match(app, /europe-energy-grid-map\.jpg/);
  assert.match(app, /Projects, grids and live systems/);
  assert.match(app, /What is happening now\?/);
  assert.match(app, /How do countries compare\?/);
  assert.match(app, /What sits behind the system\?/);
  assert.match(app, /static\/europe-generation\.html/);
  assert.match(app, /static\/projects\.html/);
  assert.doesNotMatch(app, /ce-back|class="ce-status"|Back to home/);
});

test('app is canonical and legacy map URLs redirect permanently', () => {
  const redirects = JSON.parse(read('vercel.json')).redirects;
  for (const source of ['/map', '/map.html']) {
    assert.deepEqual(redirects.find((rule) => rule.source === source), {
      source,
      destination: '/app',
      permanent: true
    });
  }
  const sitemap = read('sitemap.xml');
  assert.match(sitemap, /https:\/\/connecting-energy\.com\/app/);
  assert.doesNotMatch(sitemap, /https:\/\/connecting-energy\.com\/map/);
});

test('new pages keep house rules: UK spelling, no dashes, no FORGE, no Carlos or Dajin', () => {
  for (const page of [...pages, 'assets/ce-redesign-v2.css', 'assets/ce-redesign-v2.js']) {
    const text = read(page);
    assert.doesNotMatch(text, /[\u2013\u2014]/, `${page} has an en or em dash`);
    assert.doesNotMatch(text, /FORGE|Carlos|Dajin/, `${page} names a banned term`);
    assert.doesNotMatch(text, /book a call/i, `${page} says book a call`);
  }
});

test('Substack feed exposes a kind=all list and keeps the long read default', () => {
  const api = read('api/substack-feed.js');
  assert.match(api, /kind === "all"/);
  assert.match(api, /minWords: 0, limit: 12/);
  assert.match(read('assets/ce-redesign-v2.js'), /\?kind=all/);
});
