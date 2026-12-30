// Latest long-form Connecting Energy posts from the public Substack RSS feed.
// The site shows title, date, summary and a link out. It never copies the article.
const FEED_URL = "https://connectingenergy.substack.com/feed";
const MIN_WORDS = 1000;
const MAX_ITEMS = 6;
// Local article pages. A Substack post that matches one of these, by slug or by
// normalised title, is shown once and linked to the website page. The local date wins.
// Posts with no local page keep their Substack link.
const LOCAL_ARTICLES = [
  {
    "title": "It is not renewables that make British power expensive. It is how often gas still sets the price.",
    "url": "https://connecting-energy.com/insights/gas-sets-british-power-price",
    "summary": "The January price cap rose 26%, mainly because of higher wholesale energy costs, yet Britain's wholesale power prices already collapse whenever wind and solar provide more than 60% of generation. Here is what the data shows, what fixes it, and what I am watching in 2027.",
    "date": "2027-01-03T00:00:00.000Z",
    "image": "",
    "substackSlugs": [
      "gas-sets-british-power-price"
    ],
    "longRead": true
  },
  {
    title: "What keeps Britain’s lights on when the wind drops?",
    url: "https://connecting-energy.com/insights/what-keeps-britains-lights-on-when-the-wind-drops",
    summary: "December showed how exposed we are when the wind drops. A broader mix of renewables and longer-duration storage could carry us further into a lull.",
    date: "2026-12-13T00:00:00.000Z",
    image: "",
    substackSlugs: ["what-keeps-britains-lights-on-when"],
    longRead: true
  },
  {
    title: "What does a truly flexible energy system look like?",
    url: "https://connecting-energy.com/insights/what-does-a-truly-flexible-energy-system-look-like",
    summary: "Beyond batteries, baseload and our dependence on gas: building an energy system that works for society.",
    date: "2026-12-06T00:00:00.000Z",
    image: "",
    substackSlugs: ["what-does-a-truly-flexible-energy"],
    longRead: true
  },
  {
    title: "Who captures the value in Britain’s batteries?",
    url: "https://connecting-energy.com/insights/who-captures-the-value-in-britains",
    summary: "On two-thirds of the operating fleet, the company that trades the power does not own the battery. Here is who holds the contracts, and what that means for who keeps the upside.",
    date: "2026-12-03T00:00:00.000Z",
    image: "",
    substackSlugs: ["who-captures-the-value-in-britains"],
    longRead: true
  },
  {
    title: "UK electricity cost breakdown: how the cost is moving, and how we can do better",
    url: "https://connecting-energy.com/insights/uk-electricity-cost-breakdown-how",
    summary: "What every £1 pays for, why gas still sets the price, and the four levers that can bring it down: build, build faster, use less, and run what we have more cleverly.",
    date: "2026-11-29T00:00:00.000Z",
    image: "",
    substackSlugs: ["uk-electricity-cost-breakdown-how"],
    longRead: true
  },
  {
    title: "We were right to back renewables and storage. Clean firm power still has a role.",
    url: "https://connecting-energy.com/insights/we-were-right-to-back-renewables",
    summary: "Wind, solar and storage should still lead. Intermittency, a China-heavy supply chain, and a changing nuclear industry are why I think clean firm power still matters.",
    date: "2026-11-24T00:00:00.000Z",
    image: "",
    substackSlugs: ["we-were-right-to-back-renewables"],
    longRead: true
  },
  {
    title: "The CfD built Britain’s offshore wind industry. AR8 is its next test.",
    url: "https://connecting-energy.com/insights/the-cfd-built-britains-offshore-wind",
    summary: "What a Contract for Difference is, what it did for offshore wind round by round, and what a £1 budget and 17GW of eligible projects mean for the people bidding next month.",
    date: "2026-11-23T00:00:00.000Z",
    image: "",
    substackSlugs: ["the-cfd-built-britains-offshore-wind"],
    longRead: true
  },
  {
    title: "The CfD didn’t subsidise renewables. It built the offshore wind industry.",
    url: "https://connecting-energy.com/insights/the-cfd-didnt-subsidise-renewables",
    summary: "I went through every CfD payment since 2016. 99.7% of the £13.93bn net cost sits in the first contracts, the newer deals already pay back, and the cheapest offshore wind is still to come.",
    date: "2026-11-19T00:00:00.000Z",
    image: "",
    substackSlugs: ["the-cfd-didnt-subsidise-renewables"],
    longRead: true
  },
  {
    title: "Generation, grid, demand: the fastest megawatt is the one already wired",
    url: "https://connecting-energy.com/insights/fastest-megawatt-already-wired",
    summary: "Britain has backed a rise in electricity to 35% of final energy use by 2035. The quickest way to get there is to use the wires we already have, better.",
    date: "2026-11-15T00:00:00.000Z",
    image: "",
    substackSlugs: ["fastest-megawatt-already-wired"],
    longRead: true
  },
  {
    title: "A pause, not a stop: what has to change before AR9",
    url: "https://connecting-energy.com/insights/pause-before-ar9",
    summary: "What sits behind the pause, and what a redesigned round would ask of energy developers.",
    date: "2026-11-09T00:00:00.000Z",
    image: "",
    substackSlugs: ["pause-before-ar9"],
    longRead: true
  },
  {
    title: "Who powers the next data centre?",
    url: "https://connecting-energy.com/insights/who-powers-the-next-data-centre",
    summary: "The obvious utility-owned power-station sites went first. The next data-centre openings may sit in smaller developers' connections, storage and generation portfolios.",
    date: "2026-11-02T00:00:00.000Z",
    image: "",
    substackSlugs: ["who-powers-the-next-data-centre"],
    longRead: true
  },
  {
    title: "First come, first served is over. What the new grid offers mean for developers",
    url: "https://connecting-energy.com/insights/what-gate-2-is-really-about",
    summary: "For years, grid connections ran on first come, first served: apply early and you kept your place in the queue, ready or not.",
    date: "2026-10-25T00:00:00.000Z",
    image: "",
    substackSlugs: ["what-gate-2-is-really-about"],
    longRead: true
  },
  {
    title: "AO10 bids submitted: why proof, not price, will decide France's offshore wind round",
    url: "https://connecting-energy.com/insights/ao10-france-has-put-a-price-on-proof",
    summary: "AO10 turns the credibility of a French offshore wind bid into points, and those points translate almost one for one into euros per MWh for developers.",
    date: "2026-10-18T00:00:00.000Z",
    image: "",
    substackSlugs: ["ao10-france-has-put-a-price-on-proof"],
    longRead: true
  },
  {
    title: "Ten years of GB battery storage in 30 seconds",
    url: "https://connecting-energy.com/insights/decade-of-gb-batteries",
    summary: "I wanted to understand what has happened in GB battery storage, so I tried an experiment: ten years in 30 seconds.",
    date: "2026-11-17T00:00:00.000Z",
    image: "",
    substackSlugs: ["decade-of-gb-batteries"],
    longRead: false
  },
  {
    title: "UK wind farms paid money back to billpayers for seven days in a row",
    url: "https://connecting-energy.com/insights/uk-wind-farms-paid-money-back-to-billpayers",
    summary: "For seven days in a row, UK wind farms paid money back to billpayers. £18m in a week, the first run like that since 2022. £16.7m of it came from offshore wind, and £11.1m from one project, Hornsea 2.",
    date: "2026-11-16T00:00:00.000Z",
    image: "",
    substackSlugs: ["urnliactivity7528147692070531073"],
    longRead: false
  },
  {
    title: "698 GW is queuing to connect to Britain's grid",
    url: "https://connecting-energy.com/insights/698-gw-queuing-for-the-grid",
    summary: "Britain has nearly 15 times more generation and storage waiting for a grid connection than it needs at its busiest moment.",
    date: "2026-11-16T00:00:00.000Z",
    image: "",
    substackSlugs: ["698-gw-queuing-for-the-grid"],
    longRead: false
  },
  {
    title: "The mistake was treating generation, wires and demand as three separate plans",
    url: "https://connecting-energy.com/insights/the-mistake-was-treating-generation-wires-and-demand-as-three-separate-plans",
    summary: "Credit to Michael Shanks for saying it plainly: \"The mistake was to invest hugely in renewables without thinking about the grid.\"",
    date: "2026-11-15T00:00:00.000Z",
    image: "",
    substackSlugs: ["urnliactivity7527656703383744514"],
    longRead: false
  },
  {
    title: "A consented 1.5 GW offshore wind farm is back on sale",
    url: "https://connecting-energy.com/insights/a-consented-1-5-gw-offshore-wind-farm-is-back-on-sale",
    summary: "A consented 1.5 GW offshore wind farm with a grid date is back on sale. Its last owners took a €1.2bn write-down on it and its sister project, Mona.",
    date: "2026-11-13T00:00:00.000Z",
    image: "",
    substackSlugs: ["urnliactivity7526920569737478144"],
    longRead: false
  },
  {
    title: "Britain is building 11 GW of batteries, and bigger projects are moving north",
    url: "https://connecting-energy.com/insights/11-gw-batteries-moving-north",
    summary: "Britain's new batteries are seven times bigger than the old ones, and they're being built where the grid is tightest.",
    date: "2026-11-12T00:00:00.000Z",
    image: "",
    substackSlugs: ["11-gw-batteries-moving-north"],
    longRead: false
  },
  {
    title: "Britain's ambition: 43 GW of offshore wind by 2030",
    url: "https://connecting-energy.com/insights/43-gw-offshore-wind-by-2030",
    summary: "The last few years in offshore wind have been brutal. Britain still has 35 GW under contract.",
    date: "2026-11-11T00:00:00.000Z",
    image: "",
    substackSlugs: ["43-gw-offshore-wind-by-2030"],
    longRead: false
  },
  {
    title: "Britain has 68 GW of consented batteries that haven't started building",
    url: "https://connecting-energy.com/insights/britain-has-68-gw-of-consented-batteries",
    summary: "Britain has 68 GW of battery storage with planning consent that hasn't started building. Only 4.9 GW is actually operating.",
    date: "2026-11-10T00:00:00.000Z",
    image: "",
    substackSlugs: ["urnliactivity7525961795690332161"],
    longRead: false
  },
  {
    title: "Who actually pays a renewable project in Britain?",
    url: "https://connecting-energy.com/insights/who-pays-a-renewable-project",
    summary: "Who actually pays a renewable project in Britain? It depends on the asset, and the answer has moved a long way in five years.",
    date: "2026-11-05T00:00:00.000Z",
    image: "",
    substackSlugs: ["who-pays-a-renewable-project"],
    longRead: false
  },
  {
    title: "£1.07 billion in 61 days to keep Britain's grid in balance",
    url: "https://connecting-energy.com/insights/gb-balancing-costs",
    summary: "£1.07 billion. In just 61 days. To keep Britain's electricity grid in balance. September set a record at £505.3m. By 29 October, it had already reached £561.6m.",
    date: "2026-11-04T00:00:00.000Z",
    image: "",
    substackSlugs: ["gb-balancing-costs"],
    longRead: false
  },
  {
    title: "€12.6bn for 7GW of German seabed, and Berlin now wants a hand-back window",
    url: "https://connecting-energy.com/insights/germany-12-6bn-handback",
    summary: "€12.6bn for 7GW of German seabed in 2023. Last week, Berlin said developers should be able to hand some of it back.",
    date: "2026-11-03T00:00:00.000Z",
    image: "",
    substackSlugs: ["germany-12-6bn-handback"],
    longRead: false
  },
  {
    title: "Clampdown is half the story. The other half is a fast lane",
    url: "https://connecting-energy.com/insights/clampdown-is-half-the-story-the-other-half-is-a-fast-lane",
    summary: "Fixed it for you. \"Clampdown\" is half the story. The other half is a fast lane.",
    date: "2026-10-31T00:00:00.000Z",
    image: "",
    substackSlugs: ["urnliactivity7522252330726166528"],
    longRead: false
  },
  {
    title: "What happened in UK offshore wind ownership this year?",
    url: "https://connecting-energy.com/insights/what-happened-in-uk-offshore-wind-ownership-this-year",
    summary: "What happened in UK offshore wind ownership this year?",
    date: "2026-10-29T00:00:00.000Z",
    image: "",
    substackSlugs: ["urnliactivity7521613139482775552"],
    longRead: false
  },
  {
    title: "Batteries are in six of every ten gigawatts waiting for Britain's grid",
    url: "https://connecting-energy.com/insights/batteries-six-of-every-ten",
    summary: "The grid queue is starting to pick winners, and standalone batteries aren't at the front.",
    date: "2026-10-28T00:00:00.000Z",
    image: "",
    substackSlugs: ["batteries-six-of-every-ten"],
    longRead: false
  },
  {
    title: "The UK offshore wind price has risen by three quarters since 2022",
    url: "https://connecting-energy.com/insights/offshore-wind-price-up-75",
    summary: "In under two years, offshore wind auctions in Denmark, France, Germany and the Netherlands have drawn zero bids. Denmark and the Netherlands are now bringing support back.",
    date: "2026-10-26T00:00:00.000Z",
    image: "",
    substackSlugs: ["offshore-wind-price-up-75"],
    longRead: false
  }
];


