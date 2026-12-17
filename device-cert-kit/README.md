# Device Certification Kit

Find out in under a minute whether a streaming device meets the bar, and exactly what to fix
if it does not.

> Portfolio project. Not affiliated with any streaming service or device maker. Verified in
> four desktop browser engines. It has not been run on a physical TV yet.

![A scorecard for a run that was not certified, listing the three blocking requirements and what to do about each](docs/img/scorecard.png)

## Who it is for and the problem

A streaming service runs on hundreds of device models built by other companies. Before a
device ships, someone has to establish that it plays the service's streams, protects its
content, and does both fast enough. That is certification, and it has two customers:

- **The partner engineer** integrating a TV, set-top box or streaming stick, who wants to
  know today whether this build would pass.
- **The person running the certification program**, who wants to know where partners get
  stuck and whether the test suite itself can be trusted.

The kit is built on five working assumptions about what goes wrong. They are assumptions:
none has been validated with device partners (see [docs/PRD.md](docs/PRD.md)).

1. Feedback arrives late, after a lab submission instead of on the bench.
2. A failure does not say what to fix.
3. The written requirements and the test tool drift apart.
4. Devices declare support for things they cannot do.
5. Mistakes in the lab setup get reported as device defects.

## What it does

- **Runs 30 tests in the device's own browser.** Open a URL on the device and the suite
  starts: platform, network, media pipeline, DRM, HDR and performance.
- **Scores the result against a profile.** HD baseline and UHD HDR premium are included. The
  verdict is CERTIFIED, NOT CERTIFIED or INCOMPLETE.
- **Says what to fix.** Every blocking failure names the requirement it breaks and gives a
  remediation hint.
- **Checks claims.** If a device says it supports VP9, AV1 or HEVC, the kit plays a real
  stream in that codec. A false claim blocks certification.
- **Keeps lab mistakes off the device's record.** A test the kit could not complete is an
  error, never a failure.
- **Measures the program.** `certkit stats` reports first-run pass rate, time to first pass,
  what blocks devices most, and how flaky the suite is.

## Success metrics

These are the numbers the kit is designed to move, and `certkit stats` computes the first
four from the result files it already writes. Definitions are in
[docs/metrics.md](docs/metrics.md).

| Metric | What it tells you |
| --- | --- |
| First-run pass rate | Whether partners understand the bar before they try. |
| Runs and time to first pass | What certification costs a partner. |
| Top blocking tests | Where to spend documentation and partner engineering effort next. |
| Flake rate | Whether the suite can be trusted. A flaky suite teaches partners to re-run instead of fix. |
| Time to first scorecard | Whether the kit is easy enough to pick up. |

## Sample results

Real runs, made on 2026-12-17 on one laptop (Apple M5, macOS 26.7) with
[`tools/make-samples.sh`](tools/make-samples.sh). They show what the output looks like. They
are not a statement about any browser, and four desktop engines say nothing about TVs.

| Device | Profile | Verdict | Required | Blocking |
| --- | --- | --- | --- | --- |
| Google Chrome 159 | HD baseline | CERTIFIED | 16 / 16 | None |
| WebKit 27.2 (Playwright build) | HD baseline | CERTIFIED | 16 / 16 | None |
| Chromium 160 (Playwright build) | HD baseline | NOT CERTIFIED | 14 / 15 | EME-002 |
| Firefox 162 (Playwright build) | HD baseline | NOT CERTIFIED | 15 / 16 | EME-002 |
| Google Chrome 159 | UHD HDR premium | NOT CERTIFIED | 19 / 22 | MSE-006, EME-003, HDR-001 |
| WebKit 27.2 (Playwright build) | UHD HDR premium | CERTIFIED | 22 / 22 | None |

What those runs show about the kit:

- **One gap, one blocker.** The Chromium and Firefox automation builds ship without a
  commercial DRM. Each is blocked by exactly one test (EME-002), not by a list of symptoms.
- **The same device can pass one bar and miss another.** Chrome meets HD baseline and misses
  UHD HDR premium on three named requirements: no Dolby Digital Plus, software-only DRM, and
  a display that does not report HDR.
