import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = (name) => readFileSync(new URL(name, root), "utf8");

test("the homepage presents Connecting Energy through its own masthead and curated stories", () => {
  const home = read("index.html");
  assert.match(home, /<h1 id="home-title">How clean power <span>gets built\.<\/span><\/h1>/);
  assert.match(home, /edition-brand[^>]+>[\s\S]*?connecting-energy-wordmark\.png/);
  assert.match(home, /Connecting Energy covers the people, technologies and markets shaping Britain’s energy transition/);
  assert.match(home, /href="https:\/\/connectingenergy\.substack\.com\/p\/the-cfd-built-britains-offshore-wind"/);
  assert.match(home, /href="\/insights\/electricity-bill-breakdown"/);
  assert.match(home, /src="https:\/\/connectingenergy\.substack\.com\/embed"/);
  assert.match(home, /href="https:\/\/www\.linkedin\.com\/in\/yorik-tisseau\/"/);
  assert.match(home, /data-article-feed data-limit="3" data-exclude-slugs=/);
});

test("the shared header puts all publication routes before Subscribe", () => {
  const header = read("partials/site-header.html");
  const expectedRoutes = ["/", "/podcast", "/insights", "/map", "/community", "/resources"];
  for (const label of ["Main navigation", "Mobile navigation"]) {
    const nav = header.match(new RegExp('<nav[^>]+aria-label="' + label + '">([\\s\\S]*?)</nav>'))?.[1] ?? "";
    assert.deepEqual([...nav.matchAll(/href="([^"]+)"/g)].map((match) => match[1]), expectedRoutes);
  }
  assert.match(header, /<header[^>]*>[\s\S]*edition-brand[\s\S]*class="media-primary"[\s\S]*href="\/#subscribe">Subscribe<\/a>/);
  for (const route of expectedRoutes.slice(1)) assert.match(read(route.slice(1) + ".html"), /<h1\b/);
});

test("the homepage leads with analysis and the podcast before the learning and community sections", () => {
  const home = read("index.html");
  const main = home.match(/<main id="main">([\s\S]*?)<\/main>/)?.[1] ?? "";
  assert.deepEqual([...main.matchAll(/<section [^>]*aria-labelledby="([^"]+)"/g)].map((match) => match[1]), [
    "home-title", "launch-title", "insights-title", "community-title", "sponsorship-title", "work-title", "subscribe-title",
  ]);
  for (const route of ["/podcast#guest", "/map", "/community", "/resources/global-energy-markets", "/sponsorship", "/work-with-me"]) {
    assert.ok(main.includes('href="' + route + '"'), route);
  }
  assert.match(main, /data-podcast-status[\s\S]*data-latest-episode-heading hidden[\s\S]*data-episode-feed data-limit="1" hidden/);
  assert.match(main, /id="subscribe"[\s\S]*connectingenergy\.substack\.com\/embed/);
});

test("sponsor enquiries have a dedicated page and separate routes from editorial guests", () => {
  const sponsor = read("sponsorship.html");
  assert.match(sponsor, /<h1[^>]*>Sponsor Connecting Energy\.<\/h1>/);
  assert.match(sponsor, /href="\/contact\?enquiry=sponsor#contact-layout"/);
  assert.match(sponsor, /Podcast and video[\s\S]*Signal newsletter[\s\S]*Live discussions/);
  assert.match(read("podcast.html"), /href="\/sponsorship">Sponsor the show/);
  assert.match(read("assets/enquiry.js"), /sponsor: \["Sponsor Connecting Energy\."/);
});

test("the podcast, community and technology guides retain their launch and participation routes", () => {
  const podcast = read("podcast.html");
  assert.match(podcast, /<time datetime="2026-12">December 2026<\/time>/);
  assert.match(podcast, /\/contact\?enquiry=podcast#contact-layout/);
  assert.match(podcast, /data-platform="YouTube"/);
  assert.match(podcast, /data-platform="Spotify"/);
  assert.match(podcast, /data-platform="Apple Podcasts"/);
  assert.match(podcast, /data-episode-feed hidden/);
  assert.doesNotMatch(podcast, /<audio/);

  for (const route of ["solar", "onshore-wind", "offshore-wind", "nuclear", "hydropower", "batteries", "long-duration-storage"]) {
    assert.match(read("technologies/" + route + ".html"), /Where it stands[\s\S]*What to watch[\s\S]*Sources/);
  }
  const community = read("community.html");
  assert.match(community, /I’m exploring a forum/);
  assert.match(community, /\/contact\?enquiry=community#contact-layout/);
  assert.match(community, /\/contact\?enquiry=photos#contact-layout/);
  assert.match(community, /id="live" href="\/events"/);
  assert.match(read("events.html"), /interest=live[\s\S]*interest=replay/);
});
