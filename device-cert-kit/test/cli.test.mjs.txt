import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { describeResult, main } from '../src/cli.mjs';
import { saveResult } from '../src/store.mjs';
import { captureIo, makeRecord, makeReport } from './helpers.mjs';

let dir;
let passing;
let failing;

before(() => {
  dir = mkdtempSync(join(tmpdir(), 'certkit-cli-'));
  passing = saveResult(dir, makeRecord({}, { label: 'Good TV', startedAt: '2026-04-01T08:00:00Z' }));
  failing = saveResult(dir, makeRecord(
    { 'EME-002': { observed: false, note: 'None of Widevine, PlayReady or FairPlay is available.' } },
    { label: 'Bad TV', startedAt: '2026-04-01T09:00:00Z' }
  ));
});

after(() => {
  rmSync(dir, { recursive: true, force: true });
});

async function run(...argv) {
  const capture = captureIo();
  const code = await main(argv, capture.io);
  return { code, out: capture.out.join('\n'), err: capture.err.join('\n') };
}

test('help and version', async () => {
  const help = await run('help');
  assert.equal(help.code, 0);
  assert.match(help.out, /certkit run \[options\]/);
  assert.equal((await run()).code, 0);
  assert.match((await run('--version')).out, /^\d+\.\d+\.\d+$/);
});

test('unknown commands and bad options exit 2 with a usable message', async () => {
  const unknown = await run('launch');
  assert.equal(unknown.code, 2);
  assert.match(unknown.err, /Unknown command "launch"/);

  const cases = [
    [['run', '--browser', 'netscape'], /Unknown browser "netscape"/],
    [['run', '--repeat', '0'], /--repeat must be a whole number/],
    [['run', '--screen', 'big'], /--screen must look like/],
    [['run', '--only', 'not-an-id'], /--only takes test ids/],
    [['run', '--profile', 'missing'], /Unknown profile "missing"/],
    [['run', '--frobnicate'], /Unknown option/],
    [['evaluate'], /evaluate needs one file/],
    [['list', '--profile', '../x'], /Invalid profile id/]
  ];
  for (const [argv, pattern] of cases) {
    const result = await run(...argv);
    assert.equal(result.code, 2, argv.join(' '));
    assert.match(result.err, pattern, argv.join(' '));
  }
});

test('profiles lists every profile with its required count', async () => {
  const { code, out } = await run('profiles');
  assert.equal(code, 0);
  assert.match(out, /hd-baseline {2}\(HD baseline 0\.1\.0, 16 required tests\)/);
  assert.match(out, /uhd-hdr-premium/);
  assert.match(out, /dev-smoke/);
});

test('list shows how a profile treats each test, with thresholds', async () => {
  const hd = await run('list');
  assert.match(hd.out, /PERF-001\s+required\s+Time to first frame \(at most 3000 ms\)/);
  assert.match(hd.out, /HDR-001\s+info\s+Display signals HDR/);
  const premium = await run('list', '--profile', 'uhd-hdr-premium');
  assert.match(premium.out, /PERF-001\s+required\s+Time to first frame \(at most 2000 ms\)/);
  assert.match(premium.out, /HDR-001\s+required\s+Display signals HDR/);
});

test('evaluate exits 0 for a certified result and 1 for a blocked one', async () => {
  const good = await run('evaluate', passing.jsonPath);
  assert.equal(good.code, 0);
  assert.match(good.out, /Good TV/);
  assert.match(good.out, /CERTIFIED {2}hd-baseline 0\.1\.0 {2}required 16\/16/);

  const bad = await run('evaluate', failing.jsonPath);
  assert.equal(bad.code, 1);
  assert.match(bad.out, /NOT CERTIFIED/);
  assert.match(bad.out, /FAIL {2}EME-002 {2}Commercial DRM key system available/);
});

test('evaluate can score a stored report against another profile and write a scorecard', async () => {
  const htmlPath = join(dir, 'rescored.html');
  const result = await run('evaluate', passing.jsonPath, '--profile', 'dev-smoke', '--html', htmlPath);
  assert.equal(result.code, 0);
  assert.match(result.out, /dev-smoke 0\.1\.0/);
  assert.ok(existsSync(htmlPath));
  assert.match(readFileSync(htmlPath, 'utf8'), /Developer smoke test/);

  const json = await run('evaluate', failing.jsonPath, '--json');
  assert.equal(JSON.parse(json.out).verdict, 'not_certified');
});

test('evaluate accepts a raw report downloaded from the device page', async () => {
  const rawPath = join(dir, 'downloaded.json.txt');
  writeFileSync(rawPath, JSON.stringify(makeReport({}, { label: 'Raw TV' })));
  const result = await run('evaluate', rawPath);
  assert.equal(result.code, 0);
  assert.match(result.out, /Raw TV {2}\(opened on the device\)/);

  writeFileSync(rawPath, '{"hello": "world"}');
  const rejected = await run('evaluate', rawPath);
  assert.equal(rejected.code, 2);
  assert.match(rejected.err, /not a certkit report/);
});

test('stats reads a results folder', async () => {
  const text = await run('stats', '--dir', dir);
  assert.equal(text.code, 0);
  assert.match(text.out, /2 runs across 2 device and profile pairs/);
  assert.match(text.out, /First-run pass rate\s+50%/);
  assert.match(text.out, /Bad TV\s+hd-baseline\s+1 run\s+not certified\s+blocked by EME-002/);

  const json = await run('stats', '--dir', dir, '--json');
  assert.equal(JSON.parse(json.out).deviceCount, 2);

  const empty = await run('stats', '--dir', join(dir, 'nothing-here'));
  assert.equal(empty.code, 2);
  assert.match(empty.err, /No saved results/);
});

test('describeResult names every blocking test and why', () => {
  const text = describeResult(failing.record);
  assert.match(text, /^Bad TV {2}\(opened on the device\)/);
  assert.match(text, /None of Widevine, PlayReady or FairPlay is available\./);
});
