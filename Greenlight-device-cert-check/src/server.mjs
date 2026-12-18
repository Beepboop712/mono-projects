// The collector: serves the suite as static files and receives reports from devices.
//
// It has no dependencies and treats everything a device sends as untrusted input:
// bodies are size-limited, reports are shape-checked before use, and file paths
// cannot escape the suite folder.
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import http from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { core, isProfileId, KIT_VERSION, SUITE_DIR } from './kit.mjs';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm'
};

const MAX_BODY_BYTES = 2 * 1024 * 1024;

function sendJson(res, status, body) {
  const text = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(text),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(text);
}

function sendText(res, status, text, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': Buffer.byteLength(text),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders
  });
  res.end(text);
}

/** Parses a single "bytes=a-b" range. Returns null when there is no usable range. */
export function parseRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header || '');
  if (!match || (match[1] === '' && match[2] === '')) {
    return null;
  }
  let start;
  let end;
  if (match[1] === '') {
    // Suffix form: the last N bytes.
    start = Math.max(0, size - Number(match[2]));
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] === '' ? size - 1 : Math.min(Number(match[2]), size - 1);
  }
  if (start > end || start >= size) {
    return { unsatisfiable: true };
  }
  return { start, end };
}

/** Maps a URL path to a file inside root, or returns null if it must not be served. */
export function resolveStaticPath(root, urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  if (decoded.includes('\0') || decoded.includes('\\')) {
    return null;
  }
  if (decoded.endsWith('/')) {
    decoded += 'index.html';
  }
  // No dotfiles or dot segments, anywhere in the path.
  if (decoded.split('/').some((segment) => segment.startsWith('.'))) {
    return null;
  }
  const base = resolve(root);
  const file = resolve(base, '.' + decoded);
  if (file !== base && !file.startsWith(base + sep)) {
    return null;
  }
  return file;
}

async function serveStatic(req, res, root, urlPath) {
  const file = resolveStaticPath(root, urlPath);
  if (!file) {
    sendText(res, 403, 'Forbidden');
    return;
  }
  let info;
  try {
    info = await stat(file);
  } catch {
    sendText(res, 404, 'Not found');
    return;
  }
  if (!info.isFile()) {
    sendText(res, 404, 'Not found');
    return;
  }

  const headers = {
    'Content-Type': MIME[extname(file).toLowerCase()] || 'application/octet-stream',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  };

  const range = parseRange(req.headers.range, info.size);
  if (range && range.unsatisfiable) {
    sendText(res, 416, 'Range not satisfiable', { 'Content-Range': `bytes */${info.size}` });
    return;
  }
  if (range) {
    headers['Content-Range'] = `bytes ${range.start}-${range.end}/${info.size}`;
    headers['Content-Length'] = range.end - range.start + 1;
    res.writeHead(206, headers);
  } else {
    headers['Content-Length'] = info.size;
    res.writeHead(200, headers);
  }
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  const stream = createReadStream(file, range ? { start: range.start, end: range.end } : undefined);
  stream.on('error', () => res.destroy());
  stream.pipe(res);
}

function readBody(req, limit) {
  return new Promise((resolvePromise, reject) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        // Keep draining so the client can read the 413, but stop storing data.
        tooLarge = true;
        chunks.length = 0;
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (tooLarge) {
        reject(Object.assign(new Error('Request body is too large'), { status: 413 }));
      } else {
        resolvePromise(Buffer.concat(chunks).toString('utf8'));
      }
    });
    req.on('error', reject);
  });
}

async function receiveReport(req, res, onReport) {
  let payload;
  try {
    payload = JSON.parse(await readBody(req, MAX_BODY_BYTES));
  } catch (err) {
    sendJson(res, err.status || 400, { ok: false, error: err.status ? err.message : 'Body is not valid JSON' });
    return;
  }
  if (!payload || typeof payload !== 'object' || !isProfileId(payload.profileId)) {
    sendJson(res, 422, { ok: false, error: 'profileId is missing or invalid' });
    return;
  }
  const problems = core.validateReport(payload.report);
  if (problems.length) {
    sendJson(res, 422, { ok: false, error: 'Report is malformed', problems });
    return;
  }
  try {
    const outcome = await onReport({
      profileId: payload.profileId,
      report: payload.report,
      remoteAddress: req.socket.remoteAddress
    });
    sendJson(res, 200, { ok: true, ...(outcome || {}) });
  } catch (err) {
    sendJson(res, err.status || 500, { ok: false, error: err.message });
  }
}

/**
 * Starts the collector.
 *
 * onReport({ profileId, report, remoteAddress }) is called for each well-formed
 * report. Whatever it returns is merged into the JSON reply to the device.
 */
export function startCollector({ host = '127.0.0.1', port = 0, root = SUITE_DIR, onReport = async () => ({}) } = {}) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://collector.invalid');
    const handle = async () => {
      if (url.pathname === '/api/ping' && req.method === 'GET') {
        sendJson(res, 200, { ok: true, kit: KIT_VERSION });
      } else if (url.pathname === '/api/report' && req.method === 'POST') {
        await receiveReport(req, res, onReport);
      } else if (url.pathname.startsWith('/api/')) {
        sendJson(res, 404, { ok: false, error: 'Unknown endpoint' });
      } else if (req.method === 'GET' || req.method === 'HEAD') {
        await serveStatic(req, res, root, url.pathname);
      } else {
        sendText(res, 405, 'Method not allowed', { Allow: 'GET, HEAD' });
      }
    };
    handle().catch(() => {
      if (!res.headersSent) {
        sendText(res, 500, 'Internal error');
      } else {
        res.destroy();
      }
    });
  });

  return new Promise((resolvePromise, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      const address = server.address();
      resolvePromise({
        server,
        port: address.port,
        url: `http://${host === '0.0.0.0' ? '127.0.0.1' : host}:${address.port}`,
        close: () => new Promise((done) => {
          server.closeAllConnections?.();
          server.close(() => done());
        })
      });
    });
  });
}
