// Renders a saved result as one self-contained HTML scorecard: no scripts, no
// external assets, light and dark themes. Everything that came from the device is
// escaped, because a report is untrusted input.
import { catalog, core, KIT_VERSION } from '../kit.mjs';

const LEVEL_LABELS = { required: 'Required', optional: 'Optional', info: 'Info' };
const OUTCOME_LABELS = { pass: 'Pass', fail: 'Fail', error: 'Error', na: 'N/A' };
const VERDICT_OUTCOME = { certified: 'pass', not_certified: 'fail', incomplete: 'error' };

const testsById = new Map(catalog.tests.map((test) => [test.id, test]));

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const e = escapeHtml;

function plural(count, word) {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

/** Status is always a shape plus a word. The color only reinforces it. */
function icon(outcome, size = 16) {
  const shapes = {
    pass: '<circle cx="8" cy="8" r="8" class="fill-good"/><path d="M4.4 8.3l2.4 2.4 4.8-5" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    fail: '<circle cx="8" cy="8" r="8" class="fill-critical"/><path d="M5.2 5.2l5.6 5.6M10.8 5.2l-5.6 5.6" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/>',
    error: '<circle cx="8" cy="8" r="8" class="fill-warning"/><path d="M8 4.2v4.6" fill="none" stroke="#0b0b0b" stroke-width="1.8" stroke-linecap="round"/><circle cx="8" cy="11.6" r="1.1" fill="#0b0b0b"/>',
    na: '<circle cx="8" cy="8" r="7" fill="none" class="stroke-muted" stroke-width="1.5"/><path d="M5 8h6" fill="none" class="stroke-muted" stroke-width="1.5" stroke-linecap="round"/>',
    yes: '<circle cx="8" cy="8" r="5" class="fill-ink"/>',
    no: '<circle cx="8" cy="8" r="4.25" fill="none" class="stroke-muted" stroke-width="1.5"/>'
  };
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 16 16" aria-hidden="true">${shapes[outcome]}</svg>`;
}

function status(outcome) {
  return `<span class="status">${icon(outcome)}${OUTCOME_LABELS[outcome]}</span>`;
}

function yesNo(value) {
  if (value === null || value === undefined) {
    return `<span class="status">${icon('na')}Unknown</span>`;
  }
  return `<span class="status">${icon(value ? 'yes' : 'no')}${value ? 'Yes' : 'No'}</span>`;
}

function verdictSummary(evaluation) {
  const req = evaluation.counts.required;
  const name = `${evaluation.profile.title} ${evaluation.profile.version}`;
  if (evaluation.verdict === 'certified') {
    const na = req.na ? ` (${req.na} not applicable)` : '';
    return `${req.pass} of ${plural(req.total, 'required test')} passed for ${name}${na}.`;
  }
  if (evaluation.verdict === 'not_certified') {
    return `${plural(req.fail, 'required test')} failed for ${name}. The fixes are listed below.`;
  }
  return `${plural(req.error, 'required test')} could not be completed for ${name}. Fix the setup and run again.`;
}

function tile(label, value) {
  return `<div class="tile"><p class="tile-label">${e(label)}</p><p class="tile-value">${e(value)}</p></div>`;
}

function blockingSection(evaluation) {
  if (!evaluation.blocking.length) {
    return '';
  }
  const items = evaluation.blocking.map((b) => `
      <li class="block">
        <p class="block-title">${icon(b.outcome)}<span class="id">${e(b.id)}</span> ${e(b.title)}</p>
        <p class="block-reason">${e(b.reason)}</p>
        <p class="block-row"><span class="k">Requirement</span> ${e(b.requirement)}</p>
        <p class="block-row"><span class="k">What to do</span> ${e(b.remediation)}</p>
      </li>`).join('');
  return `
  <section>
    <h2>What is blocking certification</h2>
    <ul class="blocks">${items}
    </ul>
  </section>`;
}

function detailCell(row) {
  const parts = [];
  if (row.reason) {
    parts.push(`<span>${e(row.reason)}</span>`);
  }
  const test = testsById.get(row.id);
  if (row.outcome === 'fail' && test) {
    parts.push(`<span class="fix"><span class="k">What to do</span> ${e(test.remediation)}</span>`);
  }
  return parts.join('');
}

function resultsSection(evaluation) {
  const groups = catalog.categories.map((category) => {
    const rows = evaluation.tests.filter((row) => row.category === category.id);
    if (!rows.length) {
      return '';
    }
    const body = rows.map((row) => `
          <tr>
            <td class="id">${e(row.id)}</td>
            <td>${e(row.title)}</td>
            <td class="level">${LEVEL_LABELS[row.level]}</td>
            <td>${status(row.outcome)}</td>
            <td class="detail">${detailCell(row)}</td>
          </tr>`).join('');
    return `
      <h3>${e(category.title)}</h3>
      <div class="scroll">
        <table class="results">
          <colgroup><col class="c-id"><col class="c-test"><col class="c-level"><col class="c-result"><col></colgroup>
          <thead><tr><th>ID</th><th>Test</th><th>Level</th><th>Result</th><th>Detail</th></tr></thead>
          <tbody>${body}
          </tbody>
        </table>
      </div>`;
  }).join('');
  return `
  <section>
    <h2>All results</h2>${groups}
  </section>`;
}

function capabilitySection(caps) {
  if (!caps) {
    return '';
  }
  const blocks = [];

  if (caps.mse && Array.isArray(caps.mse.types)) {
    const rows = caps.mse.types.map((t) => `
            <tr><td>${e(t.label)}</td><td class="mono">${e(t.mime)}</td><td>${yesNo(Boolean(t.supported))}</td></tr>`).join('');
    blocks.push(`
      <h3>Formats declared through ${e(caps.mse.api || 'MediaSource (not available)')}</h3>
      <div class="scroll">
        <table>
          <thead><tr><th>Format</th><th>Type string</th><th>Declared</th></tr></thead>
          <tbody>${rows}
          </tbody>
        </table>
      </div>`);
  }

  if (caps.eme && caps.eme.keySystems) {
    const rows = Object.entries(caps.eme.keySystems).map(([name, ks]) => {
      const levels = Object.entries(ks.robustness || {}).filter(([, ok]) => ok).map(([level]) => level);
      return `
            <tr><td>${e(ks.label)}</td><td class="mono">${e(name)}</td><td>${yesNo(Boolean(ks.available))}</td><td>${e(levels.join(', '))}</td></tr>`;
    }).join('');
    blocks.push(`
      <h3>Key systems</h3>
      <div class="scroll">
        <table>
          <thead><tr><th>Key system</th><th>Name</th><th>Available</th><th>Robustness levels accepted</th></tr></thead>
          <tbody>${rows || '<tr><td colspan="4">EME is not available, so no key system could be queried.</td></tr>'}
          </tbody>
        </table>
      </div>`);
  }

  if (caps.decoding && caps.decoding.configs) {
    const rows = Object.values(caps.decoding.configs).map((c) => `
            <tr><td>${e(c.label)}</td><td>${yesNo(Boolean(c.supported))}</td><td>${yesNo(Boolean(c.smooth))}</td><td>${yesNo(Boolean(c.powerEfficient))}</td></tr>`).join('');
    blocks.push(`
      <h3>Decoding, as reported by Media Capabilities</h3>
      <div class="scroll">
        <table>
          <thead><tr><th>Configuration</th><th>Supported</th><th>Smooth</th><th>Power efficient</th></tr></thead>
          <tbody>${rows || '<tr><td colspan="4">navigator.mediaCapabilities is not available.</td></tr>'}
          </tbody>
        </table>
      </div>`);
  }

  if (caps.display) {
    const d = caps.display;
    blocks.push(`
      <h3>Display</h3>
      <dl class="facts">
        <div><dt>Resolution</dt><dd>${e(d.width)} x ${e(d.height)} at devicePixelRatio ${e(d.devicePixelRatio)}</dd></div>
        <div><dt>HDR</dt><dd>${yesNo(d.hdr)}</dd></div>
        <div><dt>Color gamut</dt><dd>${e(d.gamut || 'Unknown')}</dd></div>
        <div><dt>Color depth</dt><dd>${e(d.colorDepth)} bit</dd></div>
      </dl>`);
  }

  return `
  <section>
    <h2>What the device declares</h2>
    <p class="note">This is the device describing itself. Nothing in this section is verified. The behavior tests above are where claims are checked.</p>${blocks.join('')}
  </section>`;
}

function driverText(driver) {
  if (!driver || driver.kind !== 'playwright') {
    return 'Opened by hand on the device';
  }
  return `${driver.label} ${driver.version}, ${driver.headless ? 'headless' : 'headed'}, driven by Playwright`;
}

function detailsSection(record) {
  const { report, driver, evaluation } = record;
  const facts = [
    ['Device label', report.device.label || 'None given'],
    ['User agent', report.device.userAgent],
    ['How it was run', driverText(driver)],
    ['Secure context', report.device.secureContext === null ? 'Unknown' : report.device.secureContext ? 'Yes' : 'No'],
    ['Started', report.startedAt],
    ['Duration', `${(report.durationMs / 1000).toFixed(1)} s`],
    ['Profile', `${evaluation.profile.id} ${evaluation.profile.version}`],
    ['Spec version', report.specVersion],
    ['Kit version', `${report.kitVersion} on the device, ${KIT_VERSION} for this scorecard`],
    ['Run id', report.runId]
  ];
  const rows = facts.map(([k, v]) => `
        <div><dt>${e(k)}</dt><dd>${e(v)}</dd></div>`).join('');
  const errors = driver && Array.isArray(driver.consoleErrors) && driver.consoleErrors.length
    ? `
      <h3>Console errors during the run</h3>
      <ul class="console">${driver.consoleErrors.map((line) => `<li>${e(line)}</li>`).join('')}</ul>`
    : '';
  return `
  <section>
    <h2>Run details</h2>
    <dl class="facts">${rows}
    </dl>${errors}
  </section>`;
}

const STYLE = `
  .viz-root {
    color-scheme: light;
    --page: #f9f9f9;
    --surface: #ffffff;
    --text: #191919;
    --text-2: #666666;
    --hairline: #e7e7e7;
    --border: rgba(11, 11, 11, 0.10);
    --good: #0aac23;
    --warning: #fbb315;
    --critical: #dc3c3d;
  }
  @media (prefers-color-scheme: dark) {
    .viz-root {
      color-scheme: dark;
      --page: #0b0b0b;
      --surface: #191919;
      --text: #efefef;
      --text-2: #9c9c9c;
      --hairline: #303030;
      --border: rgba(255, 255, 255, 0.10);
    }
  }
  * { box-sizing: border-box; }
  html { -webkit-text-size-adjust: 100%; }
  body { margin: 0; }
  .viz-root {
    min-height: 100vh;
    background: var(--page);
    color: var(--text);
    font: 15px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif;
    padding: 32px 20px 64px;
  }
  main { max-width: 1040px; margin: 0 auto; }
  h1 { font-size: 26px; font-weight: 600; margin: 2px 0 4px; line-height: 1.2; }
  h2 { font-size: 17px; font-weight: 600; margin: 0 0 12px; }
  h3 { font-size: 13px; font-weight: 600; margin: 20px 0 6px; color: var(--text-2); }
  p { margin: 0; }
  .eyebrow, .sub, .note { color: var(--text-2); }
  .eyebrow { font-size: 13px; }
  .note { font-size: 13px; margin-bottom: 4px; }
  section, .verdict {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 20px 22px;
    margin-top: 16px;
  }
  .verdict { display: flex; gap: 16px; align-items: center; border-left: 6px solid var(--text-2); }
  .verdict-certified { border-left-color: var(--good); }
  .verdict-not_certified { border-left-color: var(--critical); }
  .verdict-incomplete { border-left-color: var(--warning); }
  .verdict .icon { flex: none; }
  .verdict-label { font-size: 48px; font-weight: 600; line-height: 1.05; letter-spacing: 0.01em; }
  .verdict-summary { margin-top: 6px; color: var(--text-2); }
  .tiles { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-top: 16px; }
  .tile { background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 14px 16px; }
  .tile-label { font-size: 13px; color: var(--text-2); }
  .tile-value { font-size: 28px; font-weight: 600; line-height: 1.25; }
  .icon { vertical-align: -3px; margin-right: 6px; }
  .fill-good { fill: var(--good); }
  .fill-critical { fill: var(--critical); }
  .fill-warning { fill: var(--warning); }
  .fill-ink { fill: var(--text); }
  .stroke-muted { stroke: var(--text-2); }
  .status { white-space: nowrap; }
  .id { font-variant-numeric: tabular-nums; color: var(--text-2); white-space: nowrap; }
  .blocks { list-style: none; margin: 0; padding: 0; }
  .block { padding: 14px 0; border-top: 1px solid var(--hairline); }
  .block:first-child { border-top: 0; padding-top: 0; }
  .block:last-child { padding-bottom: 0; }
  .block-title { font-weight: 600; }
  .block-title .id { font-weight: 400; margin-right: 4px; }
  .block-reason { margin: 4px 0 8px; }
  .block-row { margin-top: 4px; color: var(--text-2); }
  .k { display: inline-block; font-size: 12px; font-weight: 600; color: var(--text); margin-right: 6px; }
  .scroll { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  th { text-align: left; font-size: 12px; font-weight: 600; color: var(--text-2); padding: 6px 12px 6px 0; border-bottom: 1px solid var(--hairline); white-space: nowrap; }
  td { padding: 8px 12px 8px 0; border-bottom: 1px solid var(--hairline); vertical-align: top; }
  tr:last-child td { border-bottom: 0; }
  /* Every category table shares one column grid, so the columns line up down the page. */
  table.results { table-layout: fixed; min-width: 680px; }
  .c-id { width: 96px; }
  .c-test { width: 27%; }
  .c-level { width: 88px; }
  .c-result { width: 88px; }
  td.level { color: var(--text-2); }
  td.detail { color: var(--text-2); overflow-wrap: anywhere; }
  td.detail span { display: block; }
  td.detail .fix { margin-top: 4px; }
  td.detail .k { display: inline; }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12.5px; color: var(--text-2); }
  .facts { margin: 0; display: grid; grid-template-columns: 1fr; }
  .facts > div { display: grid; grid-template-columns: 180px minmax(0, 1fr); gap: 12px; padding: 7px 0; border-bottom: 1px solid var(--hairline); }
  .facts > div:last-child { border-bottom: 0; }
  dt { color: var(--text-2); }
  dd { margin: 0; overflow-wrap: anywhere; }
  .console { margin: 0; padding-left: 18px; color: var(--text-2); font-size: 13px; overflow-wrap: anywhere; }
  footer { margin-top: 20px; font-size: 13px; color: var(--text-2); }
  @media (max-width: 720px) {
    .tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .verdict-label { font-size: 34px; }
    .facts > div { grid-template-columns: 1fr; gap: 0; }
  }
`;

/** Returns the scorecard for one saved result as a complete HTML document. */
export function renderHtml(record) {
  const { report, evaluation } = record;
  const label = report.device.label || (record.driver && record.driver.label) || 'Unnamed device';
  // When no label was given, the device is named after the browser. Say it once.
  const isBrowserName = Boolean(record.driver && record.driver.kind === 'playwright' && label === record.driver.label);
  const name = isBrowserName ? `${label} ${record.driver.version}` : label;
  const how = isBrowserName
    ? `${record.driver.headless ? 'Headless' : 'Headed'}, driven by Playwright`
    : driverText(record.driver);
  const req = evaluation.counts.required;
  const opt = evaluation.counts.optional;
  const started = new Date(report.startedAt).toISOString().replace('T', ' ').replace(/\.\d+Z$/, ' UTC');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(name)}: ${e(core.VERDICT_LABELS[evaluation.verdict])} (${e(evaluation.profile.title)})</title>
<style>${STYLE}</style>
</head>
<body>
<div class="viz-root">
<main>
  <header>
    <p class="eyebrow">Device Certification Kit scorecard</p>
    <h1>${e(name)}</h1>
    <p class="sub">${e(how)}. ${e(evaluation.profile.title)} ${e(evaluation.profile.version)}, spec ${e(report.specVersion)}. Run on ${e(started)}.</p>
  </header>

  <div class="verdict verdict-${e(evaluation.verdict)}">
    ${icon(VERDICT_OUTCOME[evaluation.verdict], 56)}
    <div>
      <p class="verdict-label">${e(core.VERDICT_LABELS[evaluation.verdict])}</p>
      <p class="verdict-summary">${e(verdictSummary(evaluation))}</p>
    </div>
  </div>

  <div class="tiles">
    ${tile('Required passed', `${req.pass} / ${req.total - req.na}`)}
    ${tile('Optional passed', `${opt.pass} / ${opt.total - opt.na}`)}
    ${tile('Blocking issues', String(evaluation.blocking.length))}
    ${tile('Run time', `${(report.durationMs / 1000).toFixed(1)} s`)}
  </div>
${blockingSection(evaluation)}
${resultsSection(evaluation)}
${capabilitySection(report.capabilities)}
${detailsSection(record)}
  <footer>Generated by device-cert-kit ${e(KIT_VERSION)}. Requirements are defined in spec/SPEC.md.</footer>
</main>
</div>
</body>
</html>
`;
}
