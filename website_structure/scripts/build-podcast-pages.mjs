const isoDate = (d) => (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d}T00:00:00+00:00` : d);

// Builds one page per podcast episode, and every place that lists the episodes for search engines.
// To add an episode: add it at the top of scripts/podcast-episodes.json, add its card to podcast.html
// and index.html as usual, then run: node scripts/build-podcast-pages.mjs
import {readFileSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => readFileSync(join(site, name), 'utf8');
const write = (name, text) => writeFileSync(join(site, name), text);
const origin = 'https://connecting-energy.com';
const episodes = JSON.parse(read('scripts/podcast-episodes.json'));
const esc = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const plain = (text) => text.replace(/\*/g, '');
const longDate = (date) => new Intl.DateTimeFormat('en-GB', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'}).format(new Date(date));
const seconds = (clock) => clock.split(':').reduce((total, part) => total * 60 + Number(part), 0);
const watch = (episode) => `https://www.youtube.com/watch?v=${episode.youtube}`;
const url = (episode) => `${origin}/podcast/${episode.slug}`;
const image = (episode) => `${origin}/assets/img/podcast/${episode.slug}-episode.jpg`;
const links = (episode) => [watch(episode), episode.spotify, episode.apple].filter(Boolean);
const setMeta = (html, kind, key, value) => html.replace(new RegExp(`(<meta ${kind}="${key}" content=")[^"]*`), (_, start) => start + value);
const setLd = (html, data) => html.replace(/(<script type="application\/ld\+json">)[\s\S]*?(<\/script>)/, (_, open, close) => open + JSON.stringify(data) + close);
const getLd = (html) => JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);

function schema(episode) {
  return {
    '@type': 'PodcastEpisode', '@id': `${url(episode)}#episode`, url: url(episode), name: episode.title,
    description: episode.summary, datePublished: isoDate(episode.date), inLanguage: 'en-GB', image: image(episode),
    duration: `PT${episode.seconds}S`, sameAs: links(episode),
    partOfSeries: {'@type': 'PodcastSeries', '@id': `${origin}/podcast#series`, name: 'Connecting Energy', url: `${origin}/podcast`},
    creator: {'@type': 'Person', '@id': `${origin}/#yorik-tisseau`, name: 'Yorik Tisseau', url: `${origin}/`},
    contributor: {'@type': 'Person', name: episode.guest, description: episode.role},
    associatedMedia: {
      '@type': 'VideoObject', '@id': `${url(episode)}#video`, name: episode.title, description: episode.summary, thumbnailUrl: [image(episode)],
      uploadDate: isoDate(episode.uploaded), duration: `PT${episode.seconds}S`, embedUrl: `https://www.youtube.com/embed/${episode.youtube}`,
      hasPart: episode.chapters.map(([start, name], i) => ({
        '@type': 'Clip', name, startOffset: seconds(start),
        endOffset: episode.chapters[i + 1] ? seconds(episode.chapters[i + 1][0]) : episode.seconds,
        url: `${watch(episode)}&t=${seconds(start)}s`,
      })),
    },
  };
}

function body(episode) {
  const others = episodes.filter((other) => other !== episode).slice(0, 3);
  const minutes = Math.round(episode.seconds / 60);
  return `<main id="main"><article>
  <header class="ce-page-head ce-episode-hero ce-episode-page"><div class="ce-wrap"><p class="ce-episode-meta"><a href="/podcast">Connecting Energy podcast</a> · <time datetime="${episode.date}">${longDate(episode.date)}</time> · ${minutes} min</p><h1>${esc(episode.title)}</h1><p class="ce-lede ce-episode-summary">With ${esc(episode.guest)}. ${esc(episode.summary)}</p></div></header>
  <section class="ce-section" style="padding-top:0" aria-label="Watch or listen to the episode"><div class="ce-wrap ce-episode-watch">
    <a class="ce-episode-image" href="${watch(episode)}" aria-label="Play the full episode with ${esc(episode.guest)} on YouTube">
      <img src="/assets/img/podcast/${episode.slug}-episode.jpg" alt="${esc(episode.alt)}" width="1920" height="1080" fetchpriority="high">
      <svg class="ce-episode-play" viewBox="0 0 68 48" aria-hidden="true" focusable="false"><rect width="68" height="48" rx="12" fill="#f00"/><path d="M28 14v20l17-10z" fill="#fff"/></svg>
    </a>
    <p class="ce-episode-listen">Watch or listen on <a href="${watch(episode)}" rel="noopener">YouTube</a>${episode.spotify ? `, <a href="${episode.spotify}" rel="noopener">Spotify</a>` : ''}${episode.apple ? ` or <a href="${esc(episode.apple)}" rel="noopener">Apple Podcasts</a>` : ''}.</p>
  </div></section>
  <section class="ce-section" style="padding-top:0"><div class="ce-wrap ce-episode-grid">
    <div class="ce-episode-copy"><h2>About this episode</h2>${episode.intro.map((text) => `<p>${esc(plain(text))}</p>`).join('')}
    ${episode.points.length ? `<h2>What we discuss</h2><ul class="ce-takeaways">${episode.points.map((text) => `<li>${esc(plain(text))}</li>`).join('')}</ul>` : ''}
    <h2>Chapters</h2><ol class="ce-chapters">${episode.chapters.map(([start, name]) => `<li><a href="${watch(episode)}&amp;t=${seconds(start)}s" rel="noopener"><time datetime="PT${seconds(start)}S">${start}</time> <span>${esc(name)}</span></a></li>`).join('')}</ol></div>
    <aside class="ce-episode-aside" aria-labelledby="episode-guest-title"><p class="ce-eyebrow">Guest</p><h2 id="episode-guest-title">${esc(episode.guest)}</h2><p>${esc(episode.role)}</p><ul class="ce-guest-links" aria-label="More from ${esc(episode.guest)}">${episode.links.map(([name, href]) => `<li><a href="${esc(href)}" rel="noopener">${esc(name)}</a></li>`).join('')}</ul></aside>
  </div></section>
  <section class="ce-section" style="padding-top:0" aria-labelledby="more-episodes"><div class="ce-wrap"><h2 id="more-episodes">More episodes</h2><ul class="ce-more-episodes">${others.map((other) => `<li><a href="/podcast/${other.slug}">${esc(other.title)}</a><span>${esc(other.guest)}</span></li>`).join('')}</ul><p class="ce-media-link"><a href="/podcast"><span aria-hidden="true">&larr;</span> All podcast episodes</a></p></div></section>
</article>
`;
}

