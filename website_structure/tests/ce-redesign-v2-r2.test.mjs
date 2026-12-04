import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => readFileSync(join(site, name), 'utf8');
const pages = ['index.html', 'podcast.html', 'articles.html', 'vault.html', 'map.html', 'work-with-me.html', 'contact.html'];
const menuLinks = ['/podcast', '/articles', '/vault', '/map', '/work-with-me', '/contact'];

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

test('menu is Podcast, Articles, Vault, UK energy map, Work with me, plus Get in touch as a secondary button', () => {
  for (const page of pages) {
    const nav = overlayNav(read(page));
    const hrefs = [...nav.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(hrefs, menuLinks, page);
    assert.match(nav, />Podcast</);
    assert.match(nav, />Articles</);
    assert.match(nav, />Vault</);
    assert.match(nav, />UK energy map</);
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
  assert.match(listen, /Listen to the podcast on/);
  assert.match(listen, /<a class="ce-listen-logo[^"]*" href="https:\/\/www\.youtube\.com\/@ConnectingEnergyPodcast"/);
  assert.doesNotMatch(listen, /ce-listen-logo-soon|coming soon<\/span>/, 'no greyed-out or coming-soon note');
  assert.equal((listen.match(/<a class="ce-listen-logo ce-listen-logo-(spotify|apple)" href="\/podcast"/g) || []).length, 2, 'Spotify and Apple link to /podcast');
  assert.doesNotMatch(listen, /spotify\.com|podcasts\.apple\.com/);
});

test('guest form sits in the homepage right column and on the podcast page, posting to the guest API', () => {
  for (const page of ['index.html', 'podcast.html']) {
    const html = read(page);
    assert.match(html, /<form class="ce-guest-form" id="guest-[a-z]+" method="post" action="\/api\/guest" data-guest-form/, page);
    assert.match(html, /Want to appear on the podcast\?/, page);
    for (const field of ['name', 'email', 'organisation', 'role', 'topic', 'linkedin', 'company_website']) {
      assert.match(html, new RegExp(`name="${field}"`), `${page} field ${field}`);
    }
    assert.match(html, /\/assets\/ce-guest\.js\?v=\d/, `${page} guest script`);
  }
  const home = read('index.html');
  const side = home.slice(home.indexOf('<div class="ce-side">'));
  assert.ok(side.indexOf('ce-guest-card') > 0 && side.indexOf('ce-guest-card') < side.indexOf('ce-work-card'), 'guest form then Work with me card in the right column');
  assert.ok(existsSync(join(site, 'api/guest.js')));
  const client = read('assets/ce-guest.js');
  assert.match(client, /mailto:yorik@ignisleadership\.com/);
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
