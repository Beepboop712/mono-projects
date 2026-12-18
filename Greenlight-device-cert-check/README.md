# Greenlight Device Cert Check

Find out in under a minute whether a streaming device meets the certification bar, and exactly what to fix if it does not. Built with Node, Playwright, and a spec-linked test catalog.

> Portfolio project. Not affiliated with any streaming service or device maker. Verified in four desktop browser engines. It has not been run on a physical TV yet.

![A scorecard for a run that was not certified, listing the three blocking requirements and what to do about each](docs/img/scorecard.png)

## Features

- 30 tests run in the device's own browser: platform, network, media pipeline, DRM, HDR, and performance
- Scores the result against a profile (HD baseline or UHD HDR premium) and returns CERTIFIED, NOT CERTIFIED, or INCOMPLETE
- Every blocking failure names the requirement it breaks and gives a remediation hint
- Claim checking: if a device says it supports VP9, AV1, or HEVC, the kit plays a real stream in that codec
- Lab mistakes stay off the device's record: a test that could not complete is an error, never a failure
- `certkit stats` reports first-run pass rate, time to first pass, top blockers, and suite flakiness

## Tech Stack

- **Runtime:** Node 22 or newer
- **Browser automation:** Playwright (Chromium, Firefox, WebKit)
- **Device suite:** static ES5 page with no build step, so it runs on older TV browsers
- **Spec:** generated from the same test catalog the tests and evaluator use
- **Testing:** `node:test`, 88 unit tests plus an end-to-end run in a real engine

## Getting Started

```bash
npm install
npm run browsers      # downloads Chromium, Firefox and WebKit once
node bin/certkit.mjs run --browser chrome
node bin/certkit.mjs run --browser chromium
```

Each run prints a verdict and the path of an HTML scorecard. A NOT CERTIFIED run exits with code 1, which is the kit working as intended. To test a real device on your network:

```bash
node bin/certkit.mjs serve --lan
```

See [docs/running-on-a-device.md](docs/running-on-a-device.md) for TVs and set-top boxes.

### Quality checks

```bash
npm test              # 88 unit tests, no browser needed
npm run test:e2e      # runs the suite in a real browser engine
npm run spec          # regenerates spec/SPEC.md from the test catalog
```

## Project Structure

```
bin/
└─ certkit.mjs         # CLI entry point
src/
├─ cli.mjs             # run, serve, evaluate, list, stats commands
├─ kit.mjs             # orchestration
├─ server.mjs          # collector that serves the suite and receives reports
├─ stats.mjs           # program metrics from stored results
├─ store.mjs           # result files
├─ drivers/            # Playwright driver
└─ report/             # HTML and Markdown scorecards
suite/
├─ index.html          # page the device opens
├─ js/                 # tests grouped by area, plus the harness
├─ shared/             # test catalog and core evaluation logic
├─ profiles/           # dev-smoke, hd-baseline, uhd-hdr-premium
└─ media/              # test streams
spec/SPEC.md           # generated from the catalog
test/                  # unit and end-to-end tests
tools/                 # spec, media and sample generators
docs/                  # PRD, decision log, metrics, sample results
```

## How It Works

- The suite page runs each test on the device and records observations only. It never decides pass or fail.
- The collector (`certkit run` or `certkit serve`) serves the page and receives the report. The same page and report are used for desktop engines and real devices.
- The evaluator applies a profile to the observations and produces the verdict, the blocking list, and the scorecard.
- One test catalog feeds the tests, the evaluator, and the written spec, so the three cannot disagree.

## Sample Results

Sixteen real runs on one laptop are committed in [docs/sample-results](docs/sample-results), with scorecards, raw result files, and the `certkit stats` output. They show what the output looks like. They are not a statement about any browser, and four desktop engines say nothing about TVs.

## Documentation

- [Product requirements](docs/PRD.md)
- [Decision log](docs/decision-log.md)
- [Success metrics](docs/metrics.md)
- [Running on a device](docs/running-on-a-device.md)
- [Generated spec](spec/SPEC.md)

## License

MIT. See [LICENSE](LICENSE).
