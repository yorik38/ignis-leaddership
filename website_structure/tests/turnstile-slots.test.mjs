import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const protectedActions = ["/api/subscribe", "/api/whitepaper", "/api/enquiry", "/api/guest", "/api/vault-signup"];
const skip = new Set(["_backup", "tmp", "output", "Claude outputs", "seo-audit", "tests", "node_modules"]);

function htmlFiles(dir) {
  return readdirSync(dir).flatMap(name => {
    if (skip.has(name)) return [];
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return htmlFiles(path);
    return name.endsWith(".html") ? [path] : [];
  });
}

test("every form posting to a Turnstile-protected API has a Turnstile slot", () => {
  const missing = [];
  for (const file of htmlFiles(".")) {
    const html = readFileSync(file, "utf8");
    for (const match of html.matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form>/g)) {
      const action = (match[1].match(/action="([^"]*)"/) || [])[1];
      if (protectedActions.includes(action) && !match[2].includes("data-turnstile")) missing.push(`${file} -> ${action}`);
    }
  }
  assert.deepEqual(missing, []);
});

test("the contact enquiry form has a Turnstile slot", () => {
  const html = readFileSync("contact.html", "utf8");
  const form = html.match(/<form[^>]*data-enquiry-form[\s\S]*?<\/form>/)[0];
  assert.match(form, /data-turnstile/);
});

test("the Vault signup dialog has a Turnstile slot and mounts it when opened", () => {
  const js = readFileSync("assets/ce-signup.js", "utf8");
  assert.match(js, /data-signup-form[\s\S]*data-turnstile[\s\S]*<\/form>/);
  assert.match(js, /ignisMountTurnstile\(\)/);
});

test("capability.js exposes on-demand Turnstile mounting", () => {
  const js = readFileSync("assets/capability.js", "utf8");
  assert.match(js, /window\.ignisMountTurnstile=/);
});
