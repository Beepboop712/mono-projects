// A short Markdown summary of a set of results. Written to the GitHub Actions job
// summary when the kit runs in CI, and handy for pasting into an issue.
import { core } from '../kit.mjs';
import { deviceName } from '../store.mjs';

function cell(text) {
  return String(text).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

export function renderMarkdownSummary(records) {
  const lines = [
    '| Device | Profile | Verdict | Required | Optional | Blocking |',
    '| --- | --- | --- | --- | --- | --- |'
  ];
  for (const record of records) {
    const ev = record.evaluation;
    const req = ev.counts.required;
    const opt = ev.counts.optional;
    const version = record.driver && record.driver.version ? ` ${record.driver.version}` : '';
    lines.push([
      '',
      cell(deviceName(record) + version),
      cell(`${ev.profile.id} ${ev.profile.version}`),
      core.VERDICT_LABELS[ev.verdict],
      `${req.pass} / ${req.total - req.na}`,
      `${opt.pass} / ${opt.total - opt.na}`,
      cell(ev.blocking.map((b) => b.id).join(', ') || 'None'),
      ''
    ].join(' | ').trim());
  }
  return lines.join('\n') + '\n';
}
