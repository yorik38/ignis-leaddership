import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const licence = 'https://connecting-energy.com/image-use';
const read = (name) => readFileSync(join(site, name), 'utf8');

// Backups and test fixtures are unpublished historical copies.
function files(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const filename = join(directory, entry.name);
    if (entry.isDirectory()) {
      return ['_backup', 'tests', 'node_modules'].includes(entry.name) ? [] : files(filename);
    }
    return [filename];
  });
}

function checkImage(image, name) {
  assert.equal(image.creditText, 'Yorik Tisseau / Connecting Energy', name + ': creditText');
  assert.equal(image.copyrightNotice, '© Connecting Energy', name + ': copyrightNotice');
  assert.equal(image.license, licence, name + ': license');
  assert.equal(image.acquireLicensePage, licence, name + ': acquireLicensePage');
}

test('every ImageObject has image licence metadata', () => {
  let images = 0;
  for (const filename of files(site)) {
    const name = relative(site, filename);
    if (/\.(m?js)$/.test(filename)) {
      const source = readFileSync(filename, 'utf8');
      assert.ok(!/ImageObject/.test(source), name + ': generated ImageObject needs licence metadata coverage');
      continue;
    }
    if (!filename.endsWith('.html')) continue;
    const html = readFileSync(filename, 'utf8');
    let found = 0;
    for (const match of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
      let data;
      try {
        data = JSON.parse(match[1]);
      } catch (error) {
        assert.fail(name + ': invalid JSON-LD: ' + error.message);
      }
      const walk = (value) => {
        if (Array.isArray(value)) return value.forEach(walk);
        if (!value || typeof value !== 'object') return;
        const types = [].concat(value['@type'] ?? []);
        if (types.includes('ImageObject')) {
          found += 1;
          checkImage(value, name);
        }
        Object.values(value).forEach(walk);
      };
      walk(data);
    }
    assert.equal(found, (html.match(/ImageObject/g) ?? []).length, name + ': all ImageObject markup checked');
    images += found;
  }
  assert.ok(images > 0, 'no ImageObject found');
});

test('image use page explains sharing and is discoverable', () => {
  const html = read('image-use.html');
  assert.ok(html.includes('<link rel="canonical" href="' + licence + '">'));
  assert.ok(html.includes('Yorik Tisseau / Connecting Energy'));
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1] ?? '';
  assert.ok(main.includes('href="/contact"'));
  assert.ok(!/[–—]/.test(main));
  assert.ok(read('sitemap.xml').includes('<loc>' + licence + '</loc>'));
  assert.ok(read('llms.txt').includes(licence));
  assert.ok(read('partials/site-footer.html').includes('href="/image-use"'));
  const vault = read('vault.html').split('<footer')[0];
  assert.ok(vault.includes('href="/image-use"'));
  for (const filename of files(site).filter((f) => f.endsWith('.html'))) {
    const footer = readFileSync(filename, 'utf8').match(/<footer\b[\s\S]*?<\/footer>/)?.[0];
    if (footer) assert.ok(footer.includes('href="/image-use"'), relative(site, filename) + ': footer link');
  }
});
