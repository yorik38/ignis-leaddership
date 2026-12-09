import test from "node:test";
import assert from "node:assert/strict";
import {readdirSync, readFileSync, statSync} from "node:fs";
import {dirname, join, relative} from "node:path";
import {fileURLToPath} from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const journey = readFileSync(join(root, "assets/subscription-journey.js"), "utf8");
const capability = readFileSync(join(root, "assets/capability.js"), "utf8");
const consent = readFileSync(join(root, "assets/cookie-consent.js"), "utf8");

function walk(dir, files = []) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (["backups", "_backup", "node_modules", "tests"].includes(entry)) continue;
    if (statSync(path).isDirectory()) walk(path, files);
    else files.push(path);
  }
  return files;
}

const pages = walk(root).filter(path => path.endsWith(".html") && !path.includes("/partials/"));
const capabilityPages = pages.filter(path => readFileSync(path, "utf8").includes("capability.js?v=24"));
const signupPages = pages.filter(path => readFileSync(path, "utf8").includes('class="signal-signup-form"'));

test("newsletter journey registers with the CRM before offering Substack confirmation", () => {
  assert.match(journey, /fetch\(form\.action/);
  assert.match(journey, /if \(!response\.ok \|\| !data\.ok\)/);
  assert.match(journey, /showThankYou\(email\)/);
  assert.match(journey, /target=\"_blank\"/);
  assert.match(journey, /connectingenergy\.substack\.com\/subscribe/);
  assert.match(journey, /confirmation_required/);
  assert.doesNotMatch(journey, /window\.location\.assign|setTimeout\(proceedToSubstack/);
  assert.match(journey, /newsletter_signup/);
  assert.match(journey, /subscription_status: "crm_registered_confirmation_required"/);
});

test("the thank-you panel includes tracked, canonical podcast destinations", () => {
  assert.match(journey, /https:\/\/open\.spotify\.com\/show\/18I4TQdVF2LiZjsyaVVILN/);
  assert.match(journey, /https:\/\/podcasts\.apple\.com\/gb\/podcast\/connecting-energy\/id6844244317/);
  assert.match(journey, /https:\/\/www\.youtube\.com\/@ConnectingEnergyPodcast/);
  assert.match(journey, /podcast_click/);
  assert.match(journey, /podcast_platform: platform/);
  assert.match(journey, /link_location: podcastPlacement\(link\)/);
  assert.doesNotMatch(journey, /open\.spotify\.com\/embed\/show/);
});

test("all capability pages load the journey first and retain the requested GA4 property", () => {
  assert.ok(capabilityPages.length >= 20, `expected shared scripts across the site, found ${capabilityPages.length}`);
  for (const path of capabilityPages) {
    const html = readFileSync(path, "utf8");
    const journeyAt = html.indexOf("subscription-journey.js?v=2");
    const capabilityAt = html.indexOf("capability.js?v=24");
    assert.ok(journeyAt >= 0 && journeyAt < capabilityAt, relative(root, path));
  }
  assert.match(capability, /G-XVS1KT7XS8/);
  assert.match(consent, /G-XVS1KT7XS8/);
  assert.doesNotMatch(capability, /G-08D7N7C1NX/);
  assert.doesNotMatch(consent, /G-08D7N7C1NX/);
});

test("visible newsletter forms still post to the CRM endpoint", () => {
  assert.ok(signupPages.length >= 19, `expected newsletter forms across the site, found ${signupPages.length}`);
  for (const path of signupPages) {
    const html = readFileSync(path, "utf8");
    assert.match(html, /class="signal-signup-form"[^>]*action="\/api\/subscribe"/, relative(root, path));
  }
});
