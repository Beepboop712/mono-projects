// Automated driver: opens the suite in a real browser engine through Playwright.
//
// It does nothing a person with a remote control could not do. It opens the same
// URL a TV would, waits for the page to finish, and lets the page post its report
// to the collector. That keeps one code path for automated and manual runs.

export const BROWSERS = {
  chromium: { engine: 'chromium', label: 'Chromium (Playwright build)' },
  chrome: { engine: 'chromium', channel: 'chrome', label: 'Google Chrome' },
  msedge: { engine: 'chromium', channel: 'msedge', label: 'Microsoft Edge' },
  firefox: { engine: 'firefox', label: 'Firefox (Playwright build)' },
  webkit: { engine: 'webkit', label: 'WebKit (Playwright build)' }
};

function firstLine(text) {
  return String(text).split('\n')[0].trim();
}

async function loadPlaywright() {
  try {
    return await import('playwright');
  } catch {
    throw new Error('Playwright is not installed. Run "npm install" first.');
  }
}

function launchOptions(spec, headed) {
  const options = { headless: !headed };
  if (spec.channel) {
    options.channel = spec.channel;
    // Playwright starts browsers with the component updater off. In branded Chrome
    // and Edge that also unregisters the bundled Widevine module, so the browser
    // looks like it has no DRM. A certification run should see the browser the way
    // its users do, so that one default is removed. Side effect: the browser may
    // contact its update service during the run.
    options.ignoreDefaultArgs = ['--disable-component-update'];
  }
  // The suite plays muted video without a user gesture, as a TV app would.
  if (spec.engine === 'chromium') {
    options.args = ['--autoplay-policy=no-user-gesture-required'];
  }
  if (spec.engine === 'firefox') {
    options.firefoxUserPrefs = { 'media.autoplay.default': 0, 'media.autoplay.blocking_policy': 0 };
  }
  return options;
}

/**
 * Opens url in the named browser and waits for the suite to finish.
 * Resolves with the page's final state and a description of the driver.
 */
export async function runInBrowser({ name, url, headed = false, screen, timeoutMs }) {
  const spec = BROWSERS[name];
  if (!spec) {
    throw new Error(`Unknown browser "${name}". Choose from: ${Object.keys(BROWSERS).join(', ')}.`);
  }
  const playwright = await loadPlaywright();

  let browser;
  try {
    browser = await playwright[spec.engine].launch(launchOptions(spec, headed));
  } catch (err) {
    const missing = /executable doesn't exist|is not found|not installed/i.test(err.message);
    const hint = !missing ? '' : spec.channel
      ? ` ${spec.label} does not seem to be installed on this machine.`
      : ' Run "npm run browsers" (npx playwright install) to download the test browsers.';
    throw new Error(`Could not start ${name}.${hint} (${firstLine(err.message)})`);
  }

  const consoleErrors = [];
  const remember = (text) => {
    if (consoleErrors.length < 20) {
      consoleErrors.push(String(text).slice(0, 300));
    }
  };

  try {
    const context = await browser.newContext({
      viewport: { width: screen.width, height: screen.height },
      screen: { width: screen.width, height: screen.height },
      deviceScaleFactor: 1
    });
    const page = await context.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        remember(msg.text());
      }
    });
    page.on('pageerror', (err) => remember(`Uncaught: ${err.message}`));

    await page.goto(url, { waitUntil: 'load', timeout: 30000 });
    try {
      await page.waitForFunction(() => window.__CERTKIT__ && window.__CERTKIT__.done === true, null, {
        timeout: timeoutMs,
        polling: 250
      });
    } catch {
      const detail = consoleErrors.length ? ` Console: ${consoleErrors.join(' | ')}` : '';
      throw new Error(`${name} did not finish the suite within ${Math.round(timeoutMs / 1000)} s.${detail}`);
    }
    const state = await page.evaluate(() => ({
      fatal: window.__CERTKIT__.fatal || null,
      submitted: window.__CERTKIT__.submitted
    }));
    return {
      state,
      driver: {
        kind: 'playwright',
        browser: name,
        label: spec.label,
        channel: spec.channel || null,
        version: browser.version(),
        headless: !headed,
        screen,
        consoleErrors
      }
    };
  } finally {
    await browser.close().catch(() => {});
  }
}
