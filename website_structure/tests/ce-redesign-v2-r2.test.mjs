import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => readFileSync(join(site, name), 'utf8');
const pages = ['index.html', 'podcast.html', 'articles.html', 'vault.html', 'app.html', 'work-with-me.html', 'contact.html'];
const menuLinks = ['/podcast', '/articles', 'https://app.connecting-energy.com/', '/vault', '/work-with-me', '/contact'];

function overlayNav(html) {
  const start = html.indexOf('<nav class="overlay-nav');
  return html.slice(start, html.indexOf('</nav>', start));
}

test('header and menu use the horizontal Connecting Energy logo', () => {
  for (const page of pages) {
    const html = read(page);
    assert.match(html, /class="wordmark ce-wordmark"/, `${page} header logo`);
    assert.match(html, /src="\/assets\/img\/connecting-energy-logo-horizontal\.svg"/, `${page} colour lockup`);
    assert.match(html, /src="\/assets\/img\/connecting-energy-logo-horizontal-white\.svg"/, `${page} white lockup`);
  }
  for (const f of ['assets/img/connecting-energy-logo-horizontal.svg', 'assets/img/connecting-energy-logo-horizontal-white.svg']) {
    assert.ok(existsSync(join(site, f)), f);
    const vb = read(f).match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
    assert.ok(vb[2] / vb[3] > 5, `${f} is horizontal`);
  }
});

test('desktop and mobile menus put the free Energy App before Vault', () => {
  for (const page of pages) {
    const html = read(page);
    const nav = overlayNav(html);
    const desktop = html.match(/<nav class="ce-desktop-nav"[^>]*>([\s\S]*?)<\/nav>/)[1];
    const desktopHrefs = [...desktop.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(desktopHrefs, menuLinks, page);
    const hrefs = [...nav.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(hrefs, menuLinks, page);
    assert.match(nav, />Podcast</);
    assert.match(nav, />Articles</);
    assert.match(nav, />Vault</);
    assert.match(nav, />Electricity map</);
    assert.match(nav, />Work with me</);
    assert.match(nav, /class="ce-overlay-contact ce-overlay-btn" href="\/contact"(?: aria-current="page")?>Get in touch</);
  }
});

test('hero drops the eyebrow, shows the logo beside the copy and lists where to listen', () => {
  const home = read('index.html');
  const hero = home.slice(home.indexOf('class="ce-hero'), home.indexOf('class="ce-follow"'));
  assert.doesNotMatch(hero, /A podcast and Substack by Yorik Tisseau/);
  assert.match(hero, /class="ce-hero-brand"/);
  assert.match(hero, /class="ce-hero-brand"[\s\S]*?src="\/assets\/img\/connecting-energy-logo\.svg"/, 'hero uses the stacked logo');
  const listen = hero.slice(hero.indexOf('ce-hero-listen'));
  assert.match(listen, /Follow the podcast on/);
  assert.match(listen, /<a class="ce-listen-logo[^"]*" href="https:\/\/www\.youtube\.com\/@ConnectingEnergyPodcast"/);
  assert.doesNotMatch(listen, /coming soon|launching soon/i);
  assert.equal((listen.match(/<a class="ce-listen-logo /g) || []).length, 3, 'all three platforms are linked');
  assert.match(listen, /href="https:\/\/open\.spotify\.com\/show\/18I4TQdVF2LiZjsyaVVILN"/);
  assert.match(listen, /href="https:\/\/podcasts\.apple\.com\/gb\/podcast\/connecting-energy\/id6844244317"/);
});

test('the podcast guest invitation opens a prefilled email from either page', () => {
  for (const page of ['index.html', 'podcast.html']) {
    const html = read(page);
    const invite = html.match(/<section class="ce-guest-invite" id="guest"[^>]*>([\s\S]*?)<\/section>/)[1];
    assert.match(invite, /Come on the podcast/);
    assert.match(invite, /mailto:yorik@connecting-energy\.com\?subject=Connecting%20Energy%20podcast/);
    assert.match(invite, /body=/);
    assert.match(invite, /My%20LinkedIn%20profile/);
    assert.doesNotMatch(html, /data-guest-form|ce-guest\.js/);
  }
  assert.ok(existsSync(join(site, 'api/guest.js')));
});

test('podcast and articles pages exist and link to Substack', () => {
  const podcast = read('podcast.html');
  assert.match(podcast, /href="https:\/\/connectingenergy\.substack\.com\/subscribe"/);
  assert.match(podcast, /class="ce-card ce-podcast-card"/);
  const articles = read('articles.html');
  assert.match(articles, /data-ce-feed="articles"/);
  assert.match(articles, /href="https:\/\/connectingenergy\.substack\.com/);
  assert.ok((articles.match(/class="ce-article"/g) || []).length >= 6, 'snapshot of long reads');
  assert.match(read('assets/ce-redesign-v2.js'), /mode === "articles"/);
});

test('Work with me page covers the five offers and ends with Get in touch', () => {
  const wwm = read('work-with-me.html');
  for (const heading of ['Speaking engagements', 'Advisory work', 'Board advisor roles', 'International energy transition', 'Podcast sponsorship']) {
    assert.ok(wwm.includes(`>${heading}<`), heading);
  }
  assert.match(wwm, /Invite Yorik to speak at your event, conference or team session\./);
  assert.doesNotMatch(wwm, /Paid engagements|Free engagements|paid or free engagement/);
  const close = wwm.slice(wwm.indexOf('class="ce-close"'));
  assert.match(close, /href="\/contact#enquire"/);
  assert.doesNotMatch(wwm, /Bouygues|\bRWE\b|\bbp\b|since 20\d\d/i, 'no borrowed credentials');
});

test('round 2 files keep house rules', () => {
  for (const f of [...pages, 'assets/ce-guest.js', 'assets/ce-redesign-v2.css', 'assets/ce-redesign-v2.js']) {
    const text = read(f);
    assert.doesNotMatch(text, /[\u2013\u2014]/, `${f} has an en or em dash`);
    assert.doesNotMatch(text, /FORGE|Carlos|Dajin/, `${f} names a banned term`);
    assert.doesNotMatch(text, /book a call/i, `${f} says book a call`);
    assert.doesNotMatch(text, /facebook/i, `${f} mentions Facebook`);
  }
});