- **Read the caveats.** WebKit passes the premium profile partly because of two things the
  spec lists as known limitations: the 2160p screen size was supplied by the test driver
  (`--screen 3840x2160`), and FairPlay is treated as hardware-backed.
- **The suite gave the same answer every time.** Five back-to-back runs on each of two
  engines: 0 of 60 test slots changed outcome.
- **The platform is part of the result.** The same WebKit build that is certified on macOS
  has no DRM API on Linux, where it is blocked by EME-001. The Linux runs are described in
  [docs/sample-results](docs/sample-results/README.md).
- **A full run took 16 to 27 seconds.**

The scorecards, the raw result files and the stats output are in
[docs/sample-results](docs/sample-results). This is the `certkit stats` output for those 16 runs:

```text
Certification funnel
  First-run pass rate        50%
  Certified so far           50%
  Median runs to first pass  1
  Median time to first pass  0 min

What blocks devices most (latest run of each)
  EME-002      2 devices  Commercial DRM key system available
  EME-003      1 device   Hardware-backed DRM
  HDR-001      1 device   Display signals HDR
  MSE-006      1 device   Declares Dolby Digital Plus

Flakiness (from --repeat groups)
  Flake rate  0.0%  (0 of 60 test slots in 2 repeat groups)
```

The page a person sees on the device itself, at 1080p:

![The on-device results page showing a verdict, four counts and the blocking issue in large type](docs/img/device-page.png)

## Quick start

Needs Node 22 or newer. It was developed on Node 24 on macOS. The unit tests also pass on Node 22 and 24 on
Linux.

```bash
npm install
npm run browsers
node bin/certkit.mjs run --browser chrome
node bin/certkit.mjs run --browser chromium
```

`npm run browsers` downloads the Chromium, Firefox and WebKit test builds (several hundred
megabytes, once). Each run prints a verdict and the path of an HTML scorecard to open.

The two runs are meant to be read together. The first uses your installed Google Chrome. The
second uses the Chromium automation build, which ships without a commercial DRM. On the
machine this was developed on, the first prints CERTIFIED and the second prints NOT CERTIFIED
with one blocking test, EME-002. A NOT CERTIFIED run exits with code 1, which is the kit
working as intended. If you do not have Chrome installed, skip the first command.

More things to try:

```bash
# Every engine, plus your installed Google Chrome
node bin/certkit.mjs run -b all -b chrome

# The premium profile, presenting a 4K screen
node bin/certkit.mjs run -b chrome -p uhd-hdr-premium --screen 3840x2160

# Measure flakiness, then read the program metrics
node bin/certkit.mjs run -b chromium --repeat 5
node bin/certkit.mjs stats

# Score a stored result again against a different profile
node bin/certkit.mjs evaluate reports/<file>.json --profile uhd-hdr-premium

# Wait for a real device on your network to run the suite
node bin/certkit.mjs serve --lan

# See what a profile requires
node bin/certkit.mjs list --profile uhd-hdr-premium
```

Tests:

```bash
npm test            # 88 unit tests, no browser needed
npm run test:e2e    # runs the suite in a real browser engine
```

To run on a TV or set-top box, see [docs/running-on-a-device.md](docs/running-on-a-device.md).

## How it works

```mermaid
flowchart LR
  subgraph device["Device under test"]
    page["Suite page (ES5, no build step)"] --> tests["30 tests"]
    tests --> report["Raw report: observations only"]
  end
  subgraph tester["Tester's machine"]
    cli["certkit run / serve"] --> collector["Collector"]
    collector --> evaluator["Evaluator: applies a profile"]
    evaluator --> scorecard["Scorecard (HTML and JSON)"]
    scorecard --> stats["certkit stats"]
  end
  catalog[("Test catalog")] -.-> tests
  catalog -.-> evaluator
  catalog -.-> spec["spec/SPEC.md"]
  profiles[("Profiles")] -.-> evaluator
  cli -- "opens the URL" --> page
  report -- "POST" --> collector
```

1. The **suite page** is a static site (`suite/`). On the device it runs each test and
   records what it observed: true or false, or a measured value. It does not decide pass or fail.
