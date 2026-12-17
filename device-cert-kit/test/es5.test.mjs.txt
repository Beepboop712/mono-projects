// The device page has no build step, so whatever is in suite/ is exactly what an
// old TV browser has to parse. This test fails if any of it uses syntax newer
// than ES5 (arrow functions, let and const, template literals, classes and so on).
//
// It checks syntax only. APIs the suite relies on beyond ES5 (Promise, typed
// arrays, XMLHttpRequest) are checked on the device by PLAT-001.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';
import { parse } from 'acorn';
import { SUITE_DIR } from '../src/kit.mjs';

function scripts(dir) {
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      found.push(...scripts(path));
    } else if (entry.name.endsWith('.js')) {
      found.push(path);
    }
  }
  return found;
}

const files = scripts(SUITE_DIR);

test('the suite ships at least the files the page loads', () => {
  const page = readFileSync(join(SUITE_DIR, 'index.html'), 'utf8');
  const loaded = [...page.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  assert.ok(loaded.length >= 10);
  const known = new Set(files.map((file) => relative(SUITE_DIR, file)));
  for (const src of loaded) {
    assert.ok(known.has(src), `index.html loads ${src}, which does not exist`);
  }
});

for (const file of files) {
  test(`${relative(SUITE_DIR, file)} is ES5 syntax`, () => {
    const source = readFileSync(file, 'utf8');
    assert.doesNotThrow(() => parse(source, { ecmaVersion: 5, sourceType: 'script' }));
  });
}

test('the guard itself rejects newer syntax', () => {
  for (const modern of ['const a = 1;', 'var f = () => 1;', 'var s = `x`;', 'class A {}', 'var {a} = b;']) {
    assert.throws(() => parse(modern, { ecmaVersion: 5, sourceType: 'script' }), modern);
  }
});
