import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { catalog, core, evaluate, KIT_VERSION, listProfiles, loadProfile, ROOT } from '../src/kit.mjs';
import { makeReport } from './helpers.mjs';

const hd = loadProfile('hd-baseline');

test('a device that passes every required test is certified', () => {
  const ev = evaluate(makeReport(), hd);
  assert.equal(ev.verdict, 'certified');
  assert.equal(ev.verdictLabel, 'CERTIFIED');
  assert.equal(ev.blocking.length, 0);
  assert.equal(ev.counts.required.pass, ev.counts.required.total);
});

test('one failed required test blocks certification and explains the fix', () => {
  const ev = evaluate(makeReport({ 'MSE-010': { observed: false, note: 'Playback did not advance.' } }), hd);
  assert.equal(ev.verdict, 'not_certified');
  assert.deepEqual(ev.blocking.map((b) => b.id), ['MSE-010']);
  assert.equal(ev.blocking[0].reason, 'Playback did not advance.');
  assert.ok(ev.blocking[0].remediation.length > 20, 'a blocking failure carries remediation text');
  assert.ok(ev.blocking[0].requirement.includes('MUST'));
});

test('a failed optional test does not block', () => {
  const ev = evaluate(makeReport({ 'EME-003': { observed: false } }), hd);
  assert.equal(ev.verdict, 'certified');
  assert.equal(ev.counts.optional.fail, 1);
});

test('a test the profile does not list is informational', () => {
  const ev = evaluate(makeReport({ 'HDR-001': { observed: false } }), hd);
  assert.equal(ev.verdict, 'certified');
  assert.equal(ev.tests.find((t) => t.id === 'HDR-001').level, 'info');
});

test('a required test that could not complete makes the run incomplete, not failed', () => {
  for (const status of ['error', 'timeout']) {
    const ev = evaluate(makeReport({ 'EME-001': { status, observed: undefined, note: 'insecure context' } }), hd);
    assert.equal(ev.verdict, 'incomplete', status);
    assert.equal(ev.blocking[0].outcome, 'error');
    assert.match(ev.blocking[0].reason, /insecure context/);
  }
});

test('a missing result for a required test makes the run incomplete', () => {
  const ev = evaluate(makeReport({ 'NET-001': null }), hd);
  assert.equal(ev.verdict, 'incomplete');
  assert.match(ev.blocking[0].reason, /No result/);
});

test('a real failure outranks an incomplete test', () => {
  const ev = evaluate(makeReport({
    'EME-001': { status: 'error', observed: undefined },
    'MSE-002': { observed: false }
  }), hd);
  assert.equal(ev.verdict, 'not_certified');
  assert.equal(ev.blocking.length, 2);
});

test('not applicable never blocks, even on a required test', () => {
  const ev = evaluate(makeReport({ 'CLAIM-003': { status: 'na', observed: undefined, note: 'HEVC is not declared.' } }), hd);
  assert.equal(ev.verdict, 'certified');
  assert.equal(ev.counts.required.na, 1);
});

test('metric tests are judged against the profile threshold, inclusive', () => {
  const at = evaluate(makeReport({ 'PERF-001': { value: 3000 } }), hd);
  assert.equal(at.tests.find((t) => t.id === 'PERF-001').outcome, 'pass');

  const over = evaluate(makeReport({ 'PERF-001': { value: 3000.5 } }), hd);
  assert.equal(over.verdict, 'not_certified');
  assert.equal(over.blocking[0].reason, 'Measured 3000.5 ms. Limit: at most 3000 ms.');
});

test('the same report can be scored again against a stricter profile', () => {
  const report = makeReport({ 'PERF-001': { value: 2500 } });
  assert.equal(evaluate(report, hd).verdict, 'certified');
  const premium = evaluate(report, loadProfile('uhd-hdr-premium'));
  assert.equal(premium.verdict, 'not_certified');
  assert.deepEqual(premium.blocking.map((b) => b.id), ['PERF-001']);
});

test('a metric test with no measurement is an error, not a pass', () => {
  const ev = evaluate(makeReport({ 'PERF-001': { value: undefined } }), hd);
  assert.equal(ev.tests.find((t) => t.id === 'PERF-001').outcome, 'error');
  assert.equal(ev.verdict, 'incomplete');
});

test('results for unknown test ids are reported but do not affect the verdict', () => {
  const report = makeReport();
  report.results.push({ id: 'XYZ-999', status: 'ok', observed: false });
  const ev = evaluate(report, hd);
  assert.equal(ev.verdict, 'certified');
  assert.deepEqual(ev.unknownResults, ['XYZ-999']);
});

test('validateProfile rejects unknown tests, bad levels and misplaced thresholds', () => {
  const problems = core.validateProfile({
    id: 'x',
    version: '1',
    tests: {
      'NOPE-001': { level: 'required' },
      'PLAT-001': { level: 'mandatory' },
      'MSE-001': { level: 'required', threshold: { max: 1 } },
      'PERF-001': { level: 'required', threshold: { max: 'fast' } }
    }
  }, catalog);
  assert.equal(problems.length, 4);
  assert.match(problems.join('\n'), /NOPE-001: not in the test catalog/);
  assert.match(problems.join('\n'), /MSE-001: thresholds only apply to metric tests/);
});

test('validateReport accepts a well-formed report', () => {
  assert.deepEqual(core.validateReport(makeReport()), []);
});