2. The **collector** (`certkit run` or `certkit serve`) serves the page and receives the
   report. Under `run`, Playwright opens the page in a desktop engine. Under `serve`, a
   person opens it on a real device. It is the same page and the same report either way.
3. The **evaluator** applies a profile to the observations and produces the verdict, the
   blocking list and the scorecard.
4. One **test catalog** feeds the tests, the evaluator and the written spec, so the three
   cannot disagree. [spec/SPEC.md](spec/SPEC.md) is generated from it.

| Path | What is in it |
| --- | --- |
| `suite/` | The static site that runs on the device: page, harness, tests, test clips, catalog, evaluation core, profiles |
| `src/` | CLI, collector, browser driver, scorecard renderer, stats |
| `spec/SPEC.md` | The conformance spec, generated from the catalog |
| `test/` | Unit tests and the end-to-end browser test |
| `tools/` | Generators for the test clips, the spec and the sample results |
| `docs/` | PRD, decision log, metric definitions, device instructions, sample results |

### Adding a test

1. Add an entry to `suite/shared/catalog.js`: id, requirement, why, how, remediation, and
   anything it needs to have passed first.
2. Register the code under the same id in one of the `suite/js/tests-*.js` files. Keep it
   ES5. Return an observation or a value, never a verdict.
3. Decide how each profile in `suite/profiles/` treats it: required, optional, or leave it
   out to make it informational.
4. Run `npm run spec` to regenerate the spec, then `npm test`. The unit tests fail if the
   catalog, the code, the profiles and the spec disagree.

## Decisions and trade-offs

The full list, including the ones that came out of something breaking, is in
[docs/decision-log.md](docs/decision-log.md). The ones that shape the product:

- **The device observes, the collector judges.** A stored report can be scored again when a
  profile changes, and a device cannot grade itself. Cost: the verdict on the device screen
  is advisory.
- **An error is not a failure.** Served over plain http, a good device would fail every DRM
  test, because browsers hide the DRM API there. The kit reports that as INCOMPLETE. Cost:
  three verdicts to explain instead of two.
- **One root cause, one blocking failure.** A test does not run until the tests it depends on
  have passed. Cost: a second, unrelated problem can stay hidden until the first is fixed.
- **Device code is ES5 with no build step.** It has to load on browsers years behind desktop
  ones, and what is in the repo is what runs. Cost: more verbose code, and the claim is
  unproven until it runs on real hardware.
- **The spec is generated from the tests' own catalog.** Cost: the prose lives in a
  JavaScript file.

## What was cut, and why

- **Automatic failure triage with a language model.** There is no corpus of real failure
  logs to evaluate it against yet. Static hints cover the 30 tests that exist.
- **A hosted collector.** It is what a TV needs to submit results over https, and it is the
  biggest gap in 0.1. Details in [docs/running-on-a-device.md](docs/running-on-a-device.md).
- **Remote control tests.** They need a person or a device farm pressing keys.
- **Commercial DRM end to end.** That needs a license server. Only ClearKey is taken through
  decrypt and decode.

## Known limitations

- Not yet run on a physical TV, set-top box or streaming stick.
- The CI workflow in `.github/workflows/ci.yml` has not been run on GitHub yet. The steps it
  runs pass on macOS and in Linux containers on x86-64 and ARM.
- Performance thresholds separate working from broken. They are not tuned on real devices.
- HDR and display tests trust what the device declares.
- The ClearKey test fails on the Playwright WebKit build, and the cause is not yet known
  (decision log, entry 10). It is optional in every profile.
- The spec's own list of what a pass does not prove is in
  [section 6 of the spec](spec/SPEC.md#6-known-limitations).

## Roadmap

1. Run on real devices and record what breaks.
2. A hosted collector with a pairing code, so a TV can submit over https.
3. Remote control and focus navigation tests.
4. Claim tests at 1080p and 2160p.
5. A public registry of device capability reports, fed by this kit.

## How this was built

Built with AI assistance (Claude Code). The code, tests and docs were produced in a pairing
session and run end to end before publishing. The decisions in `docs/decision-log.md` are the
ones made during that build.

## License

MIT. See [LICENSE](LICENSE).
