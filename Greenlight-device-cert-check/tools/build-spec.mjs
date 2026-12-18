#!/usr/bin/env node
// Generates spec/SPEC.md from the test catalog and the profiles, so the written
// specification cannot drift from what the kit actually enforces.
//
//   node tools/build-spec.mjs           writes spec/SPEC.md
//   node tools/build-spec.mjs --check   exits 1 if spec/SPEC.md is out of date
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { catalog, core, listProfiles, loadProfile, ROOT } from '../src/kit.mjs';

const SPEC_PATH = join(ROOT, 'spec', 'SPEC.md');
const SPEC_DATE = '2026-12-17';

const KIND_TEXT = {
  capability: 'Capability (the device declares it)',
  behavior: 'Behavior (the kit verifies it by doing it)',
  performance: 'Performance (a measurement)'
};

const PREAMBLE = `# Device conformance specification

Version ${catalog.specVersion} (draft), ${SPEC_DATE}

> This file is generated from \`suite/shared/catalog.js\` and \`suite/profiles/*.json\` by
> \`tools/build-spec.mjs\`. Change those, then run \`npm run spec\`. A unit test fails if this
> file is out of date, so the written requirements and the tests cannot drift apart.

## 1. Scope

This specification says what a streaming device has to do to be certified by this kit, and
how each requirement is checked. It covers devices that run a web runtime: smart TVs, set-top
boxes, streaming sticks, game consoles and desktop browsers.

It does not cover native app SDKs, remote control and voice input, accessibility, power use,
or picture and sound quality measured with instruments. Section 6 lists what the tests cannot
tell you.

## 2. Conformance language

MUST, MUST NOT, SHOULD and MAY are used as defined in RFC 2119. In short: MUST is a condition
of conformance, SHOULD is expected, MAY is optional.

The keyword describes the requirement in general. Whether a requirement blocks a particular
certification is decided by the profile (section 4), because a requirement that is essential
for a premium UHD device may be irrelevant to an HD one.

## 3. How a verdict is reached

1. The device runs the tests and records what it observed: true or false, or a measured
   value. The device never grades itself.
2. The evaluator applies a profile to those observations. A profile marks each test as
   required, optional or info, and may set a threshold for measured values.
3. Each test gets one outcome:

| Outcome | Meaning |
| --- | --- |
| Pass | The observation was true, or the measured value was inside the threshold. |
| Fail | The device did not meet the requirement. |
| N/A | The requirement does not apply to this device, or the test was waiting on another test that did not pass. |
| Error | The test could not be completed: a hosting problem, a timeout, a missing result. This says nothing about the device. |

4. The verdict follows from the required tests only:

| Verdict | Rule |
| --- | --- |
| NOT CERTIFIED | At least one required test failed. |
| INCOMPLETE | No required test failed, but at least one ended in error. Fix the setup and run again. |
| CERTIFIED | Every required test passed or was not applicable. |

Three rules shape the results:

- **Observation and judgment are separate.** A stored report holds raw observations, so it can
  be scored again when a profile changes without going back to the device.
- **One root cause, one blocking failure.** A test that needs another test does not run unless
  that one passed. It is reported as N/A with a note naming what it was waiting for. A device
  with no H.264 is blocked by MSE-002, not by MSE-002 and every playback test after it.
- **An error is not a failure.** If the page is served over plain http, browsers hide the DRM
  API. That is reported as an error and the verdict is INCOMPLETE, so a hosting mistake is
  never recorded as a device defect.
`;

