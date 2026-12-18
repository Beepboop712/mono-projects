// Command line interface. See HELP below, or docs in README.md.
//
// Exit codes: 0 success (every run certified, or --report-only),
//             1 at least one run was not certified,
//             2 the kit could not run (bad arguments, browser failed to start).
import { appendFileSync, writeFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { BROWSERS, runInBrowser } from './drivers/playwright.mjs';
import { catalog, core, evaluate, KIT_VERSION, listProfiles, loadProfile, randomId } from './kit.mjs';
import { renderHtml } from './report/html.mjs';
import { renderMarkdownSummary } from './report/markdown.mjs';
import { startCollector } from './server.mjs';
import { computeStats, formatStats } from './stats.mjs';
import { deviceName, loadResults, readResultFile, saveResult } from './store.mjs';

const HELP = `certkit ${KIT_VERSION}: conformance and certification tests for streaming devices

Usage
  certkit run [options]        Run the suite in a browser and save a scorecard
  certkit serve [options]      Wait for a real device (TV, set-top box) to run the suite
  certkit evaluate <file>      Score a saved report again, optionally against another profile
  certkit stats [--dir DIR]    Certification program metrics from saved results
  certkit list [--profile ID]  List the tests and how a profile treats them
  certkit profiles             List the certification profiles

run options
  -b, --browser NAME    chromium, chrome, msedge, firefox, webkit, or all. Repeatable. Default chromium
  -p, --profile ID      Certification profile. Default hd-baseline
  -n, --repeat N        Run N times in a row to measure flakiness. Default 1
  -o, --out DIR         Where to write results. Default reports
      --label TEXT      Name for the device under test. Default is the browser's name
      --screen WxH      Screen size to present. Default 1920x1080
      --headed          Show the browser window
      --timeout SEC     Give up on a run after this long. Default 180
      --report-only     Exit 0 even when a run is not certified
      --only IDS        Run only these test ids (comma-separated). For debugging one test;
                        the verdict is INCOMPLETE because the rest have no result
      --json            Print a machine-readable summary to stdout

serve options
      --port N          Port to listen on. Default 8787
      --lan             Listen on all interfaces so a device on your network can connect
  -o, --out DIR         Where to write results. Default reports

evaluate options
  -p, --profile ID      Profile to score against. Default is the one the result was saved with
      --html FILE       Also write a scorecard to FILE
      --json            Print the evaluation as JSON

Exit codes
  0 success, 1 at least one run was not certified, 2 the kit could not run
`;

class UsageError extends Error {}

function sleep(ms) {
  return new Promise((done) => setTimeout(done, ms));
}

function toInt(text, name, min, max) {
  const n = Number(text);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new UsageError(`--${name} must be a whole number from ${min} to ${max}.`);
  }
  return n;
}

function parseScreen(text) {
  const match = /^(\d{3,5})x(\d{3,5})$/.exec(text);
  if (!match) {
    throw new UsageError('--screen must look like 1920x1080.');
  }
  return { width: Number(match[1]), height: Number(match[2]) };
}

function expandBrowsers(list) {
  const names = [];
  for (const item of list && list.length ? list : ['chromium']) {
    for (const name of item.split(',').map((s) => s.trim()).filter(Boolean)) {
      if (name === 'all') {
        names.push('chromium', 'firefox', 'webkit');
      } else if (BROWSERS[name]) {
        names.push(name);
      } else {
        throw new UsageError(`Unknown browser "${name}". Choose from: ${Object.keys(BROWSERS).join(', ')}, all.`);
      }
    }
  }
  return [...new Set(names)];
}

function parse(args, options, allowPositionals = false) {
  try {
    return parseArgs({ args, options, allowPositionals });
  } catch (err) {
    throw new UsageError(err.message);
  }
}

function shortPath(path) {
  const rel = relative(process.cwd(), path);
  return rel.startsWith('..') ? path : rel;
}

function driverLine(driver) {
  if (!driver || driver.kind !== 'playwright') {
    return 'opened on the device';
  }
  return `${driver.label} ${driver.version}, ${driver.headless ? 'headless' : 'headed'}`;
}

/** The lines printed for one result: verdict, counts, and what is blocking it. */
export function describeResult(record) {
  const ev = record.evaluation;
  const req = ev.counts.required;
  const opt = ev.counts.optional;
  // When no label was given, the device is named after the browser. Say it once.
  const named = !(record.driver && record.driver.kind === 'playwright' && deviceName(record) === record.driver.label);
  const lines = [
    named ? `${deviceName(record)}  (${driverLine(record.driver)})` : driverLine(record.driver),
    `  ${core.VERDICT_LABELS[ev.verdict]}  ${ev.profile.id} ${ev.profile.version}  ` +
      `required ${req.pass}/${req.total - req.na}, optional ${opt.pass}/${opt.total - opt.na}, ` +
      `${(record.report.durationMs / 1000).toFixed(1)} s`
  ];
  for (const b of ev.blocking) {
    lines.push(`    ${b.outcome === 'fail' ? 'FAIL ' : 'ERROR'} ${b.id}  ${b.title}`);
    lines.push(`          ${b.reason}`);
  }
  return lines.join('\n');
}

