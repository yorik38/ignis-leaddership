import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => readFileSync(join(site, name), 'utf8');
const pages = [
  {file: 'index.html', path: '/'},
  {file: 'podcast.html', path: '/podcast'},
  {file: 'articles.html', path: '/articles'},
  {file: 'vault.html', path: '/vault'},
  {file: 'map.html', path: '/map'},
  {file: 'work-with-me.html', path: '/work-with-me'},
  {file: 'contact.html', path: '/contact'}
];
const origin = 'https://connecting-energy.com';
const share = '/assets/img/ce-share-card-1200x630.png';

function tag(html, attribute, key) {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return html.match(new RegExp(`<meta ${attribute}="${escaped}" content="([^"]*)"`, 'i'))?.[1];
}

test('share card is a 1200 by 630 PNG under 300 KB', async () => {
  const file = join(site, share.slice(1));
  assert.ok(existsSync(file));
  const buf = readFileSync(file);
  assert.ok(buf.length < 300 * 1024, `share card is ${buf.length} bytes`);
  assert.equal(buf[0], 0x89);
  assert.equal(buf.toString('ascii', 1, 4), 'PNG');
  const {default: sharp} = await import('sharp').catch(() => ({default: null}));
  if (sharp) {
    const info = await sharp(buf).metadata();
    assert.equal(info.width, 1200);
    assert.equal(info.height, 630);
  } else {
    const {execFileSync} = await import('node:child_process');
    const out = execFileSync('python3', ['-c', "from PIL import Image; im=Image.open('" + file + "'); print(im.size[0], im.size[1])"], {encoding: 'utf8'}).trim();
    assert.equal(out, '1200 630');
  }
});

test('every redesign page has unique Connecting Energy metadata, the new share card, and is indexable', () => {
  const sitemap = read('sitemap.xml');
  const robots = read('robots.txt');
  assert.match(robots, /Sitemap: https:\/\/connecting-energy\.com\/sitemap\.xml/);
  assert.doesNotMatch(robots, /Disallow: \/podcast|Disallow: \/vault|Disallow: \/map|Disallow: \/articles|Disallow: \/work-with-me|Disallow: \/contact/);
  const titles = new Set();
  const pageShare = { '/map': '/assets/img/og/og-map-1200x630.png', '/vault': '/assets/img/og/og-vault-1200x630.png', '/podcast': '/assets/img/og/og-podcast-1200x630.png' };
  for (const page of pages) {
    const html = read(page.file);
    const shareImage = pageShare[page.path] || share;
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
    const description = tag(html, 'name', 'description');
    const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
    assert.ok(title && title.length <= 70, `${page.file} title length`);
    assert.ok(description && description.length <= 160, `${page.file} description length ${description && description.length}`);
    assert.equal(canonical, origin + (page.path === '/' ? '/' : page.path));
    assert.ok(!titles.has(title), `duplicate title ${title}`);
    titles.add(title);
    assert.equal(tag(html, 'property', 'og:title'), title);
    assert.equal(tag(html, 'property', 'og:description'), description);
    assert.equal(tag(html, 'property', 'og:url'), canonical);
    assert.equal(tag(html, 'property', 'og:type'), 'website');
    assert.equal(tag(html, 'property', 'og:site_name'), 'Connecting Energy');
    assert.equal(tag(html, 'property', 'og:image'), origin + shareImage);
    assert.equal(tag(html, 'property', 'og:image:width'), '1200');
    assert.equal(tag(html, 'property', 'og:image:height'), '630');
    if (!pageShare[page.path]) assert.equal(tag(html, 'property', 'og:image:alt'), 'Connecting Energy logo');
    assert.equal(tag(html, 'name', 'twitter:card'), 'summary_large_image');
    assert.equal(tag(html, 'name', 'twitter:site'), '@ConnectingEnrgy');
    assert.equal(tag(html, 'name', 'twitter:creator'), '@ConnectingEnrgy');
    assert.equal(tag(html, 'name', 'twitter:image'), origin + shareImage);
    assert.match(tag(html, 'name', 'robots') ?? '', /index/);
    assert.doesNotMatch(html, /noindex/i);
    assert.match(html, /rel="icon" href="\/favicon\.ico\?v=2" sizes="any"/);
    assert.match(html, /rel="apple-touch-icon" href="\/assets\/img\/ce-apple-touch-icon-180\.png\?v=2"/);
    assert.match(html, /rel="icon" href="\/assets\/img\/ce-favicon\.svg\?v=2" type="image\/svg\+xml"/);
    assert.match(sitemap, new RegExp(`<loc>${canonical.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}<\\/loc>`));
    assert.doesNotMatch(html, /[\u2013\u2014]|IPP|book a call|FORGE/i);
  }
});

test('homepage JSON-LD describes Connecting Energy and Yorik Tisseau, podcast page has a PodcastSeries', () => {
  const home = read('index.html');
  const podcast = read('podcast.html');
  const homeLd = JSON.parse(home.match(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/)[1]);
  const nodes = homeLd['@graph'];
  const website = nodes.find((node) => node['@type'] === 'WebSite');
  const person = nodes.find((node) => node['@type'] === 'Person');
  assert.equal(website.name, 'Connecting Energy');
  assert.equal(person.name, 'Yorik Tisseau');
  assert.deepEqual(website.publisher, {'@id': person['@id']});
  assert.deepEqual(person.sameAs, [
    'https://www.linkedin.com/in/yorik-tisseau/',
    'https://x.com/ConnectingEnrgy',
    'https://www.instagram.com/connectingenergy_/',
    'https://www.youtube.com/@ConnectingEnergyPodcast',
    'https://connectingenergy.substack.com'
  ]);
  const app = nodes.find((node) => node['@type'] === 'WebApplication');
  assert.equal(app['@id'], 'https://app.connecting-energy.com/#app');
  assert.deepEqual(app.isPartOf, {'@id': website['@id']});
  assert.deepEqual(app.author, {'@id': person['@id']});
  assert.ok(nodes.every((node) => node['@type'] !== 'Organization'));
  const podcastLd = JSON.parse(podcast.match(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/)[1]);
  assert.equal(podcastLd['@type'], 'PodcastSeries');
  assert.equal(podcastLd.name, 'Connecting Energy');
  assert.equal(podcastLd.author.name, 'Yorik Tisseau');
  assert.deepEqual(podcastLd.sameAs, [
    'https://www.youtube.com/@ConnectingEnergyPodcast',
    'https://podcasts.apple.com/gb/podcast/connecting-energy/id6844244317',
    'https://open.spotify.com/show/18I4TQdVF2LiZjsyaVVILN'
  ]);
});

test('approved welcome email copy is stored in the repo notes only', () => {
  const note = read('CE_WELCOME_EMAIL.md');
  assert.match(note, /Here's your card/);
  assert.match(note, /You're on the list for the map launch/);
  assert.match(note, /connectingenergy\.substack\.com/);
  assert.match(note, /@ConnectingEnergyPodcast/);
  assert.match(note, /Do not create or activate that workflow/);
  assert.match(read('FORMS_SETUP.md'), /Connecting Energy welcome email/);
  assert.doesNotMatch(note, /[\u2013\u2014]/);
});
