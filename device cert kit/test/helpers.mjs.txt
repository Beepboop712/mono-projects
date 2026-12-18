// Builders for synthetic reports and results. Tests state only what they care
// about; everything else defaults to a device that passes every test.
import { catalog, core, evaluate, loadProfile } from '../src/kit.mjs';

let counter = 0;

/** A passing observation for one catalog test. */
function passingResult(test) {
  if (test.type === 'metric') {
    // Comfortably inside every shipped threshold for that unit.
    const values = { px: 2160, GB: 8, ms: 100, '%': 0, fps: 60 };
    return { id: test.id, status: 'ok', value: values[test.unit], durationMs: 5 };
  }
  return { id: test.id, status: 'ok', observed: true, durationMs: 5 };
}

/**
 * Builds a well-formed device report.
 * overrides maps a test id to the fields to change, or to null to drop the result.
 */
export function makeReport(overrides = {}, meta = {}) {
  counter += 1;
  const results = [];
  for (const test of catalog.tests) {
    if (overrides[test.id] === null) {
      continue;
    }
    results.push({ ...passingResult(test), ...(overrides[test.id] || {}) });
  }
  return {
    schema: core.REPORT_SCHEMA,
    kitVersion: '0.1.0',
    specVersion: catalog.specVersion,
    runId: meta.runId || `run${String(counter).padStart(6, '0')}`,
    groupId: meta.groupId || null,
    startedAt: meta.startedAt || '2026-01-01T00:00:00.000Z',
    finishedAt: '2026-01-01T00:00:20.000Z',
    durationMs: 20000,
    device: {
      label: meta.label === undefined ? 'Test device' : meta.label,
      userAgent: meta.userAgent || 'TestAgent/1.0',
      platform: 'test',
      language: 'en',
      screen: { width: 1920, height: 1080, devicePixelRatio: 1, colorDepth: 24 },
      viewport: { width: 1920, height: 1080 },
      deviceMemoryGb: 8,
      hardwareConcurrency: 4,
      secureContext: true
    },
    capabilities: null,
    results
  };
}

/** Builds a saved result: a report plus its evaluation against a profile. */
export function makeRecord(overrides = {}, meta = {}) {
  const report = makeReport(overrides, meta);
  return {
    schema: 'certkit.result/1',
    savedAt: report.startedAt,
    driver: meta.driver || { kind: 'manual' },
    report,
    evaluation: evaluate(report, loadProfile(meta.profile || 'hd-baseline'))
  };
}

/** Collects what a CLI command prints. */
export function captureIo() {
  const out = [];
  const err = [];
  return {
    io: { out: (line) => out.push(String(line)), err: (line) => err.push(String(line)) },
    out,
    err,
    text: () => out.join('\n')
  };
}
