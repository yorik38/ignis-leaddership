import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const page = readFileSync(join(site, 'newsletter.html'), 'utf8');
const insights = readFileSync(join(site, 'insights.html'), 'utf8');
const vercel = JSON.parse(readFileSync(join(site, 'vercel.json'), 'utf8'));
const { signupPlacement } = extractPlacement();

const title = "Signal: weekly commercial insight for energy developers";
const metaDescription = "Weekly for energy developers: what's changing in renewables, the grid and data centre demand, and what it means for strategy, winning work, delivery and agentic AI.";
const description = "Signal is a weekly newsletter for energy developers on what's changing in renewables, the grid and data centre demand, and what it means for strategy, winning work, delivery to financial close and agentic AI. One focused analysis each week, plus the monthly Market Monitor.";
const url = 'https://www.ignisleadership.com/newsletter';
const image = 'https://www.ignisleadership.com/assets/img/signal-share-card-1200x630.png';
const alt = "Signal. Newsletter. What's changing in energy, and what it means commercially.";

function tag(html, attribute, key) {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return html.match(new RegExp(`<meta ${attribute}="${escaped}" content="([^"]*)"`, 'i'))?.[1];
}

function extractPlacement() {
  const source = readFileSync(join(site, 'assets/capability.js'), 'utf8');
  const start = source.indexOf('function signupPlacement');
  const end = source.indexOf('document.querySelectorAll', start);
  return new Function(`${source.slice(start, end)} return {signupPlacement};`)();
}

test('the old newsletter route redirects to the homepage signup and issue links still resolve', () => {
  assert.deepEqual(vercel.redirects.find((route) => route.source === '/newsletter'), {
    source: '/newsletter',
    destination: '/#newsletter',
    permanent: true
  });
  assert.equal(vercel.redirects.find((route) => route.source === '/newsletter/:slug')?.destination, '/insights/:slug');
  const homepage = readFileSync(join(site, 'index.html'), 'utf8');
  const sitemap = readFileSync(join(site, 'sitemap.xml'), 'utf8');
  assert.match(homepage, /<section[^>]*id="newsletter"[\s\S]*?<form[^>]*action="\/api\/subscribe"/);
  assert.doesNotMatch(sitemap, /<loc>https:\/\/connecting-energy\.com\/newsletter<\/loc>/);
});

test('newsletter share tags describe Signal and point at this URL', () => {
  const head = page.slice(0, page.indexOf('</head>'));
  assert.equal(head.match(/<title>([^<]+)<\/title>/)?.[1], title);
  assert.equal(metaDescription.length, 164);
  assert.equal(tag(head, 'name', 'description'), metaDescription);
  assert.equal(head.match(/<link rel="canonical" href="([^"]+)"/)?.[1], url);
  assert.equal(tag(head, 'property', 'og:title'), title);
  assert.equal(tag(head, 'property', 'og:description'), description);
  assert.equal(tag(head, 'property', 'og:url'), url);
  assert.equal(tag(head, 'property', 'og:image'), image);
  assert.equal(tag(head, 'property', 'og:image:width'), '1200');
  assert.equal(tag(head, 'property', 'og:image:height'), '630');
  assert.equal(tag(head, 'property', 'og:image:alt'), alt);
  assert.equal(tag(head, 'name', 'twitter:title'), title);
  assert.equal(tag(head, 'name', 'twitter:description'), description);
  assert.equal(tag(head, 'name', 'twitter:image'), image);
  assert.equal(tag(head, 'name', 'twitter:image:alt'), alt);
  assert.equal(tag(head, 'name', 'author'), 'Yorik Tisseau');
  assert.equal(tag(head, 'property', 'article:author'), 'https://www.linkedin.com/in/yorik-tisseau/');
  assert.equal(head.split(url).length - 1 >= 3, true);
  assert.doesNotMatch(head, /signal-gate2-cover|\/insights"|og-social-card/);
});

test('the share card is 1200 by 630 and the supplied master is kept beside it', () => {
  const png = require('node:fs').readFileSync(join(site, 'assets/img/signal-share-card-1200x630.png'));
  const master = require('node:fs').readFileSync(join(site, 'assets/img/signal-share-card.png'));
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);
  assert.equal(master.readUInt32BE(16), 1920);
  assert.equal(master.readUInt32BE(20), 1080);
});

