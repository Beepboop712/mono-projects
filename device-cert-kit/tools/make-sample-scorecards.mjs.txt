#!/usr/bin/env node
// Writes one scorecard per browser and profile under docs/sample-results/scorecards/,
// with a stable file name, plus a Markdown summary of the same runs.
// It uses the single (non-repeat) run of each browser and profile.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../src/kit.mjs';
import { renderHtml } from '../src/report/html.mjs';
import { renderMarkdownSummary } from '../src/report/markdown.mjs';
import { loadResults } from '../src/store.mjs';

const base = join(ROOT, 'docs', 'sample-results');
const outDir = join(base, 'scorecards');
mkdirSync(outDir, { recursive: true });

const picked = [];
const seen = new Set();
for (const record of loadResults(join(base, 'runs'))) {
  if (record.report.groupId || record.driver.kind !== 'playwright') {
    continue;
  }
  const key = `${record.driver.browser}-${record.evaluation.profile.id}`;
  if (seen.has(key)) {
    continue;
  }
  seen.add(key);
  picked.push(record);
  writeFileSync(join(outDir, `${key}.html`), renderHtml(record));
  console.log(`scorecards/${key}.html  ${record.evaluation.verdictLabel}`);
}

writeFileSync(join(base, 'summary.md'), renderMarkdownSummary(picked));
