import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";

const root = new URL("../", import.meta.url);
const app = readFileSync(new URL("app.html", root), "utf8");
const handoff = readFileSync(new URL("assets/app-handoff.js", root), "utf8");
const analytics = readFileSync(new URL("assets/analytics-events.js", root), "utf8");

test("app landing page preserves campaign attribution and records launch", () => {
  assert.match(app, /data-app-launch/);
  assert.match(app, /app-handoff\.js\?v=1/);
  for (const key of ["utm_source", "utm_medium", "utm_campaign", "li_fat_id"]) {
    assert.match(handoff, new RegExp(key));
  }
  assert.match(analytics, /track\("app_launch"/);
});
