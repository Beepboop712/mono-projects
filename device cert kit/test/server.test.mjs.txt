import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import http from 'node:http';
import { parseRange, resolveStaticPath, startCollector } from '../src/server.mjs';
import { SUITE_DIR } from '../src/kit.mjs';
import { makeReport } from './helpers.mjs';

let collector;
const received = [];

before(async () => {
  collector = await startCollector({
    onReport: async (payload) => {
      received.push(payload);
      return { verdict: 'certified' };
    }
  });
});

after(async () => {
  await collector.close();
});

/** fetch() normalizes paths, so traversal attempts need a raw request. */
function rawGet(path) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: collector.port, path, method: 'GET' }, (res) => {
      res.resume();
      res.on('end', () => resolve(res.statusCode));
    });
    req.on('error', reject);
    req.end();
  });
}

function post(body, headers = { 'Content-Type': 'application/json' }) {
  return fetch(`${collector.url}/api/report`, { method: 'POST', headers, body });
}

test('serves the suite page and its assets with the right types', async () => {
  const page = await fetch(`${collector.url}/`);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type'), /^text\/html/);
  assert.match(await page.text(), /Device Certification Kit/);

  const script = await fetch(`${collector.url}/js/harness.js`);
  assert.match(script.headers.get('content-type'), /^text\/javascript/);
  assert.equal(script.headers.get('x-content-type-options'), 'nosniff');

  const clip = await fetch(`${collector.url}/media/h264_180p.mp4`);
  assert.equal(clip.headers.get('content-type'), 'video/mp4');
  assert.equal(clip.headers.get('accept-ranges'), 'bytes');
});

test('refuses to serve anything outside the suite folder', async () => {
  for (const path of [
    '/../package.json',
    '/%2e%2e/package.json',
    '/..%2fpackage.json',
    '/js/../../package.json',
    '/js/%2e%2e/%2e%2e/src/cli.mjs',
    '/.hidden',
    '/media/..\\..\\package.json',
    '/%00'
  ]) {
    const status = await rawGet(path);
    assert.ok(status === 403 || status === 404, `${path} returned ${status}`);
  }
  assert.equal(await rawGet('/does-not-exist.js'), 404);
});

test('resolveStaticPath keeps every path inside the root', () => {
  assert.equal(resolveStaticPath(SUITE_DIR, '/'), `${SUITE_DIR}/index.html`);
  assert.equal(resolveStaticPath(SUITE_DIR, '/js/mp4.js'), `${SUITE_DIR}/js/mp4.js`);
  for (const path of ['/../x', '/a/../../x', '/.git/config', '/%2e%2e/x', '/%zz', '/a\\b']) {
    assert.equal(resolveStaticPath(SUITE_DIR, path), null, path);
  }
});

test('honors byte range requests', async () => {
  const head = await fetch(`${collector.url}/media/h264_180p.mp4`, { headers: { Range: 'bytes=0-1023' } });
  assert.equal(head.status, 206);
  assert.equal((await head.arrayBuffer()).byteLength, 1024);
  assert.match(head.headers.get('content-range'), /^bytes 0-1023\/\d+$/);

  const tail = await fetch(`${collector.url}/media/h264_180p.mp4`, { headers: { Range: 'bytes=-100' } });
  assert.equal(tail.status, 206);
  assert.equal((await tail.arrayBuffer()).byteLength, 100);

  const beyond = await fetch(`${collector.url}/media/h264_180p.mp4`, { headers: { Range: 'bytes=99999999-' } });
  assert.equal(beyond.status, 416);
});

test('parseRange handles the forms a player sends', () => {
  assert.deepEqual(parseRange('bytes=0-99', 1000), { start: 0, end: 99 });
  assert.deepEqual(parseRange('bytes=900-', 1000), { start: 900, end: 999 });
  assert.deepEqual(parseRange('bytes=-10', 1000), { start: 990, end: 999 });
  assert.deepEqual(parseRange('bytes=0-5000', 1000), { start: 0, end: 999 });
  assert.deepEqual(parseRange('bytes=1000-', 1000), { unsatisfiable: true });
  assert.equal(parseRange(undefined, 1000), null);
  assert.equal(parseRange('bytes=0-1,5-9', 1000), null);
  assert.equal(parseRange('items=0-1', 1000), null);
});

test('accepts a well-formed report and hands it to the collector callback', async () => {
  const report = makeReport();
  const res = await post(JSON.stringify({ profileId: 'hd-baseline', report }));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true, verdict: 'certified' });
  const last = received.at(-1);
  assert.equal(last.profileId, 'hd-baseline');
  assert.equal(last.report.runId, report.runId);
});

test('rejects reports it should not trust', async () => {
  const notJson = await post('{not json');
  assert.equal(notJson.status, 400);

  const noProfile = await post(JSON.stringify({ report: makeReport() }));
  assert.equal(noProfile.status, 422);

  const badProfile = await post(JSON.stringify({ profileId: '../../etc/passwd', report: makeReport() }));
  assert.equal(badProfile.status, 422);

  const malformed = await post(JSON.stringify({ profileId: 'hd-baseline', report: { schema: 'nope' } }));
  assert.equal(malformed.status, 422);
  assert.ok((await malformed.json()).problems.length > 0);

  const before = received.length;
  const huge = await post(JSON.stringify({ profileId: 'hd-baseline', report: makeReport(), padding: 'x'.repeat(3 * 1024 * 1024) }));
  assert.equal(huge.status, 413);
  assert.equal(received.length, before, 'an oversized body never reaches the callback');
});

test('unknown endpoints and methods get a clear refusal', async () => {
  assert.equal((await fetch(`${collector.url}/api/nope`)).status, 404);
  assert.equal((await fetch(`${collector.url}/index.html`, { method: 'POST', body: 'x' })).status, 405);
  const ping = await fetch(`${collector.url}/api/ping`);
  assert.equal((await ping.json()).ok, true);
});

test('a failing collector callback is reported to the device, not swallowed', async () => {
  const failing = await startCollector({
    onReport: async () => {
      throw Object.assign(new Error('not expecting this run'), { status: 409 });
    }
  });
  try {
    const res = await fetch(`${failing.url}/api/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profileId: 'hd-baseline', report: makeReport() })
    });
    assert.equal(res.status, 409);
    assert.equal((await res.json()).error, 'not expecting this run');
  } finally {
    await failing.close();
  }
});
