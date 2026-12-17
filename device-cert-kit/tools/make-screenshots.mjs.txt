#!/usr/bin/env node
// Takes the two screenshots used in the README:
//   docs/img/scorecard.png     the HTML scorecard for a run that was not certified
//   docs/img/device-page.png   the on-device page at 1080p, as a TV would show it
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { ROOT } from '../src/kit.mjs';
import { startCollector } from '../src/server.mjs';

const imgDir = join(ROOT, 'docs', 'img');
mkdirSync(imgDir, { recursive: true });

const browser = await chromium.launch();
try {
  const cardContext = await browser.newContext({
    viewport: { width: 1120, height: 1180 },
    deviceScaleFactor: 2,
    colorScheme: 'light'
  });
  const card = await cardContext.newPage();
  await card.goto(`file://${join(ROOT, 'docs', 'sample-results', 'scorecards', 'chrome-uhd-hdr-premium.html')}`);
  await card.screenshot({ path: join(imgDir, 'scorecard.png') });
  await cardContext.close();

  const collector = await startCollector();
  try {
    const tvContext = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      screen: { width: 1920, height: 1080 }
    });
    const tv = await tvContext.newPage();
    await tv.goto(`${collector.url}/?profile=hd-baseline&label=Living%20room%20TV`);
    await tv.waitForFunction(() => window.__CERTKIT__ && window.__CERTKIT__.done === true, null, { timeout: 120000 });
    await tv.screenshot({ path: join(imgDir, 'device-page.png') });
    await tvContext.close();
  } finally {
    await collector.close();
  }
} finally {
  await browser.close();
}
console.log('Wrote docs/img/scorecard.png and docs/img/device-page.png');
