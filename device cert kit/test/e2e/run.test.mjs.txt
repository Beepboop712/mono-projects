// End-to-end: starts the collector, opens the suite in a real browser engine, and
// checks that a complete, valid result comes back. Run with `npm run test:e2e`.
//
// Which engines to use comes from CERTKIT_E2E_BROWSERS (comma-separated), default
// chromium. An engine that is not installed is skipped, not failed.
//
// These tests check that the kit works, not that a browser is certifiable. The
// profile is dev-smoke and no verdict is asserted.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { main } from '../../src/cli.mjs';
import { catalog, core } from '../../src/kit.mjs';
import { captureIo } from '../helpers.mjs';

const BROWSERS = (process.env.CERTKIT_E2E_BROWSERS || 'chromium').split(',').map((s) => s.trim()).filter(Boolean);
const NOT_INSTALLED = /npx playwright install|does not seem to be installed|Playwright is not installed/;

for (const browser of BROWSERS) {
  test(`the suite runs to completion in ${browser}`, { timeout: 300000 }, async (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'certkit-e2e-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));

    const capture = captureIo();
    const code = await main(['run', '--browser', browser, '--profile', 'dev-smoke', '--out', dir, '--json'], capture.io);
    const log = capture.err.join('\n');
    if (code === 2 && NOT_INSTALLED.test(log)) {
      t.skip(`${browser} is not installed`);
      return;
    }
    assert.notEqual(code, 2, `the kit could not run:\n${log}`);

    const summary = JSON.parse(capture.out.join('\n'));
    assert.equal(summary.harnessErrors, 0);
    assert.equal(summary.runs.length, 1);

    const record = JSON.parse(readFileSync(summary.runs[0].json, 'utf8'));
    assert.deepEqual(core.validateReport(record.report), [], 'the device report is well formed');
    assert.deepEqual(
      record.report.results.map((r) => r.id),
      catalog.tests.map((test) => test.id),
      'every catalog test is reported, in order'
    );
    assert.equal(record.driver.browser, browser);
    assert.ok(record.report.capabilities.mse.types.length > 0, 'the capability survey ran');
    assert.match(readFileSync(summary.runs[0].html, 'utf8'), /Device Certification Kit scorecard/);

    const outcome = Object.fromEntries(record.evaluation.tests.map((row) => [row.id, row.outcome]));
    // These depend only on the JavaScript runtime and on the kit's own collector, so
    // they hold in every engine on every operating system.
    for (const id of ['PLAT-001', 'PLAT-002', 'NET-001', 'NET-002']) {
      assert.equal(outcome[id], 'pass', `${id} in ${browser}`);
    }

    if (browser === 'chromium') {
      // The bundled Chromium is the reference engine for the kit itself. The media
      // and DRM APIs must be present, and nothing may hang or error, whatever the
      // verdict is. Other engines' media stacks vary by operating system, so no
      // such claim is made for them.
      for (const id of ['MSE-001', 'EME-001']) {
        assert.equal(outcome[id], 'pass', `${id} in ${browser}`);
      }
      const stuck = record.report.results.filter((r) => r.status === 'timeout' || r.status === 'error');
      assert.deepEqual(stuck.map((r) => `${r.id}: ${r.note}`), []);
    }
  });
}
