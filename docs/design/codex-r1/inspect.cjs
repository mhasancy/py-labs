const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)]);
const files = walk(__dirname);
let links = 0;
for (const file of files.filter(f => /\.(html|css|js)$/.test(f))) {
  const text = fs.readFileSync(file, 'utf8');
  assert(!text.includes('\u2014'), `Em dash in ${file}`);
  assert(!/[\u00c2\u00e2]/.test(text), `Suspected UTF-8 mojibake in ${file}`);
  if (file.endsWith('.js')) execFileSync(process.execPath, ['--check', file]);
  if (file.endsWith('.css') && path.basename(file) !== 'tokens.css') {
    assert(!/#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|oklch)\s*\(/i.test(text), `Literal color in ${file}`);
    const tokens = fs.readFileSync(path.join(__dirname, 'tokens.css'), 'utf8');
    for (const match of text.matchAll(/var\((--[\w-]+)/g)) assert(tokens.includes(match[1] + ':'), `Undefined token ${match[1]} in ${file}`);
  }
  if (file.endsWith('.html')) {
    assert(!/\son\w+=|<script(?![^>]*\bsrc=)[^>]*>/i.test(text), `Inline handler/script in ${file}`);
    for (const [, value] of text.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (/^(?:https?:|mailto:)/.test(value)) continue;
      const [targetPath, fragment] = value.split('#');
      const target = path.resolve(path.dirname(file), targetPath.split('?')[0] || path.basename(file));
      assert(fs.existsSync(target), `Missing target ${value} in ${file}`);
      if (fragment && target.endsWith('.html')) assert(fs.readFileSync(target, 'utf8').includes(`id="${fragment}"`), `Missing fragment ${value} in ${file}`);
      links++;
    }
  }
}
const source = fs.readFileSync(path.resolve(__dirname, '../../../src/app/globals.css'), 'utf8');
const normalizedSource = source.replaceAll('\r\n', '\n');
const expected = normalizedSource.slice(normalizedSource.indexOf(':root {'), normalizedSource.indexOf('/*\n * Type scale')).trim();
assert.equal(fs.readFileSync(path.join(__dirname, 'tokens.css'), 'utf8').replace(/^\uFEFF/, '').replaceAll('\r\n', '\n').trim(), expected, 'Token extraction must match production');
console.log(`Static inspection passed: ${links} local links/assets, 3 scripts, existing token values, no inline scripts/handlers or prohibited punctuation/color literals.`);
