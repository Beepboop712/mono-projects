# Decision log

The choices made while building version 0.1, including the ones that came out of something
breaking. Each entry says what was decided, why, and what it costs.

Newest concerns are not at the top. The order is roughly the order the questions came up.

## 1. Device code is ES5 with no build step

**Decision.** Everything under `suite/` is hand-written ES5, loaded with plain script tags. A
unit test (`test/es5.test.mjs`) parses every file with an ES5 parser and fails on newer syntax.

**Why.** The page has to load on TV browsers that are years behind desktop ones. A build step
would also mean the code running on the device is not the code in the repository, which makes
a failure on a partner's device harder to reason about.

**Trade-off.** The device code is more verbose: promise chains by hand, no arrow functions, no
template strings. The Node side uses modern JavaScript, so the repo has two styles. And the
claim is untested where it matters: the suite has run in four desktop engines, not yet on a
physical TV.

## 2. The device observes, the collector judges

**Decision.** A test reports what it saw (true or false, or a measured number). Pass and fail
are decided afterwards by `suite/shared/core.js` against a profile. The collector scores the
raw report itself and ignores the verdict the page showed.

**Why.** Three reasons. A stored report can be scored again when a profile changes, without
going back to the device. A device, or anyone with its debug console, should not be trusted
to grade itself. And one set of observations can be judged against several profiles.

**Trade-off.** A test cannot stop early because a threshold is already blown. The verdict on
the device screen is advisory, which needs explaining to whoever is standing in front of it.

## 3. An error is not a failure

**Context.** Browsers hide the DRM API on plain http origins. Served from a LAN address, a
perfectly good device would have failed every DRM test.

**Decision.** A third verdict, INCOMPLETE. A test that could not be completed (hosting
problem, timeout, missing result) is an error. Errors never count as device failures.

**Why.** A certification program loses partner trust quickly if it reports defects that turn
out to be the lab's own setup. This was checked by serving the suite from a LAN address: the
verdict was INCOMPLETE, with EME-001 as the one error and the other DRM tests N/A.

**Trade-off.** Three verdicts are more to explain than two. A device that genuinely hangs the
harness shows up as INCOMPLETE, not NOT CERTIFIED. Where the kit can tell the difference (a
stalled pipeline, a step that never returns) it converts the stall into a failure with a
description. See entry 7.

## 4. One root cause, one blocking failure

**Context.** In the first version each playback test checked for H.264 itself. A device with
no H.264 would have shown four blocking failures (MSE-002, MSE-010, MSE-011, MSE-012) for a
single gap.

**Decision.** Prerequisites are declared once, in the catalog (`NEEDS` in
`suite/shared/catalog.js`). The harness does not run a test whose prerequisite did not pass.
It reports it as N/A with a note naming what it was waiting for.

**Why.** A partner reading a scorecard should see a list of things to fix, not a list of
symptoms. It also keeps "what blocks devices most" in `certkit stats` honest.

**Trade-off.** A skipped test can hide a second, independent problem until the first one is
fixed, which costs a round trip. It also means `certkit run --only` has to run the named test
together with everything it needs, which it does.

## 5. The spec is generated from the test catalog

**Decision.** `spec/SPEC.md` is produced by `tools/build-spec.mjs` from the catalog and the
profiles. A unit test fails if the file on disk differs from what the generator produces.

**Why.** Requirement documents and test suites drift apart when they are maintained
separately. Here the requirement text, the reason, the method and the remediation hint for
each test live in one place.

**Trade-off.** The prose lives inside a JavaScript file, which is less pleasant to edit than
Markdown.

## 6. Playwright's defaults hide Chrome's DRM module

**Context.** Google Chrome failed EME-002 (commercial DRM) under automation. The first guess
was headless mode. A headed run failed the same way.

**What was found.** Playwright launches browsers with `--disable-component-update`. In
branded Chrome that flag also stops the bundled Widevine module from registering, so the
browser reports no DRM at all. Removing the flag makes Widevine available immediately, with
software robustness levels only.

**Decision.** The driver removes that one default for branded Chrome and Edge
(`src/drivers/playwright.mjs`). The Playwright builds of Chromium, Firefox and WebKit are
left as they are.

**Trade-off.** Chrome may contact its update service during a run. The Chromium and Firefox
automation builds ship without a commercial DRM and fail EME-002, which is the correct result
for those builds.

## 7. Do not wait on the play() promise

**Context.** In the WebKit build the ClearKey test hung for 30 seconds and was reported as a
harness timeout. WebKit keeps the `play()` promise pending for as long as the pipeline is
waiting for a key.