test('Insights landing uses the standing Signal share card, and issue covers stay on their own images', () => {
  const insightsImage = 'https://www.ignisleadership.com/assets/img/signal-share-card-1200x630-v2.png';
  const insightsAlt = "Signal newsletter. What's moving in energy this week, and the commercial take.";
  assert.equal(tag(insights, 'property', 'og:image'), insightsImage);
  assert.equal(tag(insights, 'property', 'og:image:width'), '1200');
  assert.equal(tag(insights, 'property', 'og:image:height'), '630');
  assert.equal(tag(insights, 'property', 'og:image:alt'), insightsAlt);
  assert.equal(tag(insights, 'name', 'twitter:image'), insightsImage);
  assert.equal(tag(insights, 'name', 'twitter:image:alt'), insightsAlt);
  assert.equal(tag(insights, 'property', 'og:title'), 'Signal: weekly commercial insight for energy developers | Ignis Leadership');
  assert.equal(tag(insights, 'property', 'og:description'), description);
  assert.equal(tag(insights, 'property', 'og:url'), 'https://www.ignisleadership.com/insights');
  const card = require('node:fs').readFileSync(join(site, 'assets/img/signal-share-card-1200x630-v2.png'));
  const newsletterCard = require('node:fs').readFileSync(join(site, 'assets/img/signal-share-card-1200x630.png'));
  assert.equal(card.readUInt32BE(16), 1200);
  assert.equal(card.readUInt32BE(20), 630);
  assert.equal(Buffer.compare(card, newsletterCard) === 0, false);
  const issue = readFileSync(join(site, 'insights/who-powers-the-next-data-centre.html'), 'utf8');
  assert.match(tag(issue, 'property', 'og:image'), /signal-3-who-powers-data-centre-v2\.png/);
  assert.equal(tag(issue, 'property', 'og:image:width'), '1920');
  assert.equal(tag(issue, 'property', 'og:image:height'), '1080');
  assert.doesNotMatch(issue, /signal-share-card/);
  const body = page.slice(page.indexOf('</head>'));
  assert.match(body, /signal-3-who-powers-data-centre-v2\.png/);
  assert.doesNotMatch(body, /signal-share-card/);
  const insightsHead = insights.slice(0, insights.indexOf('</head>'));
  const insightsBody = insights.slice(insights.indexOf('</head>'));
  assert.match(insightsBody, /signal-3-who-powers-data-centre-v2\.png/);
  assert.match(insightsBody, /signal-4-pause-before-ar9\.png/);
  assert.match(insightsBody, /signal-5-cover\.png/);
  assert.doesNotMatch(insightsHead, /signal-4-pause-before-ar9/);
  assert.doesNotMatch(insightsHead, /signal-5-cover/);
  assert.doesNotMatch(insightsBody, /signal-share-card/);
  assert.match(body, /signal-4-pause-before-ar9\.png/);
  assert.match(body, /signal-5-cover\.png/);
});

test('a signup on /newsletter is recorded as the newsletter page', () => {
  const form = page.slice(page.indexOf('class="signal-signup-form"'), page.indexOf('signal-signup-success'));
  assert.match(form, /data-signup-placement="newsletter"/);
  const element = { dataset: {}, classList: { contains: () => false }, closest: () => null };
  globalThis.window = { location: { pathname: '/newsletter' } };
  assert.equal(signupPlacement(element), 'newsletter');
  element.dataset.signupPlacement = 'newsletter';
  globalThis.window.location.pathname = '/insights';
  assert.equal(signupPlacement(element), 'newsletter');
  delete globalThis.window;
});
