import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => readFileSync(join(site, name), 'utf8');
const jsonLd = (html) => JSON.parse(html.match(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/)[1]);

test('podcast index links to the launch trailer and identifies its external series profiles', () => {
  const html = read('podcast.html');
  const data = jsonLd(html);
  assert.match(html, /href="\/podcast\/launch-trailer"/);
  assert.equal(data['@id'], 'https://connecting-energy.com/podcast#series');
  assert.ok(data.sameAs.includes('https://open.spotify.com/show/18I4TQdVF2LiZjsyaVVILN'));
  assert.ok(data.sameAs.includes('https://podcasts.apple.com/gb/podcast/connecting-energy/id6844244317'));
  assert.match(html, /class="ce-podcast-hero-grid"/);
  assert.match(html, /class="ce-latest-episode"/);
  assert.match(html, /class="ce-episode-thumb"/);
  assert.match(html, /data-episode-more/);
});

test('launch trailer has complete PodcastEpisode data and visible episode content', () => {
  const html = read('podcast/launch-trailer.html');
  const data = jsonLd(html);
  const description = html.match(/<meta name="description" content="([^"]+)"/)?.[1] ?? '';
  assert.equal(data['@type'], 'PodcastEpisode');
  assert.equal(data.partOfSeries.url, 'https://connecting-energy.com/podcast');
  assert.equal(data.datePublished, '2026-12-07');
  assert.equal(data.associatedMedia['@type'], 'VideoObject');
  assert.match(data.associatedMedia.embedUrl, /riverside\.fm/);
  assert.equal(data.contributor.sameAs, 'https://www.linkedin.com/in/yorik-tisseau/');
  assert.ok(description.length >= 145 && description.length <= 160, `description length ${description.length}`);
  assert.match(html, /<h2>About the trailer<\/h2>/);
  assert.match(html, /<h2>What the podcast will explore<\/h2>/);
  assert.match(html, /open\.spotify\.com\/show\/18I4TQdVF2LiZjsyaVVILN/);
  assert.match(html, /podcasts\.apple\.com\/gb\/podcast\/connecting-energy\/id6844244317/);
});

test('podcast episode is included in the sitemap', () => {
  assert.match(read('sitemap.xml'), /<loc>https:\/\/connecting-energy\.com\/podcast\/launch-trailer<\/loc>/);
});

test('homepage and podcast page promote the Christmas Day launch lineup', () => {
  const home = read('index.html');
  const podcast = read('podcast.html');
  const launchGuests = ['Mat Moakes', 'Mike Hewitt', 'Sarah Keay-Bright', 'Paul Dorfman'];

  assert.match(home, /The first four episodes arrive on 25 December 2026/);
  assert.match(home, /class="ce-launch-more">[\s\S]*class="ce-launch-cta" href="\/podcast">[\s\S]*Explore the podcast[\s\S]*<\/a>/);
  assert.equal((home.match(/class="ce-launch-flash"/g) ?? []).length, 2);
  assert.equal((home.match(/class="ce-launch-card-link" href="\/podcast"/g) ?? []).length, 4);
  assert.equal((home.match(/class="ce-launch-card-action">View episode details<\/span>/g) ?? []).length, 4);
  assert.match(podcast, /Launching 25 December 2026/);
  for (const guest of launchGuests) {
    assert.match(home, new RegExp(guest));
    assert.match(podcast, new RegExp(guest));
  }
  assert.match(podcast, /Sarah Keay-Bright/);
  assert.match(podcast, /Paul Dorfman/);
  assert.match(podcast, /Lingxi Tang/);
  assert.match(podcast, /Will Howard/);
  assert.doesNotMatch(home, /Ed Birkett/);
  assert.doesNotMatch(podcast, /Ed Birkett/);

  const thumbnails = [
    'mat-moakes-launch-2026.jpg',
    'mike-hewitt-launch-2026.jpg',
    'sarah-keay-bright-launch-2026.jpg',
    'paul-dorfman-launch-2026.jpg',
    'will-howard-weather-grid.jpg',
    'lingxi-tang-fusion-costs.jpg',
  ];
  for (const thumbnail of thumbnails) {
    assert.ok(readFileSync(join(site, 'assets', 'img', 'podcast', thumbnail)).length > 0);
  }
});
