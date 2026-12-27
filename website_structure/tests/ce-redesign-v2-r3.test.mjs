import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => readFileSync(join(site, name), 'utf8');
const pages = ['index.html', 'podcast.html', 'articles.html', 'vault.html', 'app.html', 'work-with-me.html', 'contact.html'];
const css = read('assets/ce-redesign-v2.css');

test('hero links all three podcast logos and labels the icon-only links', () => {
  const home = read('index.html');
  const listen = home.slice(home.indexOf('<ul class="ce-listen-logos">'), home.indexOf('</ul>', home.indexOf('<ul class="ce-listen-logos">')));
  assert.match(listen, /ce-listen-logo-youtube" href="https:\/\/www\.youtube\.com\/@ConnectingEnergyPodcast"/);
  assert.match(listen, /<a class="ce-listen-logo ce-listen-spotify" href="[^"]+"[^>]*aria-label="Connecting Energy on Spotify"/);
  assert.match(listen, /<a class="ce-listen-logo ce-listen-apple" href="[^"]+"[^>]*aria-label="Connecting Energy on Apple Podcasts"/);
  assert.doesNotMatch(listen, /coming soon|launching soon/i);
  assert.match(css, /\.ce-listen-logo-youtube \.ce-icon\{fill:#FF0000\}/);
});

test('hero brand uses the stacked logo; the one-line lockup stays in the header', () => {
  const home = read('index.html');
  const brand = home.slice(home.indexOf('<div class="ce-hero-brand">'), home.indexOf('</div>', home.indexOf('<div class="ce-hero-brand">')));
  assert.match(brand, /src="\/assets\/img\/connecting-energy-logo\.svg"/);
  assert.doesNotMatch(brand, /horizontal/);
});

test('follow strip keeps the wider brand channels and leaves podcast platforms in the hero', () => {
  for (const page of ['index.html', 'podcast.html']) {
    const html = read(page);
    const strip = html.slice(html.indexOf('<ul class="ce-platforms">'), html.indexOf('</ul>', html.indexOf('<ul class="ce-platforms">')));
    for (const [cls, name] of [['substack', 'Substack'], ['linkedin', 'LinkedIn'], ['x', 'X'], ['instagram', 'Instagram']]) {
      assert.match(strip, new RegExp(`ce-brand-${cls}"[^>]*>[\\s\\S]*?<span>${name}</span>`), `${page} ${name}`);
    }
    assert.doesNotMatch(strip, /ce-brand-(?:youtube|spotify|apple)/, `${page} repeats podcast platforms`);
  }
});

test('mobile episode preview uses a bounded photographic thumbnail', () => {
  const podcast = read('podcast.html');
  assert.match(podcast, /class="ce-episode-thumb" src="\/assets\/img\/yorik-green-portrait\.jpg"/);
  const episodeCss = read('assets/podcast-episodes.css');
  assert.match(episodeCss, /\.ce-episode-thumb\s*\{[\s\S]*?max-height:\s*6\.75rem/);
  assert.match(episodeCss, /@media \(max-width: 480px\)[\s\S]*?\.ce-episode-thumb\s*\{[\s\S]*?max-height:\s*7\.3rem/);
});

test('homepage podcast section: compact card left, about text and listen links right', () => {
  const home = read('index.html');
  const sec = home.slice(home.indexOf('id="podcast"'), home.indexOf('</section>', home.indexOf('id="podcast"')));
  assert.ok(sec.indexOf('ce-podcast-card') < sec.indexOf('ce-podcast-copy'), 'card before text');
  assert.match(sec, /class="ce-podcast-layout"/);
  assert.doesNotMatch(sec, /launching soon/i);
  assert.match(sec.replace(/<[^>]+>/g, ""), /Making the transition work faster, together!/);
  assert.doesNotMatch(sec, /ce-podcast-host|Host, Connecting Energy/);
  assert.match(sec, /How do we make the transition work faster when the whole energy system has to move together\?/);
  assert.match(sec, /affordability, security of supply and sustainability/);
  assert.match(sec, /they are different sides of the same coin/);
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
  const chrome = read('assets/site-chrome.css');
  assert.match(chrome, /--ce-wordmark-width: clamp\(144px, 14vw, 192px\)/);
  assert.match(chrome, /--ce-wordmark-width: clamp\(120px, 35vw, 144px\)/);
  assert.match(chrome, /\.ce-wordmark-logo,\s*\.ce-footer-logo,\s*\.footer-brand img\s*\{[^}]*width: var\(--ce-wordmark-width\)/);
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
    const expected = ['index.html','app.html'].includes(page) ? [] : ['/' + page.replace('.html', '')];
    assert.deepEqual(current, expected, page);
    assert.match(nav, /class="ce-overlay-contact ce-overlay-btn" href="\/contact"(?: aria-current="page")?>Get in touch</);
  }
  assert.match(css, /\.ce-overlay-nav \.ce-overlay-btn\{/);
});
