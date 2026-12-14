import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync, readdirSync, statSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {join} from "node:path";

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL("../", import.meta.url));
const guest = require("../api/guest.js");
const subscribe = require("../api/subscribe.js");
const vaultSignup = require("../api/vault-signup.js");
const whitepaper = require("../api/whitepaper.js");
const {WORK_EMAIL_ERROR, emailDomain, isPersonalEmail} = require("../api/_lib/work-email.js");

function response() {
  return {
    statusCode: 200,
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    end(value) { this.body = JSON.parse(value); }
  };
}

function assertVersionedPdf(actual, filePath) {
  assert.equal(String(actual).split("?")[0], filePath);
  assert.match(String(actual), /\?v=[0-9a-f]{8}$/);
}

test("podcast guest applications require a LinkedIn URL before reaching HubSpot", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => {
    throw new Error("Incomplete application reached HubSpot");
  });
  for (const linkedin of [undefined, " ", "https://example.com/in/guest"]) {
    const reply = response();
    await guest({
      method: "POST",
      headers: {"x-forwarded-for": "203.0.113.212"},
      body: {
        name: "Test Guest",
        email: "guest@example.com",
        organisation: "Example Energy",
        role: "Director",
        topic: "Connecting the whole energy system",
        form_started_at: Date.now() - 10000,
        linkedin
      }
    }, reply);
    assert.equal(reply.statusCode, 422);
    assert.equal(reply.body.error, "Please add a valid LinkedIn profile URL.");
  }
  assert.equal(fetch.mock.callCount(), 0);
});

test("work-email policy blocks common personal providers and preserves company domains", () => {
  for (const email of [
    "person@gmail.com",
    "person@outlook.com",
    "person@yahoo.co.uk",
    "person@icloud.com",
    "person@proton.me",
    "person@btinternet.com"
  ]) assert.equal(isPersonalEmail(email), true, email);
  for (const email of [
    "person@energy-developer.com",
    "person@contractor.co.uk",
    "person@company.onmicrosoft.com"
  ]) assert.equal(isPersonalEmail(email), false, email);
  assert.equal(emailDomain("  PERSON@ENERGY-DEVELOPER.COM. "), "energy-developer.com");
});

test("Connecting Energy accepts personal subscribers while gated publications require work email", async () => {
  const originalFetch = global.fetch;
  const requests = [];
  global.fetch = async (url, init) => {
    requests.push({url, init});
    return {ok: true};
  };
  try {
    const newsletter = response();
    await subscribe({method: "POST", body: {email: "reader@gmail.com", form_started_at: Date.now() - 10000}, headers: {"x-forwarded-for": "203.0.113.210"}}, newsletter);
    assert.equal(newsletter.statusCode, 200);

    const paper = response();
    await whitepaper({method: "POST", body: {email: "reader@outlook.com", resource: "route-to-market", form_started_at: Date.now() - 10000}, headers: {"x-forwarded-for": "203.0.113.211"}}, paper);
    assert.equal(paper.statusCode, 422);
    assert.equal(paper.body.error, WORK_EMAIL_ERROR);
    assert.equal(requests.length, 1);
  } finally {
    global.fetch = originalFetch;
  }
});

