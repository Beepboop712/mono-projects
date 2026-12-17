// Reads and writes result files. A result is the raw device report, how it was
// driven, and the evaluation that was made of it at the time.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { core } from './kit.mjs';
import { renderHtml } from './report/html.mjs';

export const RESULT_SCHEMA = 'certkit.result/1';

/** A filesystem-safe fragment. Device labels and ids are untrusted input. */
export function slug(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'device';
}

function stamp(iso) {
  return new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
}

/** The name shown for a device: its label if it has one, otherwise the driver's. */
export function deviceName(record) {
  return record.report.device.label || (record.driver && record.driver.label) || 'Unnamed device';
}

/** Writes <out>/<time>-<device>-<run>.json and a matching .html scorecard. */
export function saveResult(outDir, { report, evaluation, driver }) {
  mkdirSync(outDir, { recursive: true });
  const record = {
    schema: RESULT_SCHEMA,
    savedAt: new Date().toISOString(),
    driver: driver || { kind: 'manual' },
    report,
    evaluation
  };
  const base = `${stamp(report.startedAt)}-${slug(deviceName(record))}-${slug(report.runId)}`;
  const jsonPath = join(outDir, `${base}.json`);
  const htmlPath = join(outDir, `${base}.html`);
  writeFileSync(jsonPath, JSON.stringify(record, null, 2) + '\n');
  writeFileSync(htmlPath, renderHtml(record));
  return { record, jsonPath, htmlPath };
}

/**
 * Reads either a saved result or a raw report (for example one downloaded from
 * the device page) and returns it in result shape. Throws if it is neither.
 */
export function readResultFile(path) {
  const data = JSON.parse(readFileSync(path, 'utf8'));
  const report = data && data.schema === RESULT_SCHEMA ? data.report : data;
  const problems = core.validateReport(report);
  if (problems.length) {
    throw new Error(`${path} is not a certkit report: ${problems.slice(0, 3).join('; ')}`);
  }
  if (data.schema === RESULT_SCHEMA) {
    return data;
  }
  return { schema: RESULT_SCHEMA, savedAt: null, driver: { kind: 'manual' }, report, evaluation: null };
}

/** Loads every saved result in a folder, oldest first. Other files are ignored. */
export function loadResults(dir) {
  let names;
  try {
    names = readdirSync(dir);
  } catch {
    return [];
  }
  const records = [];
  for (const name of names) {
    if (!name.endsWith('.json')) {
      continue;
    }
    try {
      const record = readResultFile(join(dir, name));
      if (record.evaluation) {
        records.push(record);
      }
    } catch {
      // Not a result file. Skip it.
    }
  }
  return records.sort((a, b) => Date.parse(a.report.startedAt) - Date.parse(b.report.startedAt));
}