function summaryRow(result) {
  const ev = result.record.evaluation;
  return {
    device: deviceName(result.record),
    browser: result.record.driver.browser || null,
    browserVersion: result.record.driver.version || null,
    profile: ev.profile.id,
    runId: result.record.report.runId,
    groupId: result.record.report.groupId,
    verdict: ev.verdict,
    required: ev.counts.required,
    optional: ev.counts.optional,
    blocking: ev.blocking.map((b) => b.id),
    json: result.jsonPath,
    html: result.htmlPath
  };
}

async function cmdRun(args, io) {
  const { values } = parse(args, {
    browser: { type: 'string', short: 'b', multiple: true },
    profile: { type: 'string', short: 'p', default: 'hd-baseline' },
    repeat: { type: 'string', short: 'n', default: '1' },
    out: { type: 'string', short: 'o', default: 'reports' },
    label: { type: 'string' },
    screen: { type: 'string', default: '1920x1080' },
    headed: { type: 'boolean', default: false },
    timeout: { type: 'string', default: '180' },
    'report-only': { type: 'boolean', default: false },
    only: { type: 'string' },
    json: { type: 'boolean', default: false }
  });
  if (values.only && !/^[A-Z]{2,6}-\d{3}(,[A-Z]{2,6}-\d{3})*$/.test(values.only)) {
    throw new UsageError('--only takes test ids separated by commas, for example MSE-010,MSE-011.');
  }
  const profile = loadProfile(values.profile);
  const browsers = expandBrowsers(values.browser);
  const repeat = toInt(values.repeat, 'repeat', 1, 50);
  const timeoutMs = toInt(values.timeout, 'timeout', 10, 3600) * 1000;
  const screen = parseScreen(values.screen);
  const outDir = resolve(values.out);
  const log = values.json ? io.err : io.out;

  // Each run gets an id. The collector only accepts reports for ids it is waiting on.
  const waiting = new Map();
  const collector = await startCollector({
    onReport: async ({ report }) => {
      const deliver = waiting.get(report.runId);
      if (!deliver) {
        throw Object.assign(new Error('The collector is not waiting for this run id'), { status: 409 });
      }
      waiting.delete(report.runId);
      deliver(report);
      return { received: true };
    }
  });

  const saved = [];
  let harnessErrors = 0;
  try {
    for (const name of browsers) {
      const groupId = repeat > 1 ? randomId() : null;
      for (let i = 0; i < repeat; i++) {
        const runId = randomId();
        const query = new URLSearchParams({
          profile: profile.id,
          collector: '1',
          run: runId,
          label: values.label || BROWSERS[name].label
        });
        if (groupId) {
          query.set('group', groupId);
        }
        if (values.only) {
          query.set('only', values.only);
        }
        const arrived = new Promise((deliver) => waiting.set(runId, deliver));
        try {
          const { state, driver } = await runInBrowser({
            name,
            url: `${collector.url}/?${query}`,
            headed: values.headed,
            screen,
            timeoutMs
          });
          if (state.fatal) {
            throw new Error(`The suite could not start: ${state.fatal}`);
          }
          const report = await Promise.race([arrived, sleep(5000).then(() => null)]);
          if (!report) {
            throw new Error('The page finished but its report never reached the collector.');
          }
          const result = saveResult(outDir, { report, evaluation: evaluate(report, profile), driver });
          saved.push(result);
          log(describeResult(result.record));
          log(`  scorecard: ${shortPath(result.htmlPath)}`);
        } catch (err) {
          harnessErrors += 1;
          waiting.delete(runId);
          log(`${name}: could not run. ${err.message}`);
        }
      }
    }
  } finally {
    await collector.close();
  }

  if (process.env.GITHUB_STEP_SUMMARY && saved.length) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, renderMarkdownSummary(saved.map((r) => r.record)));
  }
  if (values.json) {
    io.out(JSON.stringify({ runs: saved.map(summaryRow), harnessErrors }, null, 2));
  }

  if (harnessErrors) {
    return 2;
  }
  if (values['report-only']) {
    return 0;
  }
  return saved.every((r) => r.record.evaluation.verdict === 'certified') ? 0 : 1;
}

function lanAddresses() {
  const found = [];
  for (const list of Object.values(networkInterfaces())) {
    for (const net of list || []) {
      if (net.family === 'IPv4' && !net.internal) {
        found.push(net.address);
      }
    }
  }
  return found;
}

