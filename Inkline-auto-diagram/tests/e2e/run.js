const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');
const AxeBuilder = require('@axe-core/playwright').default;

const PORT = 3100 + Math.floor(Math.random() * 500);
const BASE = `http://127.0.0.1:${PORT}`;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'inkline-e2e-'));
const results = [];
const eq = (a, b, m) => {
  if (a !== b) throw new Error(`${m || ''} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`);
};
const ok = (v, m) => {
  if (!v) throw new Error(m || 'assertion failed');
};

async function t(name, fn) {
  const start = Date.now();
  try {
    await fn();
    results.push({ name, pass: true, ms: Date.now() - start });
  } catch (e) {
    results.push({ name, pass: false, ms: Date.now() - start, err: e.message.split('\n')[0] });
  }
}

async function launch() {
  try {
    return await chromium.launch();
  } catch {
    const dir = fs
      .readdirSync('/opt/pw-browsers')
      .filter((d) => d.startsWith('chromium-'))
      .sort()
      .pop();
    return chromium.launch({ executablePath: `/opt/pw-browsers/${dir}/chrome-linux/chrome` });
  }
}

function track(page, bag) {
  page.on('pageerror', (e) => bag.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const txt = m.text();
    if (
      /status of (401|404|409|501)|Refused to execute inline script|violates the following Content Security Policy directive|Failed to load resource.*(offline|ERR_INTERNET_DISCONNECTED)/.test(
        txt,
      )
    )
      return;
    bag.push('console: ' + txt);
  });
}

const email = (n) => `${n}-${Date.now()}@example.com`;
const PASS = 'correct horse battery';

async function register(page, em) {
  await page.goto(BASE + '/');
  await page.waitForSelector('#authDlg[open]');
  await page.click('#authSwitch');
  await page.fill('#authEmail', em);
  await page.fill('#authPass', PASS);
  await page.click('#authSubmit');
  await page.waitForSelector('#canvas svg');
  await waitSaved(page);
}
async function login(page, em, pass = PASS) {
  await page.goto(BASE + '/');
  await page.waitForSelector('#authDlg[open]');
  await page.fill('#authEmail', em);
  await page.fill('#authPass', pass);
  await page.click('#authSubmit');
}
const waitSaved = (page) => page.waitForSelector('#sync[data-kind="saved"]', { timeout: 8000 });
const serverDocs = async (ctx) => (await (await ctx.request.get(BASE + '/api/docs')).json()).docs;

