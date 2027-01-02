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
  assert.equal(data.datePublished, '2026-12-07T00:00:00+00:00');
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

test('each episode has a playable poster and all verified listening icons on both pages', () => {
  const home = read('index.html');
  const podcast = read('podcast.html');
  const series = jsonLd(podcast);
  const episodes = [
    ['will-howard', 'Dr Will Howard', 'QoiRiGIMR3U', '44KOb3Nc9Rc2kAOuIQudLE', '1000810070211', '2026-12-30'],
    ['daniel-buhagiar', 'Dr Daniel Buhagiar', 'zXGhGLzCRYk', '78Yj7PYRIYR7RP22BPVQGK', '1000809725379', '2026-12-28'],
    ['mat-moakes', 'Mat Moakes', 'RAYdzNAG5bg', '0KeuP2wlTkl1tQ7SGamXse', '1000809345716'],
    ['mike-hewitt', 'Mike Hewitt', 'ZwJplCUwTWg', '1aw3GNxUoBcJh53XDifVI1', '1000809345770'],
    ['sarah-keay-bright', 'Sarah Keay-Bright', 'bKTG_j2zpWQ', '2vH4k5Fj7bfbK59OhnL04W', '1000809345717'],
    ['paul-dorfman', 'Dr Paul Dorfman', 'JXGdf9EMpk8', '6MVrRcmF2DEuT87M69T6mc', '1000809345771']
  ];
  assert.match(home, /class="ce-launch-cta" href="\/podcast"/);
  assert.equal((home.match(/class="ce-launch-flash"/g) ?? []).length, 2);
  assert.doesNotMatch(home + podcast + read('llms.txt'), /Launching Christmas Day|Launching 25 December|episodes arrive on|Preview seven conversations|Coming to Connecting Energy/i);
  assert.doesNotMatch(podcast, /Lingxi Tang|Ed Birkett/);
  assert.doesNotMatch(home, /Ed Birkett/);
  const roles = {
    'Dr Will Howard': 'Former Lead Scientist at Australia’s Climate Change Authority and Honorary Associate Professor at the Australian National University',
    'Dr Daniel Buhagiar': 'Co-founder and CEO of FLASC',
    'Mat Moakes': 'Former Chief Commercial Officer and Chief Product and Technology Officer at OVO Energy',
    'Mike Hewitt': 'Former Chief Technology Officer at Smart DCC and founder of Breakwater Technology',
    'Sarah Keay-Bright': 'Independent energy markets adviser and former Investment Strategy Manager at NESO',
    'Dr Paul Dorfman': 'Chair of the Nuclear Consulting Group and Bennett Scholar at the University of Sussex'
  };
  const slugs = episodes.map(([slug]) => slug);
  assert.deepEqual(series.episode.map(e => e.url.split('/podcast/')[1]), slugs);
  for (const page of [home, podcast]) {
    const cards = [...page.matchAll(/<article class="ce-launch-card" id="([^"]+)"/g)];
    assert.deepEqual(cards.map(match => match[1]), slugs);
  }
  for (const [slug, guest, video, spotify, apple, date = '2026-12-25'] of episodes) {
    const card = podcast.split('id="' + slug + '"')[1]?.split('</article>')[0];
    assert.ok(card?.includes(guest), guest);
    assert.ok(home.includes('href="/podcast/' + slug + '"'));
    const photo = '/assets/img/podcast/' + slug + '-episode.jpg';
    assert.ok(card.includes(photo) && home.includes(photo));
    assert.ok(readFileSync(join(site, photo)).length > 0);
    const episode = series.episode.find(e => e.url.endsWith('/podcast/' + slug));
    assert.ok(episode.name.endsWith(' | ' + guest));
    assert.ok(card.includes(episode.name.split(' | ')[0]));
    assert.equal(episode.datePublished, `${date}T00:00:00+00:00`);
    assert.equal(episode.sameAs.length, [video, spotify, apple].filter(Boolean).length);
    for (const id of [video, spotify, apple].filter(Boolean)) {
      const href = episode.sameAs.find(url => url.endsWith(id));
      assert.ok(href && card.includes('href="' + href + '"'), id);
    }
    for (const page of [home, podcast]) {
      const section = page.split('id="' + slug + '"')[1]?.split('</article>')[0];
      assert.ok(section?.includes('class="ce-episode-image" href="https://www.youtube.com/watch?v=' + video + '"'));
      assert.ok(section.includes('<p class="ce-guest-role">' + roles[guest] + '</p>'));
      assert.ok(section.includes('class="ce-episode-play"'));
      assert.doesNotMatch(section, /<iframe|<video/);
      if (!spotify && !apple) { assert.doesNotMatch(section, /ce-episode-links/); continue; }
      const links = section.split('class="ce-episode-links"')[1].split('</div>')[0];
      assert.equal((links.match(/<a /g) ?? []).length, [spotify, apple].filter(Boolean).length + 1);
      const amazon = links.match(/<a class="ce-listen-logo ce-listen-amazon-music" href="([^"]+)" rel="noopener" title="Amazon Music" aria-label="Listen on Amazon Music">/);
      assert.ok(amazon, slug + ' Amazon Music link');
      const amazonUrls = {
        "will-howard": "https://music.amazon.co.uk/podcasts/cdfdeee7-433e-4691-bb93-bfbd3141ae55/episodes/a5d68dee-84e9-4ff2-9b15-42dab99e26ea/connecting-energy-will-our-electricity-grid-survive-the-climate-were-creating--dr-will-howard",
        "daniel-buhagiar": "https://music.amazon.co.uk/podcasts/cdfdeee7-433e-4691-bb93-bfbd3141ae55/episodes/99e4498c-4020-4bb5-abb0-93fa927950bd/connecting-energy-what-happens-when-wind-farms-produce-more-power-than-we-can-use--dr-daniel-buhagiar",
        "mat-moakes": "https://music.amazon.co.uk/podcasts/cdfdeee7-433e-4691-bb93-bfbd3141ae55/episodes/f2c1a150-bea5-48c6-af8a-3d992b19fb3f/connecting-energy-why-telling-people-to-go-green-is-putting-them-off--mat-moakes",
        "mike-hewitt": "https://music.amazon.co.uk/podcasts/cdfdeee7-433e-4691-bb93-bfbd3141ae55/episodes/4455fa6e-b780-4d7d-aceb-54b27692c36a/connecting-energy-what-happens-when-200-electric-cars-charge-at-once--mike-hewitt",
        "sarah-keay-bright": "https://music.amazon.co.uk/podcasts/cdfdeee7-433e-4691-bb93-bfbd3141ae55/episodes/38bc985a-4ea8-433f-8259-e06ac9cf3001/connecting-energy-why-britain-pays-wind-farms-to-switch-off-while-your-bills-stay-high--sarah-keaybright",
        "paul-dorfman": "https://music.amazon.co.uk/podcasts/cdfdeee7-433e-4691-bb93-bfbd3141ae55/episodes/7ecb7aa0-44bf-4317-a1b1-650938e68bc3/connecting-energy-can-britain-afford-to-wait-for-new-nuclear-power--dr-paul-dorfman"
      };
      assert.equal(amazon[1], amazonUrls[slug]);
      for (const [service, id] of [['spotify', spotify], ['apple', apple]]) {
        if (!id) continue;
        const url = episode.sameAs.find(url => url.endsWith(id));
        assert.ok(links.includes('class="ce-listen-logo ce-listen-' + service + '" href="' + url + '"'));
        assert.ok(links.includes('<use href="#ce-icon-' + service + '"'));
        assert.ok(page.includes('id="ce-icon-' + service + '"'));
      }
    }
  }
  for (const page of [home, podcast]) {
    assert.match(page, /src="\/assets\/podcast-index\.js/);
    assert.doesNotMatch(page, /ce-launch-teaser|Watch the teaser|youtube\.com\/shorts\//i);
  }
});