test("Signal signup records the dedicated Sign up action as consent and uses the Signal form", async () => {
  const originalFetch = global.fetch;
  const requests = [];
  global.fetch = async (url, init) => {
    requests.push({url, payload: JSON.parse(init.body)});
    return {ok: true};
  };
  try {
    const accepted = response();
    await subscribe({method: "POST", body: {email: "test@example.com", form_started_at: Date.now() - 10000}, headers: {}}, accepted);
    assert.equal(accepted.statusCode, 200);
    assert.match(requests[0].url, /9ee4b5ce-211f-4be1-a8d1-69809052e8b2$/);
    const fields = Object.fromEntries(requests[0].payload.fields.map((field) => [field.name, field.value]));
    assert.equal(fields.email, "test@example.com");
    assert.equal(fields.content_source, "signal-signup");
    assert.equal(fields.signal_source, "website");
    assert.equal(fields.acquisition_source, "website");
    const today = new Date();
    assert.equal(Number(fields.signal_subscribed_date), Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
    assert.deepEqual(requests[0].payload.legalConsentOptions.consent.communications.map(item => item.subscriptionTypeId), [3918046194]);
    assert.equal(requests[0].payload.legalConsentOptions.consent.communications[0].text, "By signing up, you agree to receive the Connecting Energy newsletter via Substack and occasional emails from Yorik Tisseau. Unsubscribe at any time.");
    assert.equal(requests[0].payload.legalConsentOptions.consent.text, "By signing up, you agree to receive the Connecting Energy newsletter via Substack and occasional emails from Yorik Tisseau. Unsubscribe at any time.");
  } finally {
    global.fetch = originalFetch;
  }
});

test("Connecting Energy signups accept personal email across the site with the displayed consent", async (t) => {
  const payloads = [];
  t.mock.method(globalThis, "fetch", async (_url, init) => {
    payloads.push(JSON.parse(init.body));
    return {ok: true};
  });
  const reply = response();
  await subscribe({
    method: "POST",
    headers: {"x-forwarded-for": "203.0.113.213"},
    body: {
      email: "reader@gmail.com",
      page_url: "https://connecting-energy.com/?utm_source=test",
      form_started_at: Date.now() - 10000
    }
  }, reply);
  assert.equal(reply.statusCode, 200);
  assert.equal(reply.body.crmStatus, "registered");
  assert.equal(reply.body.duplicateHandling, "email");
  assert.equal(reply.body.newsletterStatus, "confirmation_required");
  assert.equal(payloads[0].fields.find(field => field.name === "email").value, "reader@gmail.com");
  assert.equal(payloads[0].fields.find(field => field.name === "acquisition_source").value, "test");
  assert.equal(payloads[0].context.pageName, "Connecting Energy newsletter signup");
  assert.match(payloads[0].legalConsentOptions.consent.text, /Connecting Energy newsletter via Substack/);
  assert.match(payloads[0].legalConsentOptions.consent.communications[0].text, /Connecting Energy newsletter via Substack/);

  const articleReply = response();
  await subscribe({
    method: "POST",
    headers: {"x-forwarded-for": "203.0.113.214"},
    body: {
      email: "reader@outlook.com",
      page_url: "https://www.connecting-energy.com/articles",
      source: "linkedin",
      form_started_at: Date.now() - 10000
    }
  }, articleReply);
  assert.equal(articleReply.statusCode, 200);
  assert.equal(payloads[1].fields.find(field => field.name === "email").value, "reader@outlook.com");
  assert.equal(payloads[1].fields.find(field => field.name === "acquisition_source").value, "linkedin");
  assert.match(payloads[1].legalConsentOptions.consent.communications[0].text, /Connecting Energy newsletter via Substack/);
});

test("vault access records the email and asset without subscribing the contact", async (t) => {
  const payloads = [];
  t.mock.method(globalThis, "fetch", async (_url, init) => {
    payloads.push(JSON.parse(init.body));
    return {ok: true};
  });
  const reply = response();
  await vaultSignup({
    method: "POST",
    headers: {"x-forwarded-for": "203.0.113.215"},
    body: {
      email: "vault.reader@gmail.com",
      source: "vault_download",
      card: "grid-build",
      page_url: "https://connecting-energy.com/vault",
      form_started_at: Date.now() - 10000
    }
  }, reply);
  assert.equal(reply.statusCode, 200);
  assert.equal(reply.body.crmStatus, "registered");
  assert.equal(reply.body.duplicateHandling, "email");
  assert.equal(reply.body.newsletterStatus, "not_subscribed");
  const fields = Object.fromEntries(payloads[0].fields.map(field => [field.name, field.value]));
  assert.equal(fields.email, "vault.reader@gmail.com");
  assert.equal(fields.acquisition_source, "vault_download");
  assert.equal(fields.ce_vault_cards, "grid-build");
  assert.equal(payloads[0].legalConsentOptions, undefined);

  const mapReply = response();
  await vaultSignup({
    method: "POST",
    headers: {"x-forwarded-for": "203.0.113.216"},
    body: {
      email: "map.reader@gmail.com",
      source: "map_launch",
      page_url: "https://connecting-energy.com/app",
      form_started_at: Date.now() - 10000
    }
  }, mapReply);
  assert.equal(mapReply.statusCode, 200);
  assert.equal(mapReply.body.newsletterStatus, "confirmation_required");
  assert.match(payloads[1].legalConsentOptions.consent.communications[0].text, /Connecting Energy newsletter via Substack/);
});

test("both paper gates route by resource and never infer Signal consent", async () => {
  const originalFetch = global.fetch;
  const requests = [];
  global.fetch = async (url, init) => {
    requests.push({url, payload: JSON.parse(init.body)});
    return {ok: true};
  };
  try {
    for (const [resource, formId, pdf, contentSource] of [
      ["bids-won-on-evidence", "9b783156-b16d-443a-bc80-51bab3411670", "/assets/downloads/guide-01-bids-whitepaper.pdf", "whitepaper-bids-won-on-evidence"],
      ["commercial-system-pipeline", "5b3bb573-2ca5-47cc-8bc0-3e8b0f4023d5", "/assets/downloads/ignis-white-paper-commercial-system-pipeline.pdf", "whitepaper-commercial-system-pipeline"]
    ]) {
      const result = response();
      await whitepaper({method: "POST", body: {email: "test@example.com", resource, paper_email_consent: "true", form_started_at: Date.now() - 10000}, headers: {}}, result);
      assert.equal(result.statusCode, 200);
      assertVersionedPdf(result.body.pdf, pdf);
      assert.equal(result.body.newsletterSubscribed, false);
      const request = requests.at(-1);
      assert.match(request.url, new RegExp(formId + "$"));
      const fields = Object.fromEntries(request.payload.fields.map((field) => [field.name, field.value]));
      assert.equal(fields.email, "test@example.com");
      assert.equal(fields.resource, resource);
      assert.equal(fields.content_source, contentSource);
      assert.equal(fields.acquisition_source, "website");
      assert.deepEqual(request.payload.legalConsentOptions.consent.communications.map(item => item.subscriptionTypeId), [3918058120]);
    }
    const optedIn = response();
    await whitepaper({method: "POST", body: {email: "test@example.com", resource: "bids-won-on-evidence", paper_email_consent: "true", signal_opt_in: "true", company: "North Sea Power", enquiry_topic: "ar8", page_url: "https://www.ignisleadership.com/resources/bids-won-on-evidence?utm_source=linkedin", form_started_at: Date.now() - 10000}, headers: {}}, optedIn);
    assert.equal(optedIn.statusCode, 200);
    assertVersionedPdf(optedIn.body.pdf, "/assets/downloads/guide-01-bids-whitepaper.pdf");
    assert.equal(optedIn.body.newsletterSubscribed, true);
    const paperCall = requests.at(-2);
    const signalCall = requests.at(-1);
    assert.match(paperCall.url, /9b783156-b16d-443a-bc80-51bab3411670$/);
    assert.deepEqual(paperCall.payload.legalConsentOptions.consent.communications.map(item => item.subscriptionTypeId), [3918058120]);
    const paperFields = Object.fromEntries(paperCall.payload.fields.map((field) => [field.name, field.value]));
    assert.equal(paperFields.company, undefined);
    assert.equal(paperFields.enquiry_topic, undefined);
    assert.match(signalCall.url, /9ee4b5ce-211f-4be1-a8d1-69809052e8b2$/);
    assert.deepEqual(signalCall.payload.legalConsentOptions.consent.communications.map(item => item.subscriptionTypeId), [3918046194]);
    assert.equal(signalCall.payload.legalConsentOptions.consent.communications[0].text, "By signing up, you agree to receive Signal via Substack and occasional emails from Ignis Leadership. Unsubscribe at any time.");
    const signalFields = Object.fromEntries(signalCall.payload.fields.map((field) => [field.name, field.value]));
    assert.equal(signalFields.email, "test@example.com");
    assert.equal(signalFields.company, undefined);
    assert.equal(signalFields.enquiry_topic, undefined);
    assert.equal(signalFields.firstname, undefined);
    assert.equal(signalFields.signal_source, "linkedin");
    assert.equal(signalFields.content_source, "whitepaper-bids-won-on-evidence");
    const today = new Date();
    assert.equal(Number(signalFields.signal_subscribed_date), Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
    const rejected = response();
    await whitepaper({method: "POST", body: {email: "test@example.com", resource: "bad-resource", paper_email_consent: "true", form_started_at: Date.now() - 10000}, headers: {}}, rejected);
    assert.equal(rejected.statusCode, 422);
    assert.equal(requests.length, 4);
  } finally {
    global.fetch = originalFetch;
  }
});

test("route to market and procurement submit to their own HubSpot forms", async () => {
  const originalFetch = global.fetch;
  const originalRoute = process.env.HUBSPOT_ROUTE_TO_MARKET_FORM_ID;
  const originalProcurement = process.env.HUBSPOT_PROCUREMENT_FORM_ID;
  const requests = [];
  global.fetch = async (url, init) => {
    requests.push({url, payload: JSON.parse(init.body)});
    return {ok: true};
  };
  const fieldsOf = (request) => Object.fromEntries(request.payload.fields.map((field) => [field.name, field.value]));
  try {
    delete process.env.HUBSPOT_ROUTE_TO_MARKET_FORM_ID;
    delete process.env.HUBSPOT_PROCUREMENT_FORM_ID;
    const defaults = [
      ["route-to-market", "92f54ac1-4205-4a4e-9e75-4303c2b5173b", "/assets/downloads/ignis-route-to-market.pdf", "whitepaper-route-to-market"],
      ["procurement", "eb4c59d4-1f1d-4104-8df3-6a249154867c", "/assets/downloads/ignis-procurement.pdf", "whitepaper-procurement"]
    ];
    let ip = 44;
    for (const [resource, formId, pdf, contentSource] of defaults) {
      requests.length = 0;
      const result = response();
      await whitepaper({method: "POST", body: {email: "test@example.com", resource, form_started_at: Date.now() - 10000}, headers: {"x-forwarded-for": `203.0.113.${ip++}`}}, result);
      assert.equal(result.statusCode, 200);
      assertVersionedPdf(result.body.pdf, pdf);
      assert.match(requests[0].url, new RegExp(`${formId}$`));
      const fields = fieldsOf(requests[0]);
      assert.equal(fields.resource, resource);
      assert.equal(fields.content_source, contentSource);
      assert.equal(fields.acquisition_source, "website");
    }

    process.env.HUBSPOT_ROUTE_TO_MARKET_FORM_ID = "  route-form-override  ";
    process.env.HUBSPOT_PROCUREMENT_FORM_ID = "  procurement-form-override  ";
    for (const [resource, formId, contentSource] of [
      ["route-to-market", "route-form-override", "whitepaper-route-to-market"],
      ["procurement", "procurement-form-override", "whitepaper-procurement"]
    ]) {
      requests.length = 0;
      const result = response();
      await whitepaper({method: "POST", body: {email: "test@example.com", resource, form_started_at: Date.now() - 10000}, headers: {"x-forwarded-for": `203.0.113.${ip++}`}}, result);
      assert.equal(result.statusCode, 200);
      assert.match(requests[0].url, new RegExp(`${formId}$`));
      assert.equal(fieldsOf(requests[0]).content_source, contentSource);
    }
  } finally {
    global.fetch = originalFetch;
    if (originalRoute === undefined) delete process.env.HUBSPOT_ROUTE_TO_MARKET_FORM_ID;
    else process.env.HUBSPOT_ROUTE_TO_MARKET_FORM_ID = originalRoute;
    if (originalProcurement === undefined) delete process.env.HUBSPOT_PROCUREMENT_FORM_ID;
    else process.env.HUBSPOT_PROCUREMENT_FORM_ID = originalProcurement;
  }
});

test("route to market and procurement send their own content_source without an extra env list", async () => {
  const originalFetch = global.fetch;
  const originalExtra = process.env.HUBSPOT_EXTRA_CONTENT_SOURCES;
  const originalRoute = process.env.HUBSPOT_ROUTE_TO_MARKET_FORM_ID;
  const originalProcurement = process.env.HUBSPOT_PROCUREMENT_FORM_ID;
  const requests = [];
  global.fetch = async (url, init) => {
    requests.push({url, payload: JSON.parse(init.body)});
    return {ok: true};
  };
  const fieldsOf = (request) => Object.fromEntries(request.payload.fields.map((field) => [field.name, field.value]));
  const papers = [
    ["route-to-market", "whitepaper-route-to-market", "92f54ac1-4205-4a4e-9e75-4303c2b5173b", "resources/route-to-market.html"],
    ["procurement", "whitepaper-procurement", "eb4c59d4-1f1d-4104-8df3-6a249154867c", "resources/procurement.html"]
  ];
  try {
    delete process.env.HUBSPOT_EXTRA_CONTENT_SOURCES;
    delete process.env.HUBSPOT_ROUTE_TO_MARKET_FORM_ID;
    delete process.env.HUBSPOT_PROCUREMENT_FORM_ID;
    let ip = 60;
    for (const [resource, contentSource, formId, page] of papers) {
      const html = readFileSync(join(root, page), "utf8");
      assert.match(html, /data-whitepaper-form data-whitepaper-email/);
      assert.match(html, new RegExp(`name="resource" value="${resource}"`));
      assert.doesNotMatch(html, /\/assets\/downloads\//);
      assert.doesNotMatch(html, /whitepaper-bids-won-on-evidence|whitepaper-commercial-system-pipeline/);

      requests.length = 0;
      const known = response();
      await whitepaper({method: "POST", body: {email: "test@example.com", resource, content_source: contentSource, signal_consent: "true", form_started_at: Date.now() - 10000}, headers: {"x-forwarded-for": `203.0.113.${ip++}`}}, known);
      assert.equal(known.statusCode, 200);
      assert.ok(requests.length >= 1);
      assert.match(requests[0].url, new RegExp(`${formId}$`));
      assert.equal(fieldsOf(requests[0]).resource, resource);
      assert.equal(fieldsOf(requests[0]).content_source, contentSource);
      assert.equal(fieldsOf(requests[0]).firstname, undefined);
    }
  } finally {
    global.fetch = originalFetch;
    if (originalExtra === undefined) delete process.env.HUBSPOT_EXTRA_CONTENT_SOURCES;
    else process.env.HUBSPOT_EXTRA_CONTENT_SOURCES = originalExtra;
    if (originalRoute === undefined) delete process.env.HUBSPOT_ROUTE_TO_MARKET_FORM_ID;
    else process.env.HUBSPOT_ROUTE_TO_MARKET_FORM_ID = originalRoute;
    if (originalProcurement === undefined) delete process.env.HUBSPOT_PROCUREMENT_FORM_ID;
    else process.env.HUBSPOT_PROCUREMENT_FORM_ID = originalProcurement;
  }
});

test("paper forms and visible Signal signups are connected", () => {
  const bids = readFileSync(join(root, "resources/bids-won-on-evidence.html"), "utf8");
  const pipeline = readFileSync(join(root, "resources/commercial-system-for-your-pipeline.html"), "utf8");
  const route = readFileSync(join(root, "resources/route-to-market.html"), "utf8");
  const procurement = readFileSync(join(root, "resources/procurement.html"), "utf8");
  for (const html of [bids, pipeline]) {
    const gate = html.slice(html.indexOf('id="hubspot-whitepaper-form"'), html.indexOf('id="whitepaper-download"'));
    assert.match(html, /data-whitepaper-form/);
    assert.doesNotMatch(gate, /name="paper_email_consent"/);
    assert.doesNotMatch(gate, /name="company"|name="enquiry_topic"|name="firstname"|name="signal_role"/);
    assert.match(gate, /name="signal_opt_in"/);
    assert.doesNotMatch(gate, /name="signal_opt_in"[^>]*checked/);
    assert.match(gate, /Also email me Signal, the weekly newsletter for energy developers, plus the monthly Market Monitor and occasional updates\. See our <a href="\/privacy">Privacy Policy<\/a>\./);
    assert.doesNotMatch(gate, /We won't fill your inbox/);
    assert.doesNotMatch(gate, /class="wp-paper-privacy"/);
    const consent = gate.match(/<label class="wp-paper-consent">[\s\S]*?<\/label>/)?.[0] ?? "";
    assert.match(consent, /href="\/privacy"/);
    assert.doesNotMatch(consent, /checked/);
    assert.match(html, /The PDF is on its way\./);
    assert.match(html, /class="signal-signup-form"[^>]*data-community-form/);
    const signup = html.match(/<p class="signal-signup-consent">[\s\S]*?<\/p>/)?.[0] ?? "";
    assert.match(signup, /By signing up, you agree to receive Signal via Substack and occasional emails from Ignis Leadership\. Unsubscribe at any time\./);
    assert.doesNotMatch(html, /class="signal-signup-privacy"/);
  }
  for (const html of [route, procurement]) {
    assert.match(html, /data-whitepaper-form data-whitepaper-email/);
    assert.match(html, /<p class="wp-free-label">Free to read online\.<\/p>/);
    assert.match(html, /class="wp-gate wp-pdf-offer"/);
    assert.doesNotMatch(html, /wp-inline-download|wp-download-open|wp-download-dialog|data-whitepaper-popup|wp-get-pdf-row/);
    assert.doesNotMatch(html, /\/assets\/downloads\//);
    assert.match(html, /name="signal_opt_in"/);
    assert.doesNotMatch(html, /name="signal_opt_in"[^>]*checked/);
    assert.doesNotMatch(html, /name="firstname"/);
    assert.match(html, /class="signal-signup-form"[^>]*data-community-form/);
    const signup = html.match(/<p class="signal-signup-consent">[\s\S]*?<\/p>/)?.[0] ?? "";
    assert.match(signup, /By signing up, you agree to receive Signal via Substack and occasional emails from Ignis Leadership\. Unsubscribe at any time\./);
  }
  const home = readFileSync(join(root, "index.html"), "utf8");
  assert.match(home, /class="signal-signup-form"[^>]*data-community-form/);
  const homeConsent = home.match(/<p class="signal-signup-consent">[\s\S]*?<\/p>/)?.[0] ?? "";
  assert.match(homeConsent, /By signing up, you agree to receive the Connecting Energy newsletter via Substack and occasional emails from Yorik Tisseau\. Unsubscribe at any time\./);
  const pages = [];
  function walk(dir) {
    for (const entry of readdirSync(dir)) {
      const path = join(dir, entry);
      if (entry === "backups" || entry === "tests" || entry === "node_modules" || entry === "partials" || entry === "scripts") continue;
      if (statSync(path).isDirectory()) walk(path);
      else if (entry.endsWith(".html")) pages.push(path);
    }
  }
  walk(root);
  const signups = pages.map((path) => [path, readFileSync(path, "utf8")]).filter(([, html]) => html.includes("signal-signup-form"));
  assert.ok(signups.length >= 19);
  for (const [path, html] of signups) {
    const connectingEnergyHome = path === join(root, "index.html");
    const articleSignal = /[\\/]insights[\\/]/.test(path);
    const compactSignal = path.endsWith("insights.html") || path.endsWith("newsletter.html") || articleSignal;
    const form = html.slice(html.indexOf('class="signal-signup-form"'), html.indexOf("signal-signup-success"));
    if (connectingEnergyHome) {
      assert.match(form, /data-accept-personal-email/, path);
      assert.match(form, /placeholder="Email"/, path);
    } else {
      assert.match(form, /placeholder="Work email only"/, path);
      assert.match(form, /aria-label="Work email only\. Personal email addresses are not accepted\."/, path);
    }
    assert.doesNotMatch(form, /name="signal_consent"|type="checkbox"/, path);
    assert.match(form, connectingEnergyHome
      ? /By signing up, you agree to receive the Connecting Energy newsletter via Substack and occasional emails from Yorik Tisseau\. Unsubscribe at any time\./
      : /By signing up, you agree to receive Signal via Substack and occasional emails from Ignis Leadership\. Unsubscribe at any time\./, path);
    assert.doesNotMatch(form, /name="company"(?!_)|name="enquiry_topic"|Company \(optional\)|Topic \(optional\)|signal-signup-optional/, path);
    if (articleSignal) {
      assert.match(html, /class="signal-signup-success"[^>]*tabindex="-1"[^>]*>[\s\S]*Taking you to Substack to confirm your subscription\./, path);
      assert.doesNotMatch(html, /Thanks, you're subscribed\.|Subscription confirmed\./, path);
    } else {
      assert.match(html, /class="signal-signup-success"[^>]*tabindex="-1"/, path);
    }
    assert.match(html, /capability\.css\?v=222/);
    if (connectingEnergyHome) assert.match(form, />Subscribe on Substack<\/button>/, path);
    else assert.match(form, /aria-label="Get Signal"><svg[^>]*>[\s\S]*?<\/svg><\/button>/, path);
    assert.equal(html.split('class="signal-signup-form"').length - 1, 1, path);
  }
  const consentRule = /\.signal-signup-consent\{display:block;margin:\.6rem 0 0;padding:0;color:rgba\(255,255,255,\.76\);font-size:12px;font-weight:400;line-height:1\.4/;
  for (const file of ["assets/capability.css", "assets/whitepaper.css"]) {
    const css = readFileSync(join(root, file), "utf8");
    assert.match(css, consentRule, file);
    assert.doesNotMatch(css, /\.signal-signup-consent input\{/, file);
    assert.match(css, /\.signal-signup-fields button\{[^}]*width:2\.75rem;[^}]*height:2\.75rem;[^}]*background:transparent;[^}]*color:#0f1419/, file);
    assert.match(css, /@media\(max-width:640px\)\{[\s\S]*\.wp-signup-copy \.signal-signup-consent\{font-size:11px;line-height:1\.35\}/, file);
    assert.match(css, /@media\(max-width:640px\)\{[\s\S]*\.wp-signup-media\{display:none\}/, file);
    assert.match(css, /@media\(max-width:640px\)\{[\s\S]*\.wp-signup-copy\{[^}]*align-items:flex-start;[^}]*min-height:0;[^}]*text-align:left;[^}]*background:#111719\}/, file);
    assert.match(css, /@media\(max-width:640px\)\{[\s\S]*\.wp-signup-copy h2\{[^}]*max-width:none;[^}]*font-size:clamp\(1\.55rem,6\.4vw,1\.75rem\);[^}]*line-height:1\.08\}/, file);
    assert.match(css, /@media\(max-width:640px\)\{[\s\S]*\.wp-signup-copy>p\{[^}]*font-size:\.78rem;[^}]*line-height:1\.4\}/, file);
    assert.match(css, /@media\(max-width:640px\)\{[\s\S]*\.wp-signup-copy>p\+p\{display:none\}/, file);
    assert.match(css, /\.signal-card-title \.signal-title-line\{display:block;white-space:nowrap\}/, file);
    assert.match(css, /\.wp-signup-copy \.signal-card-title\{font-size:1\.25rem;line-height:1\.1\}/, file);
    assert.doesNotMatch(css, /@media\(max-width:640px\)\{[\s\S]*?\.wp-signup-copy p\{/, file);
    assert.match(css, /\.wp-signup-copy \.signal-signup-consent a\{[^}]*text-decoration:underline/, file);
  }
  const capability = readFileSync(join(root, "assets/capability.css"), "utf8");
  assert.match(capability, /body\.newsletter-page \.signal-inbox-inner\{[^}]*background:#111719\}/);
  assert.match(capability, /body\.newsletter-page \.signal-inbox h2\{[^}]*font-size:1\.25rem;line-height:1\.1\}/);
  assert.match(capability, /\.signal-inbox \.signal-signup-fields\{[^}]*border:1px solid rgba\(15,20,25,\.22\)/);
  assert.match(capability, /\.signal-inbox \.signal-signup-fields:focus-within\{[^}]*border-color:#08756d;[^}]*box-shadow:0 0 0 2px rgba\(8,117,109,\.18\)/);
  const capabilityJs = readFileSync(join(root, "assets/capability.js"), "utf8");
  assert.match(capabilityJs, /Personal email addresses such as Gmail, Outlook or Yahoo are not accepted\./);
  assert.match(capabilityJs, /action==="\/api\/subscribe"[\s\S]*action==="\/api\/whitepaper"/);
  assert.match(capabilityJs, /event\.stopImmediatePropagation\(\)/);
});
