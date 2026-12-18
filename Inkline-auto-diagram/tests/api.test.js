const test = require('node:test');
const assert = require('node:assert/strict');
const { openDb } = require('../src/db');
const { createApp } = require('../src/app');

const config = {
  isProd: false,
  jwtSecret: 'test-secret-test-secret-test-secret',
  secureCookies: false,
  trustProxy: false,
  rateLimitMax: 1000,
  anthropicKey: '',
  model: 'm',
};

function boot(over = {}) {
  const db = openDb(':memory:');
  const fetchImpl = over.fetchImpl;
  const app = createApp({ db, config: { ...config, ...over.config }, fetchImpl });
  return new Promise((ok) => {
    const server = app.listen(0, () =>
      ok({ server, db, base: `http://127.0.0.1:${server.address().port}` }),
    );
  });
}

function client(base) {
  let cookie = '';
  const call = async (method, path, body, headers = {}) => {
    const res = await fetch(base + path, {
      method,
      headers: {
        'content-type': 'application/json',
        'x-requested-with': 'inkline',
        ...(cookie ? { cookie } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.getSetCookie();
    if (set.length) cookie = set[0].split(';')[0].endsWith('=') ? '' : set[0].split(';')[0];
    const text = await res.text();
    return {
      status: res.status,
      headers: res.headers,
      json: text ? JSON.parse(text) : null,
      setCookie: set,
    };
  };
  return {
    call,
    get cookie() {
      return cookie;
    },
  };
}

const creds = { email: 'a@example.com', password: 'correct horse battery' };
const doc = {
  title: 'Plan',
  data: { text: 'hello', spec: { type: 'cards', items: [] }, themeId: 'clean' },
};

test('register, session cookie flags, me, logout', async () => {
  const { server, base } = await boot();
  const c = client(base);
  const r = await c.call('POST', '/api/auth/register', creds);
  assert.equal(r.status, 201);
  assert.match(r.setCookie[0], /HttpOnly/i);
  assert.match(r.setCookie[0], /SameSite=Lax/i);
  assert.equal((await c.call('GET', '/api/auth/me')).json.user.email, creds.email);
  await c.call('POST', '/api/auth/logout', {});
  assert.equal((await c.call('GET', '/api/auth/me')).status, 401);
  server.close();
});

test('validation: weak password, bad email, duplicate email, wrong password', async () => {
  const { server, base } = await boot();
  const c = client(base);
  assert.equal(
    (await c.call('POST', '/api/auth/register', { ...creds, password: 'short' })).status,
    400,
  );
  assert.equal(
    (await c.call('POST', '/api/auth/register', { ...creds, email: 'nope' })).status,
    400,
  );
  assert.equal((await c.call('POST', '/api/auth/register', creds)).status, 201);
  assert.equal(
    (await c.call('POST', '/api/auth/register', { ...creds, email: 'A@EXAMPLE.com' })).status,
    409,
  );
  assert.equal(
    (await c.call('POST', '/api/auth/login', { ...creds, password: 'wrong password!' })).status,
    401,
  );
  assert.equal(
    (
      await c.call('POST', '/api/auth/login', {
        email: 'ghost@example.com',
        password: 'whatever123',
      })
    ).status,
    401,
  );
  assert.equal((await c.call('POST', '/api/auth/login', creds)).status, 200);
  server.close();
});

test('session endpoint answers 200 with no user when signed out, and the user when signed in', async () => {
  const { server, base } = await boot();
  const c = client(base);
  const out = await c.call('GET', '/api/auth/session');
  assert.equal(out.status, 200);
  assert.equal(out.json.user, null);
  await c.call('POST', '/api/auth/register', creds);
  assert.equal((await c.call('GET', '/api/auth/session')).json.user.email, creds.email);
  server.close();
});

test('CSRF header required for mutations', async () => {
  const { server, base } = await boot();
  const c = client(base);
  const r = await c.call('POST', '/api/auth/register', creds, { 'x-requested-with': '' });
  assert.equal(r.status, 403);
  server.close();
});

test('docs require auth', async () => {
  const { server, base } = await boot();
  assert.equal((await client(base).call('GET', '/api/docs')).status, 401);
  server.close();
});

test('docs CRUD, ordering and isolation between users', async () => {
  const { server, base } = await boot();
  const a = client(base),
    b = client(base);
  await a.call('POST', '/api/auth/register', creds);
  await b.call('POST', '/api/auth/register', {
    email: 'b@example.com',
    password: 'another good pass',
  });
  const put = await a.call('PUT', '/api/docs/abc123', doc);
  assert.equal(put.status, 200);
  assert.equal(put.json.doc.title, 'Plan');
  const upd = await a.call('PUT', '/api/docs/abc123', {
    ...doc,
    title: 'Plan v2',
    baseUpdatedAt: put.json.doc.updatedAt,
  });
  assert.equal(upd.json.doc.title, 'Plan v2');
  assert.ok(upd.json.doc.updatedAt > put.json.doc.updatedAt);
  assert.equal((await a.call('GET', '/api/docs')).json.docs.length, 1);
  assert.equal((await b.call('GET', '/api/docs')).json.docs.length, 0);
  assert.equal((await b.call('PUT', '/api/docs/abc123', doc)).status, 404);
  await b.call('DELETE', '/api/docs/abc123');
  assert.equal((await a.call('GET', '/api/docs')).json.docs.length, 1);
  await a.call('DELETE', '/api/docs/abc123');
  assert.equal((await a.call('GET', '/api/docs')).json.docs.length, 0);
  server.close();
});

test('stale write returns 409 with the server copy', async () => {
  const { server, base } = await boot();
  const a = client(base);
  await a.call('POST', '/api/auth/register', creds);
  const first = await a.call('PUT', '/api/docs/abc123', doc);
  await a.call('PUT', '/api/docs/abc123', {
    ...doc,
    title: 'Newer',
    baseUpdatedAt: first.json.doc.updatedAt,
  });
  const stale = await a.call('PUT', '/api/docs/abc123', {
    ...doc,
    title: 'Old',
    baseUpdatedAt: first.json.doc.updatedAt,
  });
  assert.equal(stale.status, 409);
  assert.equal(stale.json.server.title, 'Newer');
  server.close();
});

test('invalid ids and bodies are rejected; oversize is 413', async () => {
  const { server, base } = await boot();
  const a = client(base);
  await a.call('POST', '/api/auth/register', creds);
  assert.equal((await a.call('PUT', '/api/docs/BAD ID', doc)).status, 400);
  assert.equal((await a.call('PUT', '/api/docs/abc123', { title: 5 })).status, 400);
  const big = { title: 'x', data: { text: 'x'.repeat(310_000) } };
  assert.equal((await a.call('PUT', '/api/docs/abc123', big)).status, 413);
  server.close();
});

test('sharing: public link exposes the visual but not the source text, and can be revoked', async () => {
  const { server, base } = await boot();
  const a = client(base);
  await a.call('POST', '/api/auth/register', creds);
  await a.call('PUT', '/api/docs/abc123', {
    title: 'Plan',
    data: {
      text: 'SECRET SOURCE',
      spec: { type: 'cards', items: [{ label: 'One' }] },
      themeId: 'clean',
    },
  });
  const { token } = (await a.call('POST', '/api/docs/abc123/share')).json;
  const anon = client(base);
  const pub = await anon.call('GET', `/api/public/${token}`);
  assert.equal(pub.status, 200);
  assert.equal(pub.json.visual.spec.items[0].label, 'One');
  assert.ok(!JSON.stringify(pub.json).includes('SECRET SOURCE'));
  await a.call('DELETE', '/api/docs/abc123/share');
  assert.equal((await anon.call('GET', `/api/public/${token}`)).status, 404);
  server.close();
});

test('account deletion needs the password and removes documents', async () => {
  const { server, base, db } = await boot();
  const a = client(base);
  await a.call('POST', '/api/auth/register', creds);
  await a.call('PUT', '/api/docs/abc123', doc);
  assert.equal(
    (await a.call('DELETE', '/api/auth/me', { password: 'nope nope nope' })).status,
    401,
  );
  assert.equal((await a.call('DELETE', '/api/auth/me', { password: creds.password })).status, 200);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM docs').get().n, 0);
  server.close();
});

test('forged or tampered session cookie is rejected', async () => {
  const { server, base } = await boot();
  const res = await fetch(base + '/api/docs', {
    headers: { cookie: 'inkline_session=eyJhbGciOiJub25lIn0.eyJzdWIiOjF9.' },
  });
  assert.equal(res.status, 401);
  server.close();
});

test('generate: not configured, then proxied and parsed when configured', async () => {
  let b = await boot();
  let a = client(b.base);
  await a.call('POST', '/api/auth/register', creds);
  assert.equal((await a.call('GET', '/api/generate/status')).json.claude, false);
  assert.equal((await a.call('POST', '/api/generate', { text: 'hi' })).status, 501);
  b.server.close();

  let seen;
  const fetchImpl = async (url, init) => {
    seen = { url, init };
    return {
      ok: true,
      json: async () => ({
        content: [{ text: 'Sure:\n[{"type":"cards","items":[{"label":"A"}]}]' }],
      }),
    };
  };
  b = await boot({ config: { anthropicKey: 'k' }, fetchImpl });
  a = client(b.base);
  assert.equal((await a.call('POST', '/api/generate', { text: 'hi' })).status, 401);
  await a.call('POST', '/api/auth/register', creds);
  const r = await a.call('POST', '/api/generate', { text: 'Some text to turn into a visual' });
  assert.equal(r.status, 200);
  assert.equal(r.json.visuals[0].type, 'cards');
  assert.equal(seen.url, 'https://api.anthropic.com/v1/messages');
  assert.equal(seen.init.headers['x-api-key'], 'k');
  assert.equal((await a.call('POST', '/api/generate', { text: '' })).status, 400);
  b.server.close();
});

test('security headers and rate limiting', async () => {
  const { server, base } = await boot({ config: { rateLimitMax: 3 } });
  const res = await fetch(base + '/api/health');
  assert.match(res.headers.get('content-security-policy'), /script-src 'self'/);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-powered-by'), null);
  const c = client(base);
  const codes = [];
  for (let i = 0; i < 5; i++)
    codes.push(
      (await c.call('POST', '/api/auth/login', { email: 'x@example.com', password: 'whatever123' }))
        .status,
    );
  assert.ok(codes.includes(429), codes.join());
  server.close();
});
