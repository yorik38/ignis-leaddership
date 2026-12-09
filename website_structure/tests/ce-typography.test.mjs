import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const css = readFileSync(join(site, 'assets/ce-redesign-v2.css'), 'utf8');

test('body and supporting paragraphs use the footer-copy scale site-wide', () => {
  assert.match(css, /--ce-body-size:\.95rem/);
  assert.match(css, /main p\{font-size:var\(--ce-body-size\);line-height:1\.5\}/);
  assert.match(css, /\.ce-lede\{[^}]*font-size:var\(--ce-body-size\)/);
  assert.match(css, /\.ce-feature-line \{[^}]*font-size: var\(--ce-body-size\)/s);
  assert.doesNotMatch(css, /\.ce-hero \.ce-lede\{[^}]*clamp\(/);
  assert.doesNotMatch(css, /\.ce-podcast-about\{[^}]*clamp\(/);
  assert.match(css, /body\.insight-article-page \.issue-article-content > p/);
  assert.match(css, /\.ce-article-summary\{[^}]*font-size:var\(--ce-body-size\)/);
});

test('work-with-me heading uses the requested two-line lockup', () => {
  const html = readFileSync(join(site, 'work-with-me.html'), 'utf8');
  assert.match(html, /<h1 id="wwm-title"><span class="ce-title-line">Speaking, advisory<\/span><span class="ce-title-line">and sponsorship\.<\/span><\/h1>/);
});