const LIMITATIONS = `## 6. Known limitations

What a pass does not prove:

1. **Display resolution is what the web runtime reports.** PLAT-004 reads the graphics plane.
   Many TVs draw the UI at 1080p and video at 2160p, and such a device fails the UHD minimum
   even though its panel is 4K. Under automation the value is whatever \`--screen\` was set to,
   so it is only meaningful on a real device.
2. **Storage is checked within one session.** PLAT-003 does not restart the device to see
   whether the value survived.
3. **FairPlay is treated as hardware-backed.** It exposes no robustness levels to query, so
   EME-003 accepts its presence. Confirm with the platform vendor.
4. **HDR is declared, not measured.** The HDR tests trust what the device reports. Nothing
   checks light output or that HDR metadata reaches the panel.
5. **Claim tests use 360p video.** They prove the decoder exists and works. They do not prove
   the highest level the device declares (for example 2160p), and they do not cover audio.
6. **Not covered at all:** remote control input, memory under sustained load, long playback
   sessions, live streams, subtitles and audio track switching, and app launch time.
7. **Thresholds are starting points.** The performance limits separate working from broken.
   They have not been tuned against a population of real devices.
8. **A commercial DRM is detected, not exercised.** EME-002 and EME-003 confirm the key system
   answers. Only ClearKey (EME-004) is taken all the way through decrypt and decode, because
   the others need a license server.

## 7. Change log

| Version | Date | Change |
| --- | --- | --- |
| ${catalog.specVersion} | ${SPEC_DATE} | First draft: 30 tests in 7 sections, three profiles. |
`;

function thresholdCell(test, entry) {
  if (test.type !== 'metric') {
    return '';
  }
  const text = core.thresholdText((entry && entry.threshold) || test.threshold, test.unit);
  return text ? ` (${text})` : '';
}

function profilesSection() {
  const profiles = listProfiles().map(loadProfile);
  const lines = [
    '## 4. Profiles',
    '',
    'A profile is the bar for one class of device. The same report can be scored against any of them.',
    ''
  ];
  for (const p of profiles) {
    const required = Object.values(p.tests).filter((t) => t.level === 'required').length;
    lines.push(`- **${p.title}** (\`${p.id}\`, version ${p.version}, ${required} required tests). ${p.description}`);
  }
  lines.push('');
  lines.push(`| Test | ${profiles.map((p) => p.title).join(' | ')} |`);
  lines.push(`| --- | ${profiles.map(() => '---').join(' | ')} |`);
  for (const test of catalog.tests) {
    const cells = profiles.map((p) => {
      const entry = p.tests[test.id];
      const level = entry ? entry.level : 'info';
      return level === 'info' ? 'info' : `${level}${thresholdCell(test, entry)}`;
    });
    lines.push(`| [${test.id}](#${test.id.toLowerCase()}) ${test.title} | ${cells.join(' | ')} |`);
  }
  lines.push('');
  lines.push('Tests marked info are run and reported but never affect the verdict.');
  return lines.join('\n');
}

function requirementsSection() {
  const lines = ['## 5. Requirements', ''];
  catalog.categories.forEach((category, index) => {
    lines.push(`### 5.${index + 1} ${category.title}`, '');
    for (const test of catalog.tests.filter((t) => t.category === category.id)) {
      lines.push(`<a id="${test.id.toLowerCase()}"></a>`);
      lines.push(`#### ${test.id} ${test.title}`, '');
      lines.push(`**Requirement.** ${test.requirement}`, '');
      lines.push(`**Why it matters.** ${test.why}`, '');
      lines.push(`**How it is tested.** ${test.how}`, '');
      const facts = [`Kind: ${KIND_TEXT[test.kind]}`];
      if (test.type === 'metric') {
        facts.push(`Default limit: ${core.thresholdText(test.threshold, test.unit)}`);
      }
      if (test.stability === 'timing') {
        facts.push('Timing-sensitive: can vary between runs');
      }
      if (test.needs.length) {
        facts.push(`Runs only after: ${test.needs.join(', ')}`);
      }
      lines.push(`${facts.join('. ')}.`, '');
      lines.push(`**If it fails.** ${test.remediation}`, '');
    }
  });
  return lines.join('\n').trimEnd();
}

export function buildSpec() {
  return [PREAMBLE.trimEnd(), profilesSection(), requirementsSection(), LIMITATIONS.trimEnd()].join('\n\n') + '\n';
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const text = buildSpec();
  if (process.argv.includes('--check')) {
    let current = '';
    try {
      current = readFileSync(SPEC_PATH, 'utf8');
    } catch {
      // Treated as out of date below.
    }
    if (current !== text) {
      console.error('spec/SPEC.md is out of date. Run "npm run spec".');
      process.exit(1);
    }
    console.log('spec/SPEC.md is up to date.');
  } else {
    writeFileSync(SPEC_PATH, text);
    console.log(`Wrote ${SPEC_PATH}`);
  }
}