async function cmdServe(args, io) {
  const { values } = parse(args, {
    port: { type: 'string', default: '8787' },
    lan: { type: 'boolean', default: false },
    out: { type: 'string', short: 'o', default: 'reports' }
  });
  const port = toInt(values.port, 'port', 1, 65535);
  const outDir = resolve(values.out);

  const collector = await startCollector({
    host: values.lan ? '0.0.0.0' : '127.0.0.1',
    port,
    onReport: async ({ profileId, report, remoteAddress }) => {
      let profile;
      try {
        profile = loadProfile(profileId);
      } catch (err) {
        throw Object.assign(err, { status: 422 });
      }
      const result = saveResult(outDir, {
        report,
        evaluation: evaluate(report, profile),
        driver: { kind: 'manual', remoteAddress }
      });
      io.out(describeResult(result.record));
      io.out(`  scorecard: ${shortPath(result.htmlPath)}`);
      return { verdict: result.record.evaluation.verdict };
    }
  });

  const query = '/?profile=hd-baseline&collector=1&label=my-device';
  io.out('Collector is running. Open one of these on the device under test:');
  io.out(`  http://127.0.0.1:${collector.port}${query}`);
  if (values.lan) {
    for (const address of lanAddresses()) {
      io.out(`  http://${address}:${collector.port}${query}`);
    }
    io.out('');
    io.out('Note: browsers hide DRM (EME) on plain http addresses other than localhost.');
    io.out('Over a LAN address the DRM tests report as errors and the verdict is INCOMPLETE.');
    io.out('For a full run on a real device, host the suite/ folder over https. See docs/running-on-a-device.md.');
  }
  io.out('');
  io.out(`Profiles: ${listProfiles().join(', ')}. Results go to ${shortPath(outDir)}. Press Ctrl+C to stop.`);

  return new Promise((done) => {
    process.once('SIGINT', async () => {
      await collector.close();
      done(0);
    });
  });
}

async function cmdEvaluate(args, io) {
  const { values, positionals } = parse(args, {
    profile: { type: 'string', short: 'p' },
    html: { type: 'string' },
    json: { type: 'boolean', default: false }
  }, true);
  if (positionals.length !== 1) {
    throw new UsageError('evaluate needs one file: certkit evaluate reports/<file>.json');
  }
  const record = readResultFile(resolve(positionals[0]));
  const profileId = values.profile || (record.evaluation && record.evaluation.profile.id) || 'hd-baseline';
  const fresh = { ...record, evaluation: evaluate(record.report, loadProfile(profileId)) };
  if (values.html) {
    writeFileSync(resolve(values.html), renderHtml(fresh));
  }
  if (values.json) {
    io.out(JSON.stringify(fresh.evaluation, null, 2));
  } else {
    io.out(describeResult(fresh));
    if (values.html) {
      io.out(`  scorecard: ${shortPath(resolve(values.html))}`);
    }
  }
  return fresh.evaluation.verdict === 'certified' ? 0 : 1;
}

async function cmdStats(args, io) {
  const { values } = parse(args, {
    dir: { type: 'string', default: 'reports' },
    json: { type: 'boolean', default: false }
  });
  const records = loadResults(resolve(values.dir));
  if (!records.length) {
    io.err(`No saved results in ${values.dir}. Run "certkit run" first.`);
    return 2;
  }
  const stats = computeStats(records);
  io.out(values.json ? JSON.stringify(stats, null, 2) : formatStats(stats));
  return 0;
}

function thresholdLabel(test, entry) {
  if (test.type !== 'metric') {
    return '';
  }
  return core.thresholdText((entry && entry.threshold) || test.threshold, test.unit);
}

async function cmdList(args, io) {
  const { values } = parse(args, { profile: { type: 'string', short: 'p', default: 'hd-baseline' } });
  const profile = loadProfile(values.profile);
  io.out(`${profile.title} ${profile.version}: ${profile.description}`);
  for (const category of catalog.categories) {
    io.out('');
    io.out(category.title);
    for (const test of catalog.tests.filter((t) => t.category === category.id)) {
      const entry = profile.tests[test.id];
      const level = entry ? entry.level : 'info';
      const limit = thresholdLabel(test, entry);
      io.out(`  ${test.id.padEnd(10)} ${level.padEnd(9)} ${test.title}${limit ? ` (${limit})` : ''}`);
    }
  }
  return 0;
}

async function cmdProfiles(args, io) {
  parse(args, {});
  for (const id of listProfiles()) {
    const profile = loadProfile(id);
    const required = Object.values(profile.tests).filter((t) => t.level === 'required').length;
    io.out(`${id}  (${profile.title} ${profile.version}, ${required} required tests)`);
    io.out(`  ${profile.description}`);
  }
  return 0;
}

const COMMANDS = {
  run: cmdRun,
  serve: cmdServe,
  evaluate: cmdEvaluate,
  stats: cmdStats,
  list: cmdList,
  profiles: cmdProfiles
};

/** Runs the CLI and resolves with the process exit code. */
export async function main(argv, io = { out: console.log, err: console.error }) {
  const [command, ...rest] = argv;
  if (!command || command === 'help' || command === '--help' || command === '-h') {
    io.out(HELP);
    return 0;
  }
  if (command === '--version' || command === '-v') {
    io.out(KIT_VERSION);
    return 0;
  }
  const handler = COMMANDS[command];
  if (!handler) {
    io.err(`Unknown command "${command}". Run "certkit help" for usage.`);
    return 2;
  }
  try {
    return await handler(rest, io);
  } catch (err) {
    io.err(err instanceof UsageError ? `${err.message} Run "certkit help" for usage.` : `certkit: ${err.message}`);
    return 2;
  }
}
