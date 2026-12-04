import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => readFileSync(join(site, name), 'utf8');
const pages = ['index.html', 'podcast.html', 'articles.html', 'vault.html', 'map.html', 'work-with-me.html', 'contact.html'];
const css = read('assets/ce-redesign-v2.css');

test('hero listen icons are brand symbols in brand colour, all clickable, no coming-soon note', () => {
  const home = read('index.html');
  const listen = home.slice(home.indexOf('<ul class="ce-listen-logos">'), home.indexOf('</ul>', home.indexOf('<ul class="ce-listen-logos">')));
  assert.match(listen, /ce-listen-logo-spotify" href="\/podcast"/);
  assert.match(listen, /ce-listen-logo-apple" href="\/podcast"/);
  assert.match(listen, /ce-listen-logo-youtube" href="https:\/\/www\.youtube\.com\/@ConnectingEnergyPodcast"/);
  assert.match(listen, /TODO: add the Connecting Energy Spotify show URL/);
  assert.match(listen, /TODO: add the Connecting Energy Apple Podcasts show URL/);
  assert.match(listen, /<path d="M5\.34 0A5\.328 5\.328 0 000 5\.34v13\.32/, 'Apple Podcasts symbol');
  assert.doesNotMatch(home, /Spotify and Apple Podcasts coming soon/);
  assert.doesNotMatch(listen, /ce-listen-logo-soon/);
  assert.match(css, /\.ce-listen-logo-spotify \.ce-icon\{fill:#1ED760\}/);
  assert.match(css, /\.ce-listen-logo-apple \.ce-icon\{fill:#9933CC\}/);
  assert.match(css, /\.ce-listen-logo-youtube \.ce-icon\{fill:#FF0000\}/);
});

test('hero brand uses the stacked logo; the one-line lockup stays in the header', () => {
  const home = read('index.html');
  const brand = home.slice(home.indexOf('<div class="ce-hero-brand">'), home.indexOf('</div>', home.indexOf('<div class="ce-hero-brand">')));
  assert.match(brand, /src="\/assets\/img\/connecting-energy-logo\.svg"/);
  assert.doesNotMatch(brand, /horizontal/);
});

test('follow strip pills keep their names and carry brand-colour icon classes', () => {
  for (const page of ['index.html', 'podcast.html']) {
    const html = read(page);
    const strip = html.slice(html.indexOf('<ul class="ce-platforms">'), html.indexOf('</ul>', html.indexOf('<ul class="ce-platforms">')));
    for (const [cls, name] of [['substack', 'Substack'], ['linkedin', 'LinkedIn'], ['x', 'X'], ['instagram', 'Instagram'], ['youtube', 'YouTube']]) {
      assert.match(strip, new RegExp(`ce-brand-${cls}"[^>]*>[\\s\\S]*?<span>${name}</span>`), `${page} ${name}`);
    }
  }
});

test('homepage podcast section: compact card left, about text and listen links right', () => {
  const home = read('index.html');
  const sec = home.slice(home.indexOf('id="podcast"'), home.indexOf('</section>', home.indexOf('id="podcast"')));
  assert.ok(sec.indexOf('ce-podcast-card') < sec.indexOf('ce-podcast-copy'), 'card before text');
  assert.match(sec, /class="ce-podcast-layout"/);
  assert.match(sec, />Launching soon</);
  assert.match(sec, /Making the transition work faster, together!/);
  assert.doesNotMatch(sec, /ce-podcast-host|Host, Connecting Energy/);
  assert.match(sec, /How do we make the transition work faster when the whole energy system has to move together\?/);
  assert.match(sec, /people working across generation, the grid and demand/);
  assert.match(sec, /<div class="ce-listen ce-listen-light">/);
  assert.doesNotMatch(read('podcast.html'), /ce-podcast-host|Host, Connecting Energy|ce-listen-host/);
});

test('one horizontal lockup at one size in header, dark state, menu and footer', () => {
  const colour = read('assets/img/connecting-energy-logo-horizontal.svg');
  const white = read('assets/img/connecting-energy-logo-horizontal-white.svg');
  const vb = (s) => s.match(/viewBox="([^"]+)"/)[1];
  assert.equal(vb(white), vb(colour), 'white and colour lockups share a viewBox');
  const strip = (s) => s.replace(/fill="#[0-9A-Fa-f]{6}"/g, '');
  assert.equal(strip(white), strip(colour), 'only fills differ');
  for (const page of pages) {
    const html = read(page);
    assert.match(html, /<img class="ce-footer-logo" src="\/assets\/img\/connecting-energy-logo-horizontal\.svg"/, `${page} footer lockup`);
  }
  assert.match(css, /\.ce-page \.ce-wordmark-logo\{height:30px\}/);
  assert.match(css, /\.ce-page \.ce-footer-logo\{display:block;width:auto;height:30px\}/);
});

test('menu marks the current page and shows Get in touch as a button', () => {
  for (const page of pages) {
    const html = read(page);
    const nav = html.slice(html.indexOf('<nav class="overlay-nav'), html.indexOf('</nav>', html.indexOf('<nav class="overlay-nav')));
    const current = [...nav.matchAll(/<a\b[^>]*>/g)]
      .map((m) => m[0])
      .filter((tag) => /aria-current="page"/.test(tag))
      .map((tag) => (tag.match(/href="([^"]+)"/) || [])[1])
      .filter(Boolean);
    const expected = page === 'index.html' ? [] : ['/' + page.replace('.html', '')];
    assert.deepEqual(current, expected, page);
    assert.match(nav, /class="ce-overlay-contact ce-overlay-btn" href="\/contact"(?: aria-current="page")?>Get in touch</);
  }
  assert.match(css, /\.ce-overlay-nav \.ce-overlay-btn\{/);
});