(async () => {
  const server = spawn('node', ['server.js'], {
    env: {
      ...process.env,
      PORT: String(PORT),
      DATABASE_PATH: path.join(tmp, 'e2e.db'),
      JWT_SECRET: 'e2e-secret-e2e-secret-e2e-secret-1',
      RATE_LIMIT_MAX: '1000',
      NODE_ENV: 'test',
    },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(BASE + '/api/health')).ok) break;
    } catch {
      /* starting */
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  const browser = await launch();
  const errors = [];
  const mk = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, ...opts });
    const page = await ctx.newPage();
    track(page, errors);
    return { ctx, page };
  };

  const A = await mk();
  const em = email('alice');

  await t('signed-out visitors see the sign in dialog and a bad password is rejected', async () => {
    await A.page.goto(BASE + '/');
    await A.page.waitForSelector('#authDlg[open]');
    eq(await A.page.locator('#authTitle').textContent(), 'Sign in to Inkline');
    await A.page.fill('#authEmail', 'nobody@example.com');
    await A.page.fill('#authPass', 'whatever123');
    await A.page.click('#authSubmit');
    await A.page.waitForFunction(() =>
      document.querySelector('#authErr').textContent.includes('incorrect'),
    );
  });

  await t('CSP blocks inline script and the app runs with no console errors', async () => {
    const res = await A.ctx.request.get(BASE + '/');
    ok(/script-src 'self'/.test(res.headers()['content-security-policy']), 'csp header');
    const ran = await A.page.evaluate(() => {
      const el = document.createElement('script');
      el.textContent = 'window.__inlineRan = true';
      document.body.appendChild(el);
      return Boolean(window.__inlineRan);
    });
    eq(ran, false, 'inline script executed');
  });

  await t('register creates an account, seeds an example and saves it to the server', async () => {
    await register(A.page, em);
    eq(await A.page.locator('#userBtn').textContent(), em);
    const docs = await serverDocs(A.ctx);
    eq(docs.length, 1);
    ok(docs[0].title.startsWith('Example'), 'example title');
  });

  await t('edit title and text, run Quick layout, switch type: server copy matches', async () => {
    await A.page.fill('#title', 'Onboarding plan');
    await A.page.fill(
      '#text',
      'Onboarding\n\n1. Sign contract: Legal approves terms.\n2. Provision access: IT creates accounts.\n3. Kickoff call: Meet the team.',
    );
    await A.page.click('#genLocal');
    await A.page.click('#types .chip:text-is("Timeline")');
    await waitSaved(A.page);
    const d = (await serverDocs(A.ctx))[0];
    eq(d.title, 'Onboarding plan');
    eq(d.data.spec.type, 'timeline');
    eq(d.data.spec.items.length, 3);
  });

  await t('state survives a reload with local cache wiped (server is the source)', async () => {
    await A.page.evaluate(() => localStorage.clear());
    await A.page.reload();
    await A.page.waitForSelector('#canvas svg');
    eq(await A.page.inputValue('#title'), 'Onboarding plan');
    ok(
      (await A.page.locator('#canvas svg').innerHTML()).includes('Provision access'),
      'svg content',
    );
  });

  await t('all 11 layouts render for the saved document', async () => {
    for (const ty of [
      'Process',
      'Cycle',
      'Timeline',
      'Hierarchy',
      'Mind map',
      'Comparison',
      'Funnel',
      'Pyramid',
      'Cards',
      'Stats',
      '2 x 2',
    ]) {
      await A.page.click(`#types .chip:text-is("${ty}")`);
      ok((await A.page.locator('#canvas svg text').count()) > 2, ty);
    }
    await A.page.click('#types .chip:text-is("Process")');
    await waitSaved(A.page);
  });

  await t('pyramid and funnel with long descriptions: no text overlaps', async () => {
    const long = (w) => Array.from({ length: 40 }, (_, i) => w + i).join(' ');
    const lines = [
      'BYOC test',
      ...['Buying', 'Creating', 'Connecting', 'Operating', 'Moving', 'Leaving'].map(
        (n, i) => `${i + 1}. ${n}: ${long('word')}.`,
      ),
    ];
    await A.page.fill('#text', lines.join('\n'));
    await A.page.click('#genLocal');
    for (const ty of ['Pyramid', 'Funnel']) {
      await A.page.click(`#types .chip:text-is("${ty}")`);
      const boxes = await A.page.evaluate(() =>
        [...document.querySelectorAll('#canvas svg text')]
          .filter((el) => Number(el.querySelector('tspan').getAttribute('x')) > 400)
          .map((el) => {
            const r = el.getBoundingClientRect();
            return { top: r.top, bottom: r.bottom };
          })
          .sort((a, b) => a.top - b.top),
      );
      ok(boxes.length >= 6, ty + ' text count ' + boxes.length);
      for (let i = 1; i < boxes.length; i++)
        ok(boxes[i].top >= boxes[i - 1].bottom - 1, `${ty}: text ${i} overlaps the one above`);
    }
    await A.page.click('#types .chip:text-is("Process")');
    await waitSaved(A.page);
  });

  const B = await mk();
  await t('second device signs in and sees the same documents', async () => {
    await login(B.page, em);
    await B.page.waitForSelector('#canvas svg');
    eq(await B.page.inputValue('#title'), 'Onboarding plan');
  });

  await t('an edit on one device reaches the other without a reload', async () => {
    await A.page.fill('#title', 'Onboarding plan v2');
    await waitSaved(A.page);
    await B.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await B.page.waitForFunction(
      () => document.querySelector('#title').value === 'Onboarding plan v2',
      null,
      { timeout: 8000 },
    );
  });

  await t('offline edits are kept and sync when the connection returns', async () => {
    await B.ctx.setOffline(true);
    await B.page.fill('#title', 'Edited offline');
    await B.page.waitForSelector('#sync[data-kind="offline"]', { timeout: 8000 });
    await B.ctx.setOffline(false);
    await B.page.evaluate(() => window.dispatchEvent(new Event('online')));
    await waitSaved(B.page);
    eq((await serverDocs(A.ctx))[0].title, 'Edited offline');
  });

  await t('conflicting edits keep the newer server copy and save yours as a copy', async () => {
    await A.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await A.page.waitForFunction(
      () => document.querySelector('#title').value === 'Edited offline',
      null,
      { timeout: 8000 },
    );
    await B.ctx.setOffline(true);
    await B.page.fill('#title', 'B version');
    await B.page.waitForSelector('#sync[data-kind="offline"]', { timeout: 8000 });
    await A.page.fill('#title', 'A version');
    await waitSaved(A.page);
    await B.ctx.setOffline(false);
    await B.page.evaluate(() => window.dispatchEvent(new Event('online')));
    await B.page.waitForFunction(
      () =>
        [...document.querySelectorAll('#docs option')].some((o) =>
          o.textContent.includes('(conflict copy)'),
        ),
      null,
      { timeout: 10000 },
    );
    await waitSaved(B.page);
    const titles = (await serverDocs(A.ctx)).map((d) => d.title).sort();
    eq(titles.length, 2);
    ok(
      titles.includes('A version') && titles.includes('B version (conflict copy)'),
      titles.join(' | '),
    );
  });

  await t(
    'share link shows the visual to anyone, hides the source text, and can be turned off',
    async () => {
      const lines = [
        'Shared plan',
        ...Array.from(
          { length: 10 },
          (_, i) => `${i + 1}. ${i === 0 ? 'Alpha' : 'Step' + i}: detail ${i}.`,
        ),
        '11. PRIVATE-SOURCE-MARKER: dropped from the visual.',
      ];
      await A.page.fill('#text', lines.join('\n'));
      await A.page.click('#genLocal');
      await A.page.click('#shareBtn');
      await A.page.waitForFunction(() => document.querySelector('#shareUrl').value.includes('/s/'));
      const url = await A.page.inputValue('#shareUrl');
      const anon = await mk();
      await anon.page.goto(url);
      await anon.page.waitForSelector('#canvas svg');
      const html = await anon.page.content();
      ok(html.includes('Alpha'), 'visual shown');
      ok(!html.includes('PRIVATE-SOURCE-MARKER'), 'source text leaked');
      await A.page.click('#shareStop');
      await anon.page.reload();
      await anon.page.waitForFunction(() =>
        document.querySelector('#canvas').textContent.includes('no longer shared'),
      );
      await anon.ctx.close();
    },
  );

  await t('settings: dark theme applies, usage chart lists documents', async () => {
    await A.page.click('#userBtn');
    await A.page.selectOption('#themeSel', 'dark');
    eq(await A.page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark');
    ok((await A.page.locator('#usage .ubar').count()) >= 1, 'usage rows');
    await A.page.selectOption('#themeSel', 'light');
    await A.page.click('#setDlg [data-close]');
  });

  await t('export: Save SVG downloads a well formed file', async () => {
    const [dl] = await Promise.all([A.page.waitForEvent('download'), A.page.click('#saveSvg')]);
    ok(dl.suggestedFilename().endsWith('.svg'), 'filename');
    const body = fs.readFileSync(await dl.path(), 'utf8');
    ok(body.startsWith('<svg') && body.includes('</svg>'), 'svg body');
  });

  await t('service worker lets the app load offline from cache', async () => {
    await A.page.evaluate(() => navigator.serviceWorker.ready);
    await A.page.reload();
    await A.page.waitForSelector('#canvas svg');
    await A.ctx.setOffline(true);
    await A.page.reload();
    await A.page.waitForSelector('#canvas svg', { timeout: 8000 });
    ok((await A.page.inputValue('#text')).length > 0, 'cached document text');
    await A.ctx.setOffline(false);
  });

  await t(
    'accessibility: no serious or critical axe violations (app and account dialog)',
    async () => {
      const run = async (page) =>
        (
          await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
        ).violations.filter((v) => ['serious', 'critical'].includes(v.impact));
      let v = await run(A.page);
      await A.page.click('#userBtn');
      v = v.concat(await run(A.page));
      await A.page.click('#setDlg [data-close]');
      if (v.length)
        throw new Error(
          v.map((x) => `${x.id}(${x.nodes.length}): ${x.nodes[0].target}`).join('; '),
        );
    },
  );

  await t('mobile (400px): no horizontal page scroll and controls reachable', async () => {
    const M = await mk({ viewport: { width: 400, height: 800 } });
    await login(M.page, em);
    await M.page.waitForSelector('#canvas svg');
    eq(
      await M.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      true,
      'overflow',
    );
    await M.page.click('#userBtn');
    eq(
      await M.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      true,
      'overflow with dialog',
    );
    await M.ctx.close();
  });

  await t('sign out clears the screen and local cache; sign in restores documents', async () => {
    await A.page.click('#userBtn');
    await A.page.click('#logoutBtn');
    await A.page.waitForSelector('#authDlg[open]');
    eq(
      await A.page.evaluate(
        () => Object.keys(localStorage).filter((k) => k.startsWith('inkline.cache')).length,
      ),
      0,
    );
    await A.page.fill('#authEmail', em);
    await A.page.fill('#authPass', PASS);
    await A.page.click('#authSubmit');
    await A.page.waitForSelector('#canvas svg');
    ok((await A.page.locator('#docs option').count()) >= 2, 'docs restored');
  });

  await t('delete account removes the user and their documents', async () => {
    await A.page.click('#userBtn');
    await A.page.fill('#delPass', 'wrong password!');
    await A.page.click('#delAccount button[type=submit]');
    await A.page.waitForFunction(() =>
      document.querySelector('#delErr').textContent.includes('incorrect'),
    );
    await A.page.fill('#delPass', PASS);
    await A.page.click('#delAccount button[type=submit]');
    await A.page.waitForSelector('#authDlg[open]');
    const r = await A.ctx.request.post(BASE + '/api/auth/login', {
      headers: { 'x-requested-with': 'inkline' },
      data: { email: em, password: PASS },
    });
    eq(r.status(), 401);
  });

  await t('no unexpected console or page errors in any test', async () => {
    eq(errors.length, 0, errors.join(' || '));
  });

  await browser.close();
  server.kill();
  fs.rmSync(tmp, { recursive: true, force: true });
  let fail = 0;
  for (const r of results) {
    console.log(
      `${r.pass ? 'PASS' : 'FAIL'} (${r.ms}ms) ${r.name}${r.err ? '\n     -> ' + r.err : ''}`,
    );
    if (!r.pass) fail++;
  }
  console.log(`${results.length - fail}/${results.length} passed`);
  process.exit(fail ? 1 : 0);
})();
