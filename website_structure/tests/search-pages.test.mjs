import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => readFileSync(join(site, name), 'utf8');
const graph = (html) => JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
const episodes = JSON.parse(read('scripts/podcast-episodes.json'));
const maps = 'https://app.connecting-energy.com';

test('every podcast episode has its own page with a video, chapters and links to other episodes', () => {
  assert.equal(new Set(episodes.map(({slug}) => slug)).size, episodes.length);
  for (const episode of episodes) {
    const html = read(`podcast/${episode.slug}.html`);
    const title = html.match(/<title>([^<]+)/)[1];
    const description = html.match(/<meta name="description" content="([^"]+)/)[1];
    assert.ok(title.length <= 70 && description.length >= 120 && description.length <= 160, episode.slug);
    const data = graph(html)[0];
    assert.equal(data['@type'], 'PodcastEpisode');
    const video = data.associatedMedia;
    assert.ok(video.name && video.description && video.uploadDate && video.embedUrl.endsWith(episode.youtube));
    assert.ok(existsSync(join(site, new URL(video.thumbnailUrl[0]).pathname)));
    video.hasPart.forEach((clip, i) => assert.ok(clip.endOffset > clip.startOffset && (!i || clip.startOffset === video.hasPart[i - 1].endOffset), clip.name));
    assert.ok(video.hasPart.at(-1).endOffset === episode.seconds);
    assert.equal((html.match(/<h1>/g) ?? []).length, 1);
    assert.equal((html.match(/<main/g) ?? []).length, 1);
    assert.ok(html.includes(`href="https://www.youtube.com/watch?v=${episode.youtube}"`));
    assert.doesNotMatch(html, /[\u2013\u2014]|launch-trailer|undefined/);
    assert.ok((html.match(/href="\/podcast\/[a-z-]+"/g) ?? []).length >= 3);
  }
});

test('the home page presents the podcast, the maps and the articles, with the newest episodes first', () => {
  const home = read('index.html');
  const offer = home.split('class="ce-section ce-parts"')[1].split('</section>')[0];
  for (const href of ['/podcast', '/electricity-maps', '/articles', `${maps}/generation`, `${maps}/grid`, `${maps}/data-centres`]) assert.ok(offer.includes(`href="${href}"`), href);
  for (const {slug} of episodes.slice(0, 2)) assert.ok(offer.includes(`/podcast/${slug}`));
});

test('the electricity maps page covers generation, grid and demand with real pictures', () => {
  const html = read('electricity-maps.html');
  for (const page of ['wholesale-price', 'carbon-intensity', 'renewable-share', 'dominant-source']) assert.ok(html.includes(`<a href="${maps}/${page}"`), page);
  for (const path of ['/generation', '/grid', '/data-centres', '/static/company-leaders.html', '/static/data-centres.html']) assert.ok(html.includes(`href="${maps}${path}"`), path);
  for (const [, src] of html.matchAll(/<img src="(\/assets\/img\/map-europe-[^"]+)"/g)) assert.ok(existsSync(join(site, src)));
  assert.equal((html.match(/map-europe-[a-z-]+\.jpg" alt="[^"]+"/g) ?? []).length, 3);
  assert.equal((html.match(/<main/g) ?? []).length, 1);
  assert.doesNotMatch(html, /[\u2013\u2014]/);
});
