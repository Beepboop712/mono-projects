import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeStats, formatStats } from '../src/stats.mjs';
import { makeRecord } from './helpers.mjs';

const FAIL_DRM = { 'EME-002': { observed: false } };
const FAIL_PLAYBACK = { 'MSE-010': { observed: false } };

test('first-run pass rate counts devices, not runs', () => {
  const stats = computeStats([
    // Device A passes on its first run.
    makeRecord({}, { label: 'A', startedAt: '2026-03-01T09:00:00Z' }),
    // Device B fails twice, then passes.
    makeRecord(FAIL_DRM, { label: 'B', startedAt: '2026-03-01T09:00:00Z' }),
    makeRecord(FAIL_DRM, { label: 'B', startedAt: '2026-03-01T15:00:00Z' }),
    makeRecord({}, { label: 'B', startedAt: '2026-03-02T09:00:00Z' }),
    // Device C has failed once and not passed yet.
    makeRecord(FAIL_PLAYBACK, { label: 'C', startedAt: '2026-03-01T09:00:00Z' })
  ]);

  assert.equal(stats.runs, 5);
  assert.equal(stats.deviceCount, 3);
  assert.equal(stats.firstRunPassRate, 1 / 3);
  assert.equal(stats.certifiedRate, 2 / 3);

  const b = stats.devices.find((d) => d.device === 'B');
  assert.equal(b.runsToFirstPass, 3);
  assert.equal(b.hoursToFirstPass, 24);
  assert.equal(b.firstRunVerdict, 'not_certified');
  assert.equal(b.latestVerdict, 'certified');

  // Medians are over devices that reached a pass: A (1 run, 0 h) and B (3 runs, 24 h).
  assert.equal(stats.medianRunsToFirstPass, 2);
  assert.equal(stats.medianHoursToFirstPass, 12);
});

test('blockers come from each device\'s latest run only', () => {
  const stats = computeStats([
    makeRecord(FAIL_DRM, { label: 'A', startedAt: '2026-03-01T09:00:00Z' }),
    makeRecord({}, { label: 'A', startedAt: '2026-03-02T09:00:00Z' }),          // fixed
    makeRecord(FAIL_DRM, { label: 'B', startedAt: '2026-03-01T09:00:00Z' }),
    makeRecord({ ...FAIL_DRM, ...FAIL_PLAYBACK }, { label: 'C', startedAt: '2026-03-01T09:00:00Z' })
  ]);
  assert.deepEqual(stats.blockers.map((b) => [b.id, b.devices]), [['EME-002', 2], ['MSE-010', 1]]);
});

test('the same device against two profiles is two certification attempts', () => {
  const stats = computeStats([
    makeRecord({}, { label: 'A', profile: 'hd-baseline' }),
    makeRecord({ 'HDR-001': { observed: false } }, { label: 'A', profile: 'uhd-hdr-premium' })
  ]);
  assert.equal(stats.deviceCount, 2);
  assert.equal(stats.firstRunPassRate, 0.5);
});

test('flake rate is the share of tests that disagreed inside a repeat group', () => {
  const slow = { 'PERF-001': { value: 9000 } };
  const stats = computeStats([
    makeRecord({}, { label: 'A', groupId: 'g1', startedAt: '2026-03-01T09:00:00Z' }),
    makeRecord(slow, { label: 'A', groupId: 'g1', startedAt: '2026-03-01T09:01:00Z' }),
    makeRecord({}, { label: 'A', groupId: 'g1', startedAt: '2026-03-01T09:02:00Z' }),
    // A run outside any repeat group never counts toward flakiness.
    makeRecord(slow, { label: 'B', startedAt: '2026-03-01T09:00:00Z' })
  ]);
  const f = stats.flakiness;
  assert.equal(f.repeatGroups, 1);
  assert.equal(f.testSlots, 30);
  assert.equal(f.flakySlots, 1);
  assert.equal(f.flakeRate, 1 / 30);
  assert.deepEqual(f.flakyTests.map((t) => t.id), ['PERF-001']);
  assert.deepEqual(f.flakyTests[0].outcomes, { pass: 2, fail: 1 });
  assert.equal(f.flakyTests[0].stability, 'timing');
});

test('a consistent failure is not a flake', () => {
  const stats = computeStats([
    makeRecord(FAIL_DRM, { label: 'A', groupId: 'g1', startedAt: '2026-03-01T09:00:00Z' }),
    makeRecord(FAIL_DRM, { label: 'A', groupId: 'g1', startedAt: '2026-03-01T09:01:00Z' })
  ]);
  assert.equal(stats.flakiness.flakySlots, 0);
  assert.equal(stats.flakiness.flakeRate, 0);
});

test('with no results the rates are null rather than zero', () => {
  const stats = computeStats([]);
  assert.equal(stats.firstRunPassRate, null);
  assert.equal(stats.flakiness.flakeRate, null);
  assert.equal(stats.medianRunsToFirstPass, null);
});

test('the text report states the funnel, the blockers and flakiness', () => {
  const text = formatStats(computeStats([
    makeRecord({}, { label: 'A' }),
    makeRecord(FAIL_DRM, { label: 'B' })
  ]));
  assert.match(text, /First-run pass rate\s+50%/);
  assert.match(text, /EME-002\s+1 device\s+Commercial DRM key system available/);
  assert.match(text, /No repeat groups yet/);
});
