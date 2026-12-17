# Sample results

Output from real runs of the kit, committed so the result can be seen without installing
anything. Made on 2026-12-17 on one laptop (Apple M5, macOS 26.7) with
[`tools/make-samples.sh`](../../tools/make-samples.sh).

These show what the kit produces. They are not a statement about any browser. Results
depend on the machine: which browsers are installed, their versions, and the display.

| Path | What it is |
| --- | --- |
| [`summary.md`](summary.md) | One line per browser and profile |
| [`stats.txt`](stats.txt) | `certkit stats` over all 16 runs |
| `scorecards/` | The HTML scorecard for each browser and profile. GitHub shows HTML as source, so download a file and open it, or enable GitHub Pages |
| `runs/` | The 16 raw result files: 6 single runs, plus 5 repeat runs each for Chromium and Firefox |

## What was run

```bash
node bin/certkit.mjs run -b chromium -b chrome -b firefox -b webkit -p hd-baseline
node bin/certkit.mjs run -b chrome -b webkit -p uhd-hdr-premium --screen 3840x2160
node bin/certkit.mjs run -b chromium -b firefox -p hd-baseline --repeat 5
```

## Things to know when reading them

- **Chromium and Firefox are blocked by EME-002.** The Playwright builds of those engines
  ship without a commercial DRM. That is the correct result for those builds.
- **Chrome has Widevine only because of a driver setting.** Playwright's default launch
  flags hide Chrome's bundled DRM module. The kit removes that one flag for branded Chrome
  and Edge (decision log, entry 6).
- **The 2160p screen in the premium runs was supplied by the driver** (`--screen
  3840x2160`). PLAT-004 is only meaningful on a real device.
- **WebKit fails EME-004 (ClearKey).** The cause is not yet known (decision log, entry 10).
  The test is optional, so the verdict is unaffected.
- **Firefox reports about 120 fps for PERF-003** where the other engines report about 60.
  The difference was not investigated. All of them are well above the limit.

## The same builds on Linux

The three automation builds were also run in a Linux container (Ubuntu 24.04, x86-64 and ARM)
against HD baseline. Those result files are not committed. The verdicts:

| Engine | macOS | Linux |
| --- | --- | --- |
| Chromium 160 (Playwright build) | NOT CERTIFIED, blocked by EME-002 | NOT CERTIFIED, blocked by EME-002 |
| Firefox 162 (Playwright build) | NOT CERTIFIED, blocked by EME-002 | NOT CERTIFIED, blocked by EME-002 |
| WebKit 27.2 (Playwright build) | CERTIFIED | NOT CERTIFIED, blocked by EME-001 |

The WebKit build on Linux has no DRM API at all, so EME-001 fails and the three tests that
depend on it are not run. It is a small example of why a certification result belongs to a
device and its software together, not to an engine name.

To re-score any of the raw results against another profile:

```bash
node bin/certkit.mjs evaluate docs/sample-results/runs/<file>.json --profile uhd-hdr-premium
```
