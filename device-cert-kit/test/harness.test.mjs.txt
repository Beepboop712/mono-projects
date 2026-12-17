// The device harness is plain ES5 with no DOM dependency of its own, so it can be
// loaded and exercised in Node. These tests cover the rules that decide what a
// report contains: prerequisites, timeouts, errors and cleanup.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { catalog, core } from '../src/kit.mjs';

const require = createRequire(import.meta.url);

/** Loads a fresh copy of the harness, so tests cannot see each other's registrations. */
function freshHarness() {
  const path = require.resolve('../suite/js/harness.js');
  delete require.cache[path];
  return require(path).CertKit;
}

function miniCatalog(tests) {
  return { specVersion: '0.1', categories: [], tests: tests.map((t) => ({ needs: [], ...t })) };
}

async function run(kit, tests, options = {}) {
  return kit.run({ catalog: miniCatalog(tests), media: {}, stage: null, ...options });
}

function byId(report) {
  return Object.fromEntries(report.results.map((r) => [r.id, r]));
}

test('a report from the harness is well formed', async () => {
  const kit = freshHarness();
  kit.define('AA-001', () => ({ observed: true }));
  kit.define('AA-002', () => ({ value: 12.3456, note: 'measured' }));
  const report = await run(kit, [{ id: 'AA-001' }, { id: 'AA-002' }], { label: 'Bench', runId: 'abc123' });

  assert.deepEqual(core.validateReport(report), []);
  assert.equal(report.runId, 'abc123');
  assert.equal(report.device.label, 'Bench');
  const r = byId(report);
  assert.equal(r['AA-001'].observed, true);
  assert.equal(r['AA-002'].value, 12.35, 'values are rounded to two decimals');
  assert.equal(r['AA-002'].note, 'measured');
  assert.ok(report.durationMs >= 0);
});

test('a generated run id is safe to use in a file name', async () => {
  const kit = freshHarness();
  kit.define('AA-001', () => ({ observed: true }));
  const report = await run(kit, [{ id: 'AA-001' }]);
  assert.match(report.runId, /^[0-9a-f]{12}$/);
});

test('a test whose prerequisite failed is not run and is reported as not applicable', async () => {
  const kit = freshHarness();
  let ran = false;
  kit.define('AA-001', () => ({ observed: false, note: 'no decoder' }));
  kit.define('AA-002', () => {
    ran = true;
    return { observed: true };
  });
  const r = byId(await run(kit, [{ id: 'AA-001' }, { id: 'AA-002', needs: ['AA-001'] }]));
  assert.equal(ran, false);
  assert.equal(r['AA-002'].status, 'na');
  assert.equal(r['AA-002'].note, 'Not run: it needs AA-001 to pass first.');
});

test('prerequisites chain: a skipped test also blocks whatever needs it', async () => {
  const kit = freshHarness();
  kit.define('AA-001', () => {
    throw new Error('boom');
  });
  kit.define('AA-002', () => ({ observed: true }));
  kit.define('AA-003', () => ({ observed: true }));
  kit.define('AA-004', () => ({ observed: true }));
  const r = byId(await run(kit, [
    { id: 'AA-001' },
    { id: 'AA-002', needs: ['AA-001'] },
    { id: 'AA-003', needs: ['AA-002'] },
    { id: 'AA-004' }
  ]));
  assert.equal(r['AA-001'].status, 'error');
  assert.equal(r['AA-002'].status, 'na');
  assert.equal(r['AA-003'].status, 'na');
  assert.equal(r['AA-004'].observed, true, 'unrelated tests still run');
});

test('a metric test satisfies a prerequisite once it has produced a measurement', async () => {
  const kit = freshHarness();
  kit.define('AA-001', () => ({ value: 99999 }));
  kit.define('AA-002', () => ({ observed: true }));
  const r = byId(await run(kit, [{ id: 'AA-001' }, { id: 'AA-002', needs: ['AA-001'] }]));
  assert.equal(r['AA-002'].observed, true);
});

test('"only" runs the named test together with everything it needs', async () => {
  const kit = freshHarness();
  for (const id of ['AA-001', 'AA-002', 'AA-003', 'AA-004']) {
    kit.define(id, () => ({ observed: true }));
  }
  const report = await run(kit, [
    { id: 'AA-001' },
    { id: 'AA-002', needs: ['AA-001'] },
    { id: 'AA-003', needs: ['AA-002'] },
    { id: 'AA-004' }
  ], { only: ['AA-003'] });
  assert.deepEqual(report.results.map((r) => r.id), ['AA-001', 'AA-002', 'AA-003']);
});

test('a thrown error, a rejected promise and a timeout are errors, not failures', async () => {
  const kit = freshHarness();
  kit.define('AA-001', () => {
    throw new TypeError('bad call');
  });
  kit.define('AA-002', () => Promise.reject(new Error('rejected')));
  kit.define('AA-003', { timeoutMs: 30 }, () => new Promise(() => {}));
  kit.define('AA-004', () => ({}));
  const r = byId(await run(kit, [{ id: 'AA-001' }, { id: 'AA-002' }, { id: 'AA-003' }, { id: 'AA-004' }, { id: 'AA-005' }]));
  assert.equal(r['AA-001'].status, 'error');
  assert.equal(r['AA-001'].note, 'TypeError: bad call');
  assert.equal(r['AA-002'].status, 'error');
  assert.equal(r['AA-003'].status, 'timeout');
  assert.match(r['AA-003'].note, /timed out after 30 ms/);
  assert.equal(r['AA-004'].status, 'error', 'a test must return an observation or a value');
  assert.equal(r['AA-005'].status, 'error', 'a catalog entry with no code is an error');
});

test('cleanup callbacks run after a test, in reverse order, even when it times out', async () => {
  const kit = freshHarness();
  const calls = [];
  kit.define('AA-001', { timeoutMs: 30 }, (ctx) => {
    ctx.onCleanup(() => calls.push('first'));
    ctx.onCleanup(() => {
      calls.push('second');
      throw new Error('cleanup failures are ignored');
    });
    return new Promise(() => {});
  });
  kit.define('AA-002', () => ({ observed: true }));
  const r = byId(await run(kit, [{ id: 'AA-001' }, { id: 'AA-002' }]));
  assert.deepEqual(calls, ['second', 'first']);
  assert.equal(r['AA-002'].observed, true, 'the next test still runs');
});

test('progress is reported before and after each test', async () => {
  const kit = freshHarness();
  kit.define('AA-001', () => ({ observed: true }));
  kit.define('AA-002', () => ({ observed: true }));
  const seen = [];
  await run(kit, [{ id: 'AA-001' }, { id: 'AA-002' }], {
    onProgress: (done, total, id, result) => seen.push(`${done}/${total} ${id} ${result ? 'done' : 'start'}`)
  });
  assert.deepEqual(seen, ['0/2 AA-001 start', '1/2 AA-001 done', '1/2 AA-002 start', '2/2 AA-002 done']);
});

test('the real catalog only names prerequisites that come earlier in the list', () => {
  const position = new Map(catalog.tests.map((t, index) => [t.id, index]));
  for (const t of catalog.tests) {
    assert.ok(Array.isArray(t.needs), `${t.id} has a needs list`);
    for (const need of t.needs) {
      assert.ok(position.has(need), `${t.id} needs ${need}, which is not in the catalog`);
      assert.ok(position.get(need) < position.get(t.id), `${t.id} needs ${need}, which runs after it`);
    }
  }
});