**Decision.** The player helper gives `play()` half a second, then relies on `currentTime`
moving. Each ClearKey step also has its own five second deadline.

**Why.** A stuck pipeline is a device result. It should be a failed test with a description
of what the pipeline was doing, not an error.

**Trade-off.** A `play()` rejection that arrives late is only visible in the failure note.

## 8. Create every SourceBuffer before appending

**Context.** The first playback test appended video and then tried to add the audio buffer.
Chromium refused with a QuotaExceededError: once an init segment has been processed, no more
buffers can be added.

**Decision.** `media.load()` creates all buffers first, then appends.

## 9. Test clips are generated, tiny, and have no B-frames

**Decision.** Seven clips made from ffmpeg's built-in test pattern: 6 seconds, 30 fps, 360p
or 180p, one keyframe per second, no B-frames. They are committed (about 925 KB in total) and
`tools/gen-media.sh` regenerates them.

**Why.** No licensing questions. Fragments are exactly one second long, so the resolution
switch test can cut on a fragment boundary. Without B-frames the first frame is presented at
time zero, which avoids a gap at the start of the buffer that an engine may refuse to play
through.
Small clips also load quickly on a slow device.

**Trade-off.** A 360p clip proves the decoder exists and works. It does not prove the device
can decode the highest level it declares.

## 10. ClearKey is the only DRM taken end to end

**Decision.** Commercial key systems are detected and their robustness levels queried. Only
ClearKey is exercised through decrypt and decode.

**Why.** Widevine, PlayReady and FairPlay need a license server and service keys. ClearKey
needs neither, and the EME specification asks every implementation to include it.

**Open issue.** EME-004 fails on the Playwright WebKit build on macOS. The key session and
the license update both resolve, then the stream reports `waitingforkey` and never plays. Two
ways of supplying the key were tried: a session opened up front from the key id, and a
session opened from the `encrypted` event. Neither worked. It is not yet known whether the
cause is the kit's handshake or that engine build. The test is optional in every profile, so
it does not affect a verdict.

## 11. FairPlay counts as hardware-backed

**Decision.** EME-003 passes when FairPlay is present, because FairPlay exposes no robustness
levels to query.

**Trade-off.** This is an assumption, written down in the spec's known limitations. It should
be confirmed with a platform vendor before the premium profile is relied on.

## 12. Plain JavaScript and two dependencies

**Decision.** No TypeScript and no bundler. Runtime dependency: Playwright, loaded only by
`certkit run`. Development dependency: acorn, for the ES5 guard. Tests use Node's built-in
runner.

**Why.** A tool that partners run on their own machines should be small and easy to audit.
What is in the repository is what runs.

**Trade-off.** No static types. The unit tests carry that weight.

## 13. Assumptions that turned out to be wrong

Kept here because they changed what the README says.

- **"Playwright's Chromium cannot play H.264."** On macOS it can. Once the kit's own bugs
  were fixed, that build passed every playback test and was blocked only by DRM. The same
  held in a Linux container (entry 14).
- **"Chrome has no Widevine because it is headless."** Headed Chrome had none either. The
  cause was a launch flag (entry 6).

## 14. Checked on Linux before the first push

**Context.** Everything had been developed and run on one macOS machine. The CI workflow runs
on Linux, and a red first run is a poor introduction to a test tool.

**What was done.** The steps of the workflow were run in Linux containers: the unit tests on
Node 22 and 24, and the end-to-end test and a scorecard run in Chromium, Firefox and WebKit on
Ubuntu 24.04, on both x86-64 and ARM. All of it passed.

**What it showed.** The WebKit build on Linux has no EME API at all, so it fails EME-001 and
its other DRM tests are not run. The end-to-end test had originally asserted that the media
and DRM APIs exist in every engine. That had already been narrowed to Chromium, on the
reasoning that media stacks differ by operating system. The Linux run confirmed the
reasoning: the original assertion would have failed there.

**Trade-off.** Containers are not the hosted runners. The workflow file itself, the action
versions it pins and the runner images are still untested until the first push.

## What was cut from 0.1

- **Automatic failure triage with a language model.** Planned as a stretch. The static
  remediation hints cover the 30 tests that exist, and there is no corpus of real failure
  logs to evaluate a model against yet.
- **A hosted collector.** Needed to get results off a real TV over https. See
  `docs/running-on-a-device.md`.
- **Remote control tests.** They need a person or a device farm pressing keys.
- **JUnit output.** The JSON result and the Markdown job summary cover CI for now.