test('validateReport rejects malformed input', () => {
  const cases = [
    [null, /not an object/],
    [{ ...makeReport(), schema: 'other' }, /schema must be/],
    [{ ...makeReport(), runId: '../../etc/passwd' }, /runId/],
    [{ ...makeReport(), startedAt: 'yesterday' }, /startedAt/],
    [{ ...makeReport(), device: {} }, /userAgent/],
    [{ ...makeReport(), results: 'none' }, /results must be an array/],
    [{ ...makeReport(), results: [{ id: 'bad id', status: 'ok' }] }, /id is invalid/],
    [{ ...makeReport(), results: [{ id: 'PLAT-001', status: 'great' }] }, /status must be/],
    [{ ...makeReport(), results: [{ id: 'PLAT-001', status: 'ok', value: 'NaN' }] }, /value must be a number/],
    [{ ...makeReport(), results: [{ id: 'PLAT-001', status: 'ok' }, { id: 'PLAT-001', status: 'ok' }] }, /more than once/]
  ];
  for (const [report, pattern] of cases) {
    assert.match(core.validateReport(report).join('\n'), pattern);
  }
});

test('every shipped profile is valid and targets the current spec', () => {
  const ids = listProfiles();
  assert.deepEqual(ids, ['dev-smoke', 'hd-baseline', 'uhd-hdr-premium']);
  for (const id of ids) {
    const profile = loadProfile(id);
    assert.equal(profile.id, id);
    assert.equal(profile.specVersion, catalog.specVersion);
  }
});

test('the premium profile requires everything the baseline requires', () => {
  const premium = loadProfile('uhd-hdr-premium');
  for (const [id, entry] of Object.entries(hd.tests)) {
    if (entry.level === 'required') {
      assert.equal(premium.tests[id] && premium.tests[id].level, 'required', id);
    }
  }
});

test('loadProfile refuses ids that could escape the profiles folder', () => {
  assert.throws(() => loadProfile('../package'), /Invalid profile id/);
  assert.throws(() => loadProfile('missing'), /Unknown profile/);
});

test('the catalog is internally consistent', () => {
  const categories = new Set(catalog.categories.map((c) => c.id));
  const seen = new Set();
  for (const t of catalog.tests) {
    assert.match(t.id, /^[A-Z]{2,6}-\d{3}$/);
    assert.ok(!seen.has(t.id), `${t.id} is defined twice`);
    seen.add(t.id);
    assert.ok(categories.has(t.category), `${t.id} has an unknown category`);
    assert.ok(['boolean', 'metric'].includes(t.type), t.id);
    assert.ok(['capability', 'behavior', 'performance'].includes(t.kind), t.id);
    assert.ok(['deterministic', 'timing'].includes(t.stability), t.id);
    assert.match(t.requirement, /\b(MUST|SHOULD|MAY)\b/, `${t.id} requirement needs a requirement keyword`);
    assert.ok(t.remediation.length > 20, `${t.id} needs remediation text`);
    if (t.type === 'metric') {
      assert.ok(t.unit, `${t.id} needs a unit`);
      assert.ok(t.threshold, `${t.id} needs a default threshold`);
    }
  }
});

test('spec/SPEC.md is exactly what the generator produces from the catalog and profiles', async () => {
  const { buildSpec } = await import('../tools/build-spec.mjs');
  assert.equal(readFileSync(join(ROOT, 'spec', 'SPEC.md'), 'utf8'), buildSpec(),
    'spec/SPEC.md is out of date. Run "npm run spec".');
});

test('every catalog test says why it exists and how it is tested', () => {
  for (const t of catalog.tests) {
    assert.ok(t.why && t.why.length > 30, `${t.id} needs a "why"`);
    assert.ok(t.how && t.how.length > 20, `${t.id} needs a "how"`);
  }
});

test('every catalog test has a spec section, and the spec names no unknown tests', () => {
  const spec = readFileSync(join(ROOT, 'spec', 'SPEC.md'), 'utf8');
  const anchors = new Set([...spec.matchAll(/<a id="([a-z]+-\d{3})"><\/a>/g)].map((m) => m[1].toUpperCase()));
  const ids = new Set(catalog.tests.map((t) => t.id));
  for (const id of ids) {
    assert.ok(anchors.has(id), `spec/SPEC.md has no anchor for ${id}`);
  }
  for (const id of anchors) {
    assert.ok(ids.has(id), `spec/SPEC.md describes ${id}, which is not in the catalog`);
  }
  assert.match(spec, new RegExp(`Version ${catalog.specVersion.replace('.', '\\.')}\\b`));
});

test('the device harness and the package agree on the kit version', () => {
  const harness = readFileSync(join(ROOT, 'suite', 'js', 'harness.js'), 'utf8');
  assert.equal(/var VERSION = '([^']+)'/.exec(harness)[1], KIT_VERSION);
});

test('every catalog test has code registered under the same id', () => {
  const dir = join(ROOT, 'suite', 'js');
  const source = ['tests-platform.js', 'tests-media.js', 'tests-drm.js', 'tests-display.js', 'tests-performance.js']
    .map((name) => readFileSync(join(dir, name), 'utf8')).join('\n');
  const defined = new Set([...source.matchAll(/(?:define|declareTest|claimTest)\('([A-Z]+-\d{3})'/g)].map((m) => m[1]));
  for (const t of catalog.tests) {
    assert.ok(defined.has(t.id), `${t.id} has no test code`);
  }
  assert.equal(defined.size, catalog.tests.length, 'test code exists for an id that is not in the catalog');
});