const shell = read('podcast/launch-trailer.html');
for (const episode of episodes) {
  let html = shell;
  const title = esc(episode.pageTitle), description = esc(episode.pageDescription);
  html = html.replace(/<title>[^<]*/, () => `<title>${title}`);
  for (const [kind, key] of [['name', 'description'], ['property', 'og:description'], ['name', 'twitter:description']]) html = setMeta(html, kind, key, description);
  for (const [kind, key] of [['property', 'og:title'], ['name', 'twitter:title']]) html = setMeta(html, kind, key, title);
  for (const [kind, key] of [['property', 'og:image'], ['name', 'twitter:image']]) html = setMeta(html, kind, key, image(episode));
  for (const [kind, key] of [['property', 'og:image:alt'], ['name', 'twitter:image:alt']]) html = setMeta(html, kind, key, esc(episode.alt));
  html = setMeta(setMeta(html, 'property', 'og:image:width', '1920'), 'property', 'og:image:height', '1080');
  html = setMeta(html, 'property', 'og:url', url(episode)).replace(/(<link rel="canonical" href=")[^"]*/, (_, start) => start + url(episode));
  html = setMeta(html, 'name', 'robots', 'index, follow, max-image-preview:large, max-video-preview:-1');
  html = setLd(html, {'@context': 'https://schema.org', '@graph': [schema(episode), {'@type': 'BreadcrumbList', itemListElement: [
    {'@type': 'ListItem', position: 1, name: 'Podcast', item: `${origin}/podcast`}, {'@type': 'ListItem', position: 2, name: episode.title, item: url(episode)}]}]});
  html = html.replace('</head>', '  <link rel="stylesheet" href="/assets/podcast-launch.css?v=6">\n  <link rel="stylesheet" href="/assets/ce-topics.css?v=1">\n</head>');
  html = html.replace(/<main id="main">[\s\S]*?(?=<\/main>)/, () => body(episode));
  if (!html.includes('/assets/podcast-index.js')) html = html.replace('</body>', '  <script src="/assets/podcast-index.js?v=3" defer></script>\n</body>');
  write(`podcast/${episode.slug}.html`, html);
}

// The show page: one entry per episode, each pointing to its own page.
let show = read('podcast.html');
const series = getLd(show);
series.episode = episodes.map((episode) => ({'@type': 'PodcastEpisode', '@id': `${url(episode)}#episode`, url: url(episode),
  name: `${episode.title} | ${episode.guest}`, datePublished: isoDate(episode.date), image: image(episode), description: episode.summary,
  sameAs: links(episode), partOfSeries: {'@id': `${origin}/podcast#series`}}));
show = setLd(show, series);
let home = read('index.html');
for (const {slug, title} of episodes) {
  show = show.replace(new RegExp(`(<h3 id="${slug}-title">)(?:<a [^>]*>)?([^<]*)(?:</a>)?(</h3>)`), `$1<a href="/podcast/${slug}">$2</a>$3`);
  home = home.replaceAll(`"/podcast#${slug}"`, `"/podcast/${slug}"`);
  if (!show.includes(`href="/podcast/${slug}"`) || !home.includes(`href="/podcast/${slug}"`)) throw new Error(`Add a card for "${title}" to podcast.html and index.html`);
}
write('podcast.html', show);

// The two newest episodes on the home page.
home = home.replace(/(<!-- latest episodes -->)[\s\S]*?(<!-- \/latest episodes -->)/, (_, open, close) => open
  + episodes.slice(0, 2).map((episode) => `<li><a href="/podcast/${episode.slug}">${esc(episode.title)}</a><span>${esc(episode.guest)}</span></li>`).join('') + close);
write('index.html', home);

let sitemap = read('sitemap.xml');
for (const episode of episodes) {
  if (sitemap.includes(`<loc>${url(episode)}</loc>`)) continue;
  sitemap = sitemap.replace('</urlset>', `  <url>\n    <loc>${url(episode)}</loc>\n    <lastmod>${episode.date}</lastmod>\n    <changefreq>yearly</changefreq>\n    <priority>0.8</priority>\n  </url>\n</urlset>`);
}
write('sitemap.xml', sitemap);

const list = episodes.map((episode) => `- [${episode.title}](${url(episode)}) (${episode.date}), with ${episode.guest}: ${episode.summary}`).join('\n');
write('llms.txt', read('llms.txt').replace(/## Podcast episodes\n[\s\S]*?(?=\n## )/, () => `## Podcast episodes\n\n${list}\n`));
console.log(`Built ${episodes.length} episode pages.`);