function decodeEntities(text) {
  return String(text || "")
    .replace(/&#(\d+);/g, (_m, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_m, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&quot;/g, "\"")
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

function unwrap(value) {
  const text = String(value || "").trim();
  const cdata = text.match(/^<!\[CDATA\[([\s\S]*?)\]\]>$/);
  return cdata ? cdata[1] : decodeEntities(text);
}

function tagValue(xml, name) {
  const escaped = name.replace(/:/g, "\\:");
  const match = xml.match(new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`));
  return match ? unwrap(match[1]) : "";
}

function plainText(html) {
  return decodeEntities(String(html || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

function wordCount(html) {
  const text = plainText(html);
  return text ? text.split(" ").length : 0;
}

function isSubstackPost(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && parsed.hostname === "connectingenergy.substack.com" && parsed.pathname.startsWith("/p/");
  } catch (_error) {
    return false;
  }
}

function safeImage(url) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return "";
    if (parsed.hostname === "substack-post-media.s3.amazonaws.com") {
      return `https://substackcdn.com/image/fetch/w_720,c_limit,f_auto,q_auto:good/${encodeURIComponent(parsed.href)}`;
    }
    if (parsed.hostname === "substackcdn.com") return parsed.href;
    return "";
  } catch (_error) {
    return "";
  }
}


function normaliseTitle(title) {
  return String(title || "")
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function substackSlug(url) {
  try {
    const parsed = new URL(url);
    const match = parsed.pathname.match(/^\/p\/([^/]+)\/?$/);
    return match ? match[1] : "";
  } catch (_error) {
    return "";
  }
}

function findLocalArticle(item) {
  const slug = substackSlug(item.url);
  const title = normaliseTitle(item.title);
  return LOCAL_ARTICLES.find((local) => {
    if (slug && local.substackSlugs.includes(slug)) return true;
    return title && normaliseTitle(local.title) === title;
  }) || null;
}

function publicItem(item) {
  return {
    title: item.title,
    url: item.url,
    summary: item.summary,
    date: item.date,
    image: item.image || ""
  };
}

function mergeWithLocal(feedItems, {includeOlderLocal = false} = {}) {
  const used = new Set();
  const merged = [];
  for (const item of feedItems) {
    const local = findLocalArticle(item);
    if (local) {
      if (used.has(local.url)) continue;
      used.add(local.url);
      merged.push(publicItem({
        title: local.title,
        url: local.url,
        summary: local.summary || item.summary,
        date: local.date,
        image: item.image || local.image
      }));
      continue;
    }
    merged.push(publicItem(item));
  }
  if (includeOlderLocal) {
    for (const local of LOCAL_ARTICLES) {
      if (!local.longRead || used.has(local.url)) continue;
      used.add(local.url);
      merged.push(publicItem(local));
    }
  }
  merged.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  return merged;
}

function parseFeed(xml, {minWords = MIN_WORDS, limit = MAX_ITEMS} = {}) {
  const items = [];
  const blocks = String(xml || "").match(/<item>[\s\S]*?<\/item>/g) || [];
  for (const block of blocks) {
    const url = tagValue(block, "link").trim();
    if (!isSubstackPost(url)) continue;
    // LinkedIn cross-posts arrive with urnliactivity slugs. They are short notes, not long reads.
    if (/\/p\/urnliactivity/i.test(url)) continue;
    const body = tagValue(block, "content:encoded");
    if (wordCount(body) < minWords) continue;
    const title = plainText(tagValue(block, "title")).slice(0, 200);
    if (!title) continue;
    const published = new Date(tagValue(block, "pubDate"));
    const enclosure = block.match(/<enclosure\b[^>]*\burl="([^"]+)"[^>]*>/);
    items.push({
      title,
      url,
      summary: plainText(tagValue(block, "description")).slice(0, 280),
      date: Number.isNaN(published.getTime()) ? "" : published.toISOString(),
      image: enclosure ? safeImage(decodeEntities(enclosure[1])) : ""
    });
    if (items.length >= limit) break;
  }
  return items;
}

function send(response, status, payload, cache) {
  response.statusCode = status;
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Cache-Control", cache);
  response.end(JSON.stringify(payload));
}

async function substackFeed(request, response) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.setHeader("Allow", "GET, HEAD");
    return send(response, 405, {ok: false, error: "method_not_allowed"}, "no-store");
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const upstream = await fetch(FEED_URL, {
      headers: {Accept: "application/rss+xml, application/xml;q=0.9, */*;q=0.5", "User-Agent": "ignisleadership.com feed reader"},
      signal: controller.signal
    }).finally(() => clearTimeout(timer));
    if (!upstream.ok) throw new Error(`Substack feed returned ${upstream.status}`);
    // ?kind=all returns every post, including short notes, for the "Latest news" list.
    const raw = String(request.url || "");
    const q = raw.indexOf("?");
    const kind = q === -1 ? "" : String(new URLSearchParams(raw.slice(q + 1)).get("kind") || "");
    const xml = await upstream.text();
    // Read the whole feed before deduping, so a local page is not dropped by the item cap.
    const items = kind === "all"
      ? parseFeed(xml, {minWords: 0, limit: 12})
      : parseFeed(xml, {minWords: MIN_WORDS, limit: 50});
    const merged = mergeWithLocal(items, {includeOlderLocal: kind !== "all"});
    const limit = kind === "all" ? 12 : 12;
    return send(response, 200, {ok: true, items: merged.slice(0, limit)}, "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400");
  } catch (error) {
    console.error("Substack feed error", error && error.message);
    return send(response, 502, {ok: false, items: []}, "public, max-age=0, s-maxage=300");
  }
}

module.exports = substackFeed;
module.exports.parseFeed = parseFeed;
