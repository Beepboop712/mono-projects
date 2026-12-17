import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { escapeHtml, renderHtml } from '../src/report/html.mjs';
import { renderMarkdownSummary } from '../src/report/markdown.mjs';
import { loadResults, readResultFile, saveResult, slug } from '../src/store.mjs';
import { makeRecord, makeReport } from './helpers.mjs';

const HOSTILE = '<script>alert("x")</script><img src=x onerror=alert(1)>';

test('the scorecard states the verdict and the blocking fix', () => {
  const html = renderHtml(makeRecord({ 'EME-002': { observed: false, note: 'None available.' } }, { label: 'Den TV' }));
  assert.match(html, /<h1>Den TV<\/h1>/);
  assert.match(html, /NOT CERTIFIED/);
  assert.match(html, /What is blocking certification/);
  assert.match(html, /EME-002/);
  assert.match(html, /Integrate a commercial DRM/);
});

test('a certified scorecard has no blocking section', () => {
  const html = renderHtml(makeRecord());
  assert.match(html, /CERTIFIED/);
  assert.doesNotMatch(html, /NOT CERTIFIED/);
  assert.doesNotMatch(html, /What is blocking certification/);
});

test('everything a device sends is escaped before it reaches the page', () => {
  const record = makeRecord(
    { 'MSE-010': { observed: false, note: HOSTILE } },
    { label: HOSTILE, userAgent: HOSTILE }
  );
  record.report.capabilities = {
    mse: { api: HOSTILE, types: [{ label: HOSTILE, mime: HOSTILE, supported: true }] },
    eme: { api: true, keySystems: { [HOSTILE]: { label: HOSTILE, available: true, robustness: { [HOSTILE]: true } } } },
    decoding: { api: true, configs: { x: { label: HOSTILE, supported: true } } },
    display: { width: HOSTILE, height: 1, devicePixelRatio: 1, colorDepth: 24, hdr: null, gamut: HOSTILE }
  };
  record.driver = { kind: 'playwright', label: HOSTILE, version: HOSTILE, headless: true, consoleErrors: [HOSTILE] };

  const html = renderHtml(record);
  assert.doesNotMatch(html, /<script/i, 'no script element may appear in a scorecard');
  assert.doesNotMatch(html, /<img/i);
  assert.ok(html.includes(escapeHtml(HOSTILE)), 'the hostile text is shown, escaped');
});

test('a scorecard is self-contained: no scripts, no external resources', () => {
  const html = renderHtml(makeRecord());
  assert.doesNotMatch(html, /<script/i);
  assert.doesNotMatch(html, /\b(?:src|href)\s*=/i);
  assert.doesNotMatch(html, /https?:\/\//i);
  assert.doesNotMatch(html, /@import|url\(/i);
});

test('escapeHtml covers the five characters that matter', () => {
  assert.equal(escapeHtml(`<a href="x" title='y'>&</a>`), '&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;');
  assert.equal(escapeHtml(null), '');
  assert.equal(escapeHtml(0), '0');
});

test('the Markdown summary keeps hostile labels inside their table cell', () => {
  const md = renderMarkdownSummary([makeRecord({}, { label: 'A | B\nC' })]);
  const lines = md.trim().split('\n');
  assert.equal(lines.length, 3);
  assert.match(lines[2], /A \\\| B C/);
  assert.match(lines[2], /CERTIFIED/);
});

test('file names are built only from safe characters', () => {
  assert.equal(slug('Living Room TV (2021)'), 'living-room-tv-2021');
  assert.equal(slug('../../etc/passwd'), 'etc-passwd');
  assert.equal(slug(''), 'device');
  assert.ok(slug('x'.repeat(200)).length <= 40);
});

test('results round-trip through the store, and raw reports are accepted too', () => {
  const dir = mkdtempSync(join(tmpdir(), 'certkit-store-'));
  try {
    const first = makeRecord({}, { label: '../evil', startedAt: '2026-02-01T10:00:00Z' });
    const saved = saveResult(dir, first);
    assert.ok(saved.jsonPath.startsWith(dir) && saved.htmlPath.startsWith(dir));
    assert.deepEqual(readdirSync(dir).sort().map((name) => name.replace(/-run\d+/, '')), [
      '20260201T100000Z-evil.html',
      '20260201T100000Z-evil.json'
    ]);
    assert.match(readFileSync(saved.htmlPath, 'utf8'), /^<!DOCTYPE html>/);

    saveResult(dir, makeRecord({}, { label: 'Earlier', startedAt: '2026-01-01T10:00:00Z' }));
    writeFileSync(join(dir, 'notes.json'), '{"unrelated": true}');
    writeFileSync(join(dir, 'broken.json'), '{');
    const loaded = loadResults(dir);
    assert.deepEqual(loaded.map((r) => r.report.device.label), ['Earlier', '../evil'], 'oldest first, other files ignored');

    const rawPath = join(dir, 'raw-report.json');
    writeFileSync(rawPath, JSON.stringify(makeReport()));
    const raw = readResultFile(rawPath);
    assert.equal(raw.evaluation, null);
    assert.equal(raw.driver.kind, 'manual');
    assert.throws(() => readResultFile(join(dir, 'notes.json')), /not a certkit report/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
