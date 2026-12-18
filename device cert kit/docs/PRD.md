# Product requirements: Device Certification Kit

Status: draft for version 0.1. This is a portfolio project. The problem statement and the
user needs below are working assumptions. None of them has been validated with device
partners yet, and the document says so where it matters.

## Problem

A streaming service runs on hundreds of device models it does not build. Before a device
ships, someone has to establish that it can play the service's streams, protect its content,
and do both fast enough. That is certification.

The assumptions this kit is built on:

1. **Feedback arrives late.** A partner engineer often learns that a device misses a
   requirement after submitting it to a lab, not while building it.
2. **A failure does not say what to fix.** "Test 4.3.2 failed" sends the engineer to a
   requirements document, then to a support channel.
3. **The requirements and the tests drift.** They are written by different people at
   different times, so a device can satisfy the document and fail the tool, or the reverse.
4. **Devices over-declare.** A device says it supports a codec because the chipset
   documentation says so. Nobody finds out it does not until viewers do.
5. **Lab mistakes look like device defects.** A misconfigured test environment produces
   failures that cost a partner days and cost the program credibility.

## Who it is for

| User | What they are trying to do |
| --- | --- |
| Partner integration engineer (primary) | Find out today, on the bench, whether this build would pass, and what to change if not. |
| Certification program owner | Know where partners get stuck, how long certification takes, and whether the suite itself can be trusted. |
| Service app developer | Know what a certified device is guaranteed to do, so the app can rely on it. |

## Goals

1. A partner can run the whole suite on a device, unaided, and get a verdict in under a minute.
2. Every blocking failure names the requirement it breaks and says what to do about it.
3. The written requirements cannot disagree with the tests.
4. A hosting or harness problem is never reported as a device defect.
5. The program's own health is measurable from the results the kit already stores.

## Non-goals for 0.1

- Certifying native (non-web) app runtimes.
- Measuring picture or sound quality with instruments.
- Exercising a commercial DRM against a real license server.
- A hosted service. Version 0.1 runs on the tester's own machine.
- Replacing a lab. The kit is meant to make the lab visit uneventful.

## Success metrics

Definitions are in [metrics.md](metrics.md). `certkit stats` computes the first four from
saved results.

| Metric | What it tells you | Starting target |
| --- | --- | --- |
| First-run pass rate | Whether partners know the bar before they try. Low means the requirements are unclear or the pre-check tooling is missing. | Establish a baseline first |
| Time and runs to first pass | How expensive certification is for a partner. | Establish a baseline first |
| Top blocking tests | Where to spend documentation and partner engineering effort next. | Reviewed every release |
| Flake rate | Whether the suite can be trusted. A flaky suite teaches partners to re-run instead of fix. | Below 1% of test slots |
| Time to first scorecard | Whether the kit is easy enough to pick up. Measured from clone to first verdict. | Under 10 minutes |
| Share of blocking failures with a usable fix hint | Whether a failure is actionable without a support ticket. | Needs partner feedback to measure |

The targets are proposals, not results. The only measured numbers so far are in the README,
from runs on one laptop.

## Principles

These are the product decisions that everything else follows from.

- **The device never grades itself.** It reports observations. The collector applies the profile.
- **An error is not a failure.** If the kit could not complete a test, the verdict is
  INCOMPLETE, and nothing is said about the device.
- **One root cause, one blocking failure.** Tests that depend on a failed test do not run.
- **Claims are checked.** If a device declares a codec, the kit plays a stream in that codec.
- **The spec is the tests.** Both are generated from one catalog.

## What 0.1 includes

- 30 tests in 7 areas: platform, network, media pipeline, declared versus verified, content
  protection, display and HDR, performance.
- Three profiles: HD baseline, UHD HDR premium, and a developer smoke test.
- A page that runs on the device and shows a verdict readable from across a room.
- A collector and CLI that drive desktop browser engines, receive reports from real devices,
  score them, and write a scorecard.
- Program metrics from stored results.

## Risks and open questions

| Risk or question | Why it matters | Current answer |
| --- | --- | --- |
| The suite has not run on a physical TV. | The whole point is TVs. Desktop engines are a stand-in. | The device code is ES5 and dependency-free, which removes the most likely blocker. Running it on real hardware is the first thing to do next. |
| Getting results off a TV needs https. | Browsers hide DRM on plain http, and a TV cannot easily download a file. | Unsolved in 0.1. Options are in [running-on-a-device.md](running-on-a-device.md). |
| Thresholds are guesses. | A limit that is too loose certifies bad devices. One that is too tight blocks good ones. | They separate working from broken. Tuning needs data from real devices. |
| Web APIs are not how every service integrates. | Large services ship their own SDK and player. | The method (observe, then judge against a profile, with prerequisites) carries over. The tests would be rewritten against the SDK. |
| Do partners want remediation text from the service? | It could read as the service telling the partner how to build their device. | Unknown. Needs partner conversations. |
| Who owns a profile change? | Tightening a threshold can de-certify shipped devices. | Profiles are versioned and stored reports can be re-scored, so the impact of a change can be measured before it is made. The policy itself is undecided. |

## What comes next

In rough priority order:

1. Run on real devices and record what breaks.
2. A hosted collector with a pairing code, so a TV can submit over https.
3. Remote control and focus navigation tests.
4. Higher-resolution claim tests (1080p and 2160p clips).
5. A public registry of device capability reports, fed by this kit.
