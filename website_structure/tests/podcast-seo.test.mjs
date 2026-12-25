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

test('the homepage links to each released episode and its three listening options', () => {
  const home = read('index.html');
  const podcast = read('podcast.html');
  const series = jsonLd(podcast);
  const episodes = [
    ['mat-moakes', 'Mat Moakes', 'RAYdzNAG5bg', '0KeuP2wlTkl1tQ7SGamXse', '1000809345716'],
    ['mike-hewitt', 'Mike Hewitt', 'ZwJplCUwTWg', '1aw3GNxUoBcJh53XDifVI1', '1000809345770'],
    ['sarah-keay-bright', 'Sarah Keay-Bright', 'bKTG_j2zpWQ', '2vH4k5Fj7bfbK59OhnL04W', '1000809345717'],
    ['paul-dorfman', 'Dr Paul Dorfman', 'JXGdf9EMpk8', '6MVrRcmF2DEuT87M69T6mc', '1000809345771']
  ];
  assert.match(home, /class="ce-launch-cta" href="\/podcast"/);
  assert.equal((home.match(/class="ce-launch-flash"/g) ?? []).length, 2);
  assert.doesNotMatch(home + podcast + read('llms.txt'), /Launching Christmas Day|Launching 25 December|episodes arrive on|Preview seven conversations|Coming to Connecting Energy/i);
  assert.doesNotMatch(podcast, /Lingxi Tang|Will Howard|Ed Birkett/);
  assert.doesNotMatch(home, /Ed Birkett/);
  for (const [slug, guest, video, spotify, apple] of episodes) {
    const card = podcast.split('id="' + slug + '"')[1]?.split('</article>')[0];
    assert.ok(card?.includes(guest), guest);
    assert.ok(home.includes('href="/podcast#' + slug + '"'));
    const photo = '/assets/img/podcast/' + slug + '-episode.jpg';
    assert.ok(card.includes(photo) && home.includes(photo));
    assert.ok(readFileSync(join(site, photo)).length > 0);
    const episode = series.episode.find(e => e.url.endsWith('#' + slug));
    assert.ok(episode.name.endsWith(' | ' + guest));
    assert.ok(card.includes(episode.name.split(' | ')[0]));
    assert.equal(episode.datePublished, '2026-12-25');
    assert.equal(episode.sameAs.length, 3);
    for (const id of [video, spotify, apple]) {
      const href = episode.sameAs.find(url => url.endsWith(id));
      assert.ok(href && card.includes('href="' + href + '"'), id);
    }
    assert.doesNotMatch(card.replace(/<details[\s\S]*?<\/details>/g, ''), /<iframe|<video/);
  }
  for (const id of ['mat-moakes-teaser', 'mike-hewitt-teaser']) {
    assert.ok(podcast.includes('id="' + id + '"'));
  }
});
