// Program metrics computed from saved results. These are the numbers a
// certification program is run by: how often a device passes on its first
// attempt, how long it takes to get to a pass, what blocks it, and how much of
// the suite gives different answers on identical runs.
//
// Definitions live in docs/metrics.md. Keep the two in step.
import { catalog } from './kit.mjs';
import { deviceName } from './store.mjs';

const titles = new Map(catalog.tests.map((test) => [test.id, test.title]));
const stability = new Map(catalog.tests.map((test) => [test.id, test.stability]));

function median(values) {
  if (!values.length) {
    return null;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function startTime(record) {
  return Date.parse(record.report.startedAt);
}

/** One row per device and profile: the unit a certification attempt is counted in. */
function summarizeDevices(records) {
  const groups = new Map();
  for (const record of records) {
    const key = `${deviceName(record)}\u0000${record.evaluation.profile.id}`;
    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key).push(record);
  }

  const devices = [];
  for (const runs of groups.values()) {
    runs.sort((a, b) => startTime(a) - startTime(b));
    const first = runs[0];
    const latest = runs[runs.length - 1];
    const passIndex = runs.findIndex((run) => run.evaluation.verdict === 'certified');
    devices.push({
      device: deviceName(first),
      profile: first.evaluation.profile.id,
      runs: runs.length,
      firstRunVerdict: first.evaluation.verdict,
      everCertified: passIndex >= 0,
      runsToFirstPass: passIndex >= 0 ? passIndex + 1 : null,
      hoursToFirstPass: passIndex >= 0 ? (startTime(runs[passIndex]) - startTime(first)) / 3600000 : null,
      latestVerdict: latest.evaluation.verdict,
      latestBlocking: latest.evaluation.blocking.map((b) => b.id)
    });
  }
  return devices.sort((a, b) => a.device.localeCompare(b.device) || a.profile.localeCompare(b.profile));
}

/**
 * Flakiness is measured only on repeat groups: runs made back to back on the same
 * device with `certkit run --repeat`. A test is flaky in a group when those
 * identical runs did not all give the same outcome.
 */
function summarizeFlakiness(records) {
  const groups = new Map();
  for (const record of records) {
    const id = record.report.groupId;
    if (!id) {
      continue;
    }
    const key = `${id}\u0000${record.evaluation.profile.id}`;
    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key).push(record);
  }

  let slots = 0;
  let flakySlots = 0;
  let repeatGroups = 0;
  const perTest = new Map();

  for (const runs of groups.values()) {
    if (runs.length < 2) {
      continue;
    }
    repeatGroups += 1;
    const outcomes = new Map();
    for (const run of runs) {
      for (const row of run.evaluation.tests) {
        if (!outcomes.has(row.id)) {
          outcomes.set(row.id, []);
        }
        outcomes.get(row.id).push(row.outcome);
      }
    }
    for (const [id, seen] of outcomes) {
      slots += 1;
      if (new Set(seen).size > 1) {
        flakySlots += 1;
        const entry = perTest.get(id) || { id, title: titles.get(id) || id, stability: stability.get(id) || null, groups: 0, outcomes: {} };
        entry.groups += 1;
        for (const outcome of seen) {
          entry.outcomes[outcome] = (entry.outcomes[outcome] || 0) + 1;
        }
        perTest.set(id, entry);
      }
    }
  }

  return {
    repeatGroups,
    testSlots: slots,
    flakySlots,
    flakeRate: slots ? flakySlots / slots : null,
    flakyTests: [...perTest.values()].sort((a, b) => b.groups - a.groups || a.id.localeCompare(b.id))
  };
}

/** Counts, per test, how many devices it is blocking on their most recent run. */
function summarizeBlockers(devices) {
  const counts = new Map();
  for (const device of devices) {
    for (const id of device.latestBlocking) {
      counts.set(id, (counts.get(id) || 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([id, count]) => ({ id, title: titles.get(id) || id, devices: count }))
    .sort((a, b) => b.devices - a.devices || a.id.localeCompare(b.id));
}

export function computeStats(records) {
  const devices = summarizeDevices(records);
  const certified = devices.filter((d) => d.everCertified);
  return {
    runs: records.length,
    devices,
    deviceCount: devices.length,
    firstRunPassRate: devices.length
      ? devices.filter((d) => d.firstRunVerdict === 'certified').length / devices.length
      : null,
    certifiedRate: devices.length ? certified.length / devices.length : null,
    medianRunsToFirstPass: median(certified.map((d) => d.runsToFirstPass)),
    medianHoursToFirstPass: median(certified.map((d) => d.hoursToFirstPass)),
    blockers: summarizeBlockers(devices),
    flakiness: summarizeFlakiness(records)
  };
}

function percent(value) {
  return value === null ? 'n/a' : `${(value * 100).toFixed(0)}%`;
}

function hours(value) {
  if (value === null) {
    return 'n/a';
  }
  return value < 1 ? `${Math.round(value * 60)} min` : `${value.toFixed(1)} h`;
}

const VERDICT_TEXT = { certified: 'certified', not_certified: 'not certified', incomplete: 'incomplete' };

export function formatStats(stats) {
  const lines = [];
  lines.push(`Results: ${stats.runs} runs across ${stats.deviceCount} device and profile pairs`);
  lines.push('');
  lines.push('Certification funnel');
  lines.push(`  First-run pass rate        ${percent(stats.firstRunPassRate)}`);
  lines.push(`  Certified so far           ${percent(stats.certifiedRate)}`);
  lines.push(`  Median runs to first pass  ${stats.medianRunsToFirstPass === null ? 'n/a' : stats.medianRunsToFirstPass}`);
  lines.push(`  Median time to first pass  ${hours(stats.medianHoursToFirstPass)}`);
  lines.push('');
  lines.push('Devices');
  const width = Math.max(6, ...stats.devices.map((d) => d.device.length));
  for (const d of stats.devices) {
    const blocked = d.latestBlocking.length ? `  blocked by ${d.latestBlocking.join(', ')}` : '';
    const runs = `${String(d.runs).padStart(3)} ${d.runs === 1 ? 'run ' : 'runs'}`;
    lines.push(`  ${d.device.padEnd(width)}  ${d.profile.padEnd(16)} ${runs}  ${VERDICT_TEXT[d.latestVerdict]}${blocked}`);
  }
  lines.push('');
  lines.push('What blocks devices most (latest run of each)');
  if (!stats.blockers.length) {
    lines.push('  Nothing is blocking any device.');
  }
  for (const b of stats.blockers) {
    lines.push(`  ${b.id.padEnd(10)} ${String(b.devices).padStart(3)} ${b.devices === 1 ? 'device ' : 'devices'}  ${b.title}`);
  }
  lines.push('');
  lines.push('Flakiness (from --repeat groups)');
  const f = stats.flakiness;
  if (!f.repeatGroups) {
    lines.push('  No repeat groups yet. Run "certkit run --repeat 5" to measure it.');
  } else {
    lines.push(`  Flake rate  ${(f.flakeRate * 100).toFixed(1)}%  (${f.flakySlots} of ${f.testSlots} test slots in ${f.repeatGroups} repeat groups)`);
    for (const t of f.flakyTests) {
      const seen = Object.entries(t.outcomes).map(([outcome, n]) => `${outcome} ${n}`).join(', ');
      lines.push(`  ${t.id.padEnd(10)} ${t.title}  [${seen}]`);
    }
  }
  return lines.join('\n');
}
