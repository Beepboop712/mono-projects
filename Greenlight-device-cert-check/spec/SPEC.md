# Device conformance specification

Version 0.1 (draft), 2026-12-17

> This file is generated from `suite/shared/catalog.js` and `suite/profiles/*.json` by
> `tools/build-spec.mjs`. Change those, then run `npm run spec`. A unit test fails if this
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

## 4. Profiles

A profile is the bar for one class of device. The same report can be scored against any of them.

- **Developer smoke test** (`dev-smoke`, version 0.1.0, 10 required tests). Checks the web runtime basics without requiring licensed codecs or a commercial DRM. Meant for testing the kit itself and for open-source browser builds, not for certifying a device.
- **HD baseline** (`hd-baseline`, version 0.1.0, 16 required tests). The minimum for a device to stream protected HD video: H.264 and AAC through MSE, at least one commercial DRM, and playback that starts, seeks and adapts.
- **UHD HDR premium** (`uhd-hdr-premium`, version 0.1.0, 22 required tests). Everything in HD baseline, plus what a premium living-room device needs: a 2160p display, a 10-bit UHD codec, HDR, hardware-backed DRM, Dolby Digital Plus, and tighter performance budgets.

| Test | Developer smoke test | HD baseline | UHD HDR premium |
| --- | --- | --- | --- |
| [PLAT-001](#plat-001) JavaScript runtime baseline | required | required | required |
| [PLAT-002](#plat-002) Monotonic high-resolution clock | required | required | required |
| [PLAT-003](#plat-003) Persistent storage | required | required | required |
| [PLAT-004](#plat-004) Display resolution | optional (at least 720 px) | required (at least 720 px) | required (at least 2160 px) |
| [PLAT-005](#plat-005) Device memory class | info | optional (at least 1 GB) | optional (at least 2 GB) |
| [NET-001](#net-001) Binary segment download | required | required | required |
| [NET-002](#net-002) HTTP range requests | required | optional | optional |
| [MSE-001](#mse-001) Media Source Extensions available | required | required | required |
| [MSE-002](#mse-002) Declares H.264 High and AAC-LC | optional | required | required |
| [MSE-003](#mse-003) Declares a 10-bit UHD codec | info | info | required |
| [MSE-004](#mse-004) Declares VP9 | optional | optional | optional |
| [MSE-005](#mse-005) Declares AV1 Main | optional | optional | optional |
| [MSE-006](#mse-006) Declares Dolby Digital Plus | info | optional | required |
| [MSE-010](#mse-010) Plays H.264 and AAC through MSE | optional | required | required |
| [MSE-011](#mse-011) Seeks inside the buffered range | optional | required | required |
| [MSE-012](#mse-012) Switches resolution without interruption | optional | required | required |
| [CLAIM-001](#claim-001) VP9 claim is backed by real decode | required | required | required |
| [CLAIM-002](#claim-002) AV1 claim is backed by real decode | required | required | required |
| [CLAIM-003](#claim-003) HEVC claim is backed by real decode | required | required | required |
| [EME-001](#eme-001) Encrypted Media Extensions available | required | required | required |
| [EME-002](#eme-002) Commercial DRM key system available | optional | required | required |
| [EME-003](#eme-003) Hardware-backed DRM | info | optional | required |
| [EME-004](#eme-004) ClearKey decrypt and play | optional | optional | optional |
| [HDR-001](#hdr-001) Display signals HDR | info | info | required |
| [HDR-002](#hdr-002) Declares HDR10 decode | info | info | required |
| [HDR-003](#hdr-003) Wide color gamut | info | info | optional |
| [HDR-004](#hdr-004) Declares Dolby Vision | info | info | optional |
| [PERF-001](#perf-001) Time to first frame | optional (at most 3000 ms) | required (at most 3000 ms) | required (at most 2000 ms) |
| [PERF-002](#perf-002) Dropped frames during playback | info | optional (at most 5%) | required (at most 2%) |
| [PERF-003](#perf-003) UI frame rate | optional (at least 30 fps) | optional (at least 30 fps) | optional (at least 50 fps) |

Tests marked info are run and reported but never affect the verdict.

## 5. Requirements

### 5.1 Platform

<a id="plat-001"></a>
#### PLAT-001 JavaScript runtime baseline

**Requirement.** The runtime MUST provide Promise, JSON, typed arrays and XMLHttpRequest.

**Why it matters.** These are the building blocks of every streaming player and of this suite. A runtime without them cannot be tested further.

**How it is tested.** Checks that Promise, JSON, ArrayBuffer, Uint8Array and XMLHttpRequest exist.

Kind: Capability (the device declares it).

**If it fails.** Update the browser engine or web runtime. Every modern streaming player depends on these APIs, and the rest of this suite cannot run reliably without them.

<a id="plat-002"></a>
#### PLAT-002 Monotonic high-resolution clock

**Requirement.** performance.now() MUST exist and MUST NOT go backwards.

**Why it matters.** Players pace downloads and judge buffer health against a clock. If that clock can jump, for example when the system time is corrected, playback stalls or the buffer overruns.

**How it is tested.** Reads performance.now() 2,000 times and fails if any reading is lower than the one before it.

Kind: Capability (the device declares it).

**If it fails.** Expose performance.now() backed by a monotonic clock. Players use it for buffer control, and this suite uses it for the startup and frame measurements. A wall clock that can jump breaks both.

<a id="plat-003"></a>
#### PLAT-003 Persistent storage

**Requirement.** localStorage MUST accept a write and return the same value.

**Why it matters.** Sign-in state, profile choice and playback settings have to survive closing and reopening the app.

**How it is tested.** Writes a value to localStorage, reads it back, compares the two, and removes it.

Kind: Behavior (the kit verifies it by doing it).

**If it fails.** Enable DOM storage for the app origin and give it a persistent quota. Apps use it to keep sign-in state and playback preferences across launches.

<a id="plat-004"></a>
#### PLAT-004 Display resolution

**Requirement.** The device MUST report a display height of at least the profile minimum (720 for HD, 2160 for UHD).

**Why it matters.** Apps choose which resolutions to request from what the device reports. A device that under-reports gets lower quality than it can show. One that over-reports wastes bandwidth and decode capacity.

**How it is tested.** Takes the shorter side of screen.width and screen.height, multiplies it by devicePixelRatio, and compares the result with the profile minimum.

Kind: Capability (the device declares it). Default limit: at least 720 px.

**If it fails.** Report the real panel resolution through screen.width, screen.height and devicePixelRatio. Many TV runtimes draw the UI at 720p or 1080p on a 4K panel. If this device does, apps cannot pick UHD streams from these values and the platform needs to expose the video plane resolution another way.

<a id="plat-005"></a>
#### PLAT-005 Device memory class

**Requirement.** The device SHOULD expose its memory class through navigator.deviceMemory.

**Why it matters.** Memory, more than processor speed, is what separates device tiers. Apps use the memory class to decide how much artwork to keep and how large a buffer to hold.

**How it is tested.** Reads navigator.deviceMemory. The test is not applicable when the runtime does not expose it.

Kind: Capability (the device declares it). Default limit: at least 1 GB.

**If it fails.** Expose navigator.deviceMemory, or document the RAM available to the app, so apps can choose an asset tier that fits the device.

### 5.2 Network

<a id="net-001"></a>
#### NET-001 Binary segment download

**Requirement.** The device MUST download a media segment as an ArrayBuffer over XMLHttpRequest.

**Why it matters.** Media segments are binary. A runtime that can only fetch text cannot feed the media pipeline.

**How it is tested.** Downloads a test clip with responseType "arraybuffer" and checks the status and the byte count.

Kind: Behavior (the kit verifies it by doing it).

**If it fails.** Support responseType "arraybuffer" on XMLHttpRequest. Players download every media segment this way before handing it to the media pipeline.

<a id="net-002"></a>
#### NET-002 HTTP range requests

**Requirement.** The device SHOULD send Range headers unchanged and surface a 206 response with exactly the requested bytes.

**Why it matters.** Some streams are stored as one file per quality level and addressed by byte range. A device or proxy that drops the Range header downloads whole files instead.

**How it is tested.** Requests bytes 0 to 1023 of a test clip and expects a 206 response with exactly 1,024 bytes.

Kind: Behavior (the kit verifies it by doing it).

**If it fails.** Pass the Range header through the network stack unchanged and surface 206 responses. Players that address segments by byte range depend on it. If the suite is hosted on a server without range support, this test fails for that reason instead.

### 5.3 Media pipeline

<a id="mse-001"></a>
#### MSE-001 Media Source Extensions available

**Requirement.** The device MUST implement Media Source Extensions (MediaSource and SourceBuffer).

**Why it matters.** Adaptive streaming works by appending media segments to a buffer from script. Media Source Extensions is the API for that.

**How it is tested.** Checks for MediaSource, or for ManagedMediaSource on platforms that only offer the managed form.

Kind: Capability (the device declares it).

**If it fails.** Enable Media Source Extensions. Adaptive streaming players cannot run without it.

<a id="mse-002"></a>
#### MSE-002 Declares H.264 High and AAC-LC

**Requirement.** MediaSource.isTypeSupported() MUST return true for H.264 High profile level 4.0 in MP4 and for AAC-LC in MP4.

**Why it matters.** H.264 with AAC is the one combination every service encodes and every device is expected to play. It is the fallback when nothing better is available.

**How it is tested.** Calls MediaSource.isTypeSupported() for avc1.640028 in MP4 and for mp4a.40.2 in MP4.

Kind: Capability (the device declares it). Runs only after: MSE-001.

**If it fails.** Check that the hardware H.264 decoder is registered with the media pipeline and that the level limit it reports matches the chipset. H.264 with AAC is the one format every service can fall back to.

<a id="mse-003"></a>
#### MSE-003 Declares a 10-bit UHD codec

**Requirement.** A UHD device MUST declare HEVC Main10 level 5.1 or AV1 Main 10-bit level 5.1.

**Why it matters.** UHD and HDR streams are delivered in 10-bit HEVC or AV1. A device that declares neither is never sent them.

**How it is tested.** Calls MediaSource.isTypeSupported() for hvc1.2.4.L153.B0, hev1.2.4.L153.B0 and av01.0.13M.10 in MP4. Any one is enough.

Kind: Capability (the device declares it). Runs only after: MSE-001.

**If it fails.** If the chipset can decode this format, register the decoder with the media pipeline so MediaSource.isTypeSupported() reports it. Services use this answer to decide which encodes to send, so an undeclared decoder is never used.

<a id="mse-004"></a>
#### MSE-004 Declares VP9

**Requirement.** The device SHOULD declare VP9 profile 0 level 4.0.

**Why it matters.** VP9 delivers the same picture as H.264 at a lower bitrate, so viewers on slow connections get a better picture.

**How it is tested.** Calls MediaSource.isTypeSupported() for vp09.00.40.08 in WebM and in MP4. Either is enough.

Kind: Capability (the device declares it). Runs only after: MSE-001.

**If it fails.** If the chipset can decode this format, register the decoder with the media pipeline so MediaSource.isTypeSupported() reports it. Services use this answer to decide which encodes to send, so an undeclared decoder is never used.

<a id="mse-005"></a>
#### MSE-005 Declares AV1 Main

**Requirement.** The device SHOULD declare AV1 Main profile level 4.0.

**Why it matters.** AV1 is more efficient again than VP9 and HEVC. Services send it only to devices that declare it.

**How it is tested.** Calls MediaSource.isTypeSupported() for av01.0.08M.08 in MP4.

Kind: Capability (the device declares it). Runs only after: MSE-001.

**If it fails.** If the chipset can decode this format, register the decoder with the media pipeline so MediaSource.isTypeSupported() reports it. Services use this answer to decide which encodes to send, so an undeclared decoder is never used.

<a id="mse-006"></a>
#### MSE-006 Declares Dolby Digital Plus

**Requirement.** A premium device MUST declare E-AC-3 (Dolby Digital Plus) in MP4.

**Why it matters.** Surround sound and Dolby Atmos are delivered as Dolby Digital Plus. Without it a premium device is limited to stereo.

**How it is tested.** Calls MediaSource.isTypeSupported() for ec-3 in MP4.

Kind: Capability (the device declares it). Runs only after: MSE-001.

**If it fails.** Register the E-AC-3 decoder or passthrough path with the media pipeline so MediaSource.isTypeSupported() reports it. Surround and Atmos audio are delivered in this format.

<a id="mse-010"></a>
#### MSE-010 Plays H.264 and AAC through MSE

**Requirement.** The device MUST play a fragmented MP4 stream with separate H.264 video and AAC audio buffers, starting at time zero.

**Why it matters.** Declaring a codec is not the same as playing it. This is the basic proof that the pipeline accepts fragmented MP4, keeps audio and video in separate buffers, and renders frames.

**How it is tested.** Appends a 6 second 640x360 H.264 clip and an AAC clip to two SourceBuffers and plays them muted. Passes when playback reaches 2 seconds within 12 seconds and the decoded size is 640x360.

Kind: Behavior (the kit verifies it by doing it). Runs only after: MSE-002.

**If it fails.** The device accepted the stream but playback did not advance. Common causes: the pipeline does not start until it has more data than was buffered, fragment timestamps (tfdt) are mishandled, or muted autoplay is blocked. The test detail shows the last media events and any MediaError code.

<a id="mse-011"></a>
#### MSE-011 Seeks inside the buffered range

**Requirement.** A seek to a buffered position MUST fire "seeked" at the target time and playback MUST resume.

**Why it matters.** Viewers skip and scrub. A device that stalls on a seek into data it already holds makes the app feel broken.

**How it is tested.** Buffers the whole clip, plays to 0.5 seconds, then seeks to 4 seconds. Passes when "seeked" fires within 5 seconds, the position is within 0.3 seconds of the target, and playback continues past 4.5 seconds.

Kind: Behavior (the kit verifies it by doing it). Runs only after: MSE-010.

**If it fails.** Check that the pipeline flushes its decoders on seek and resumes from the nearest keyframe without waiting for new data.

<a id="mse-012"></a>
#### MSE-012 Switches resolution without interruption

**Requirement.** Appending a new init segment with a different resolution MUST NOT stall or reset playback, and the new resolution MUST be reported.

**Why it matters.** Adaptive streaming changes resolution whenever the network changes. If the decoder restarts each time, the viewer sees a black frame or a stall.

**How it is tested.** Appends three seconds of 320x180 video and then three seconds of 640x360 video to one SourceBuffer, each with its own init segment. Passes when the reported width is 320 before the switch and 640 after it, and playback crosses the switch point.

Kind: Behavior (the kit verifies it by doing it). Runs only after: MSE-010.

**If it fails.** Devices fail this when the decoder is torn down and rebuilt on a resolution change. Adaptive streaming changes resolution every few seconds on a variable network, so the decoder must reconfigure in place.

### 5.4 Declared versus verified

<a id="claim-001"></a>
#### CLAIM-001 VP9 claim is backed by real decode

**Requirement.** If the device declares VP9 support, it MUST decode a conformant VP9 stream.

**Why it matters.** Services trust what a device declares. A device that declares a codec it cannot decode is sent streams that fail in the home, which is worse than not declaring it.

**How it is tested.** If MediaSource.isTypeSupported() is true for the test clip, the clip must play to 1.5 seconds at the right size. If the codec is not declared, the test is not applicable.

Kind: Behavior (the kit verifies it by doing it). Runs only after: MSE-001.

**If it fails.** The device declares support for this codec but could not decode a 360p test stream. Fix the decoder path or stop declaring support. A false claim is worse than no support, because services will send streams the device cannot play.

<a id="claim-002"></a>
#### CLAIM-002 AV1 claim is backed by real decode

**Requirement.** If the device declares AV1 support, it MUST decode a conformant AV1 stream.

**Why it matters.** Services trust what a device declares. A device that declares a codec it cannot decode is sent streams that fail in the home, which is worse than not declaring it.

**How it is tested.** If MediaSource.isTypeSupported() is true for the test clip, the clip must play to 1.5 seconds at the right size. If the codec is not declared, the test is not applicable.

Kind: Behavior (the kit verifies it by doing it). Runs only after: MSE-001.

**If it fails.** The device declares support for this codec but could not decode a 360p test stream. Fix the decoder path or stop declaring support. A false claim is worse than no support, because services will send streams the device cannot play.

<a id="claim-003"></a>
#### CLAIM-003 HEVC claim is backed by real decode

**Requirement.** If the device declares HEVC support, it MUST decode a conformant HEVC stream.

**Why it matters.** Services trust what a device declares. A device that declares a codec it cannot decode is sent streams that fail in the home, which is worse than not declaring it.

**How it is tested.** If MediaSource.isTypeSupported() is true for the test clip, the clip must play to 1.5 seconds at the right size. If the codec is not declared, the test is not applicable.

Kind: Behavior (the kit verifies it by doing it). Runs only after: MSE-001.

**If it fails.** The device declares support for this codec but could not decode a 360p test stream. Fix the decoder path or stop declaring support. A false claim is worse than no support, because services will send streams the device cannot play.

### 5.5 Content protection

<a id="eme-001"></a>
#### EME-001 Encrypted Media Extensions available

**Requirement.** The device MUST implement Encrypted Media Extensions.

**Why it matters.** Almost all licensed content is encrypted. Encrypted Media Extensions is how a web app talks to the DRM on the device.

**How it is tested.** Checks for navigator.requestMediaKeySystemAccess and MediaKeys. Reported as an error, not a failure, when the page is not a secure context, because browsers hide the API there.

Kind: Capability (the device declares it).

**If it fails.** Enable navigator.requestMediaKeySystemAccess. Browsers only expose it on secure origins, so run the suite from https or localhost before treating this as a device gap.

<a id="eme-002"></a>
#### EME-002 Commercial DRM key system available

**Requirement.** The device MUST expose at least one of Widevine, PlayReady or FairPlay.

**Why it matters.** Content owners require a commercial DRM. ClearKey alone is not accepted for licensed content.

**How it is tested.** Asks for com.widevine.alpha, com.microsoft.playready, com.microsoft.playready.recommendation, com.apple.fps and com.apple.fps.1_0 with a basic H.264 or VP9 configuration. Any one is enough.

Kind: Capability (the device declares it). Runs only after: EME-001.

**If it fails.** Integrate a commercial DRM and expose it through requestMediaKeySystemAccess(). Without one the device cannot play protected content.

<a id="eme-003"></a>
#### EME-003 Hardware-backed DRM

**Requirement.** A premium device MUST expose a hardware-backed robustness level (Widevine L1, PlayReady SL3000 or equivalent).

**Why it matters.** Content licences commonly allow full HD and UHD only where keys and decoded frames are protected by hardware.

**How it is tested.** Passes when Widevine accepts HW_SECURE_DECODE or HW_SECURE_ALL robustness, or PlayReady accepts robustness 3000, or FairPlay is present.

Kind: Capability (the device declares it). Runs only after: EME-001.

**If it fails.** Provision device keys in the trusted execution environment and expose the hardware robustness level. Most services cap software-only DRM below full HD.

<a id="eme-004"></a>
#### EME-004 ClearKey decrypt and play

**Requirement.** The device SHOULD decrypt and play a CENC stream through the ClearKey key system.

**Why it matters.** ClearKey is the one key system the EME specification asks every implementation to include, and it needs no licence server. That makes it the cheapest way to prove the encrypted path works end to end.

**How it is tested.** Opens a ClearKey session, supplies the test key, appends a CENC (AES-CTR) encrypted H.264 clip, and passes when playback reaches 1.5 seconds.

Kind: Behavior (the kit verifies it by doing it). Runs only after: EME-001, MSE-010.

**If it fails.** ClearKey exercises the whole EME path (key session, license update, decrypt, decode) without a license server. If EME-002 passes and this fails, look at the handoff from decrypt to decode rather than the DRM integration.

### 5.6 Display and HDR

<a id="hdr-001"></a>
#### HDR-001 Display signals HDR

**Requirement.** An HDR device MUST match the (dynamic-range: high) media query.

**Why it matters.** Apps decide whether to request HDR streams from this signal. HDR sent to a display that cannot show it looks worse than SDR.

**How it is tested.** Evaluates the (dynamic-range: high) media query.

Kind: Capability (the device declares it).

**If it fails.** Expose HDR through the dynamic-range media query so apps can detect it. If the panel is HDR but the query says standard, the UI plane may be SDR-only and the platform needs to expose the video plane capability.

<a id="hdr-002"></a>
#### HDR-002 Declares HDR10 decode

**Requirement.** An HDR device MUST report support for a 10-bit UHD stream with the PQ transfer function and Rec. 2020 gamut through Media Capabilities.

**Why it matters.** HDR10 needs a 10-bit decoder that also handles the PQ transfer function and the Rec. 2020 gamut. Decoding the codec alone is not enough.

**How it is tested.** Calls navigator.mediaCapabilities.decodingInfo() for 3840x2160 HEVC Main10 and AV1 10-bit with transferFunction "pq", colorGamut "rec2020" and static HDR metadata. Either one is enough.

Kind: Capability (the device declares it).

**If it fails.** navigator.mediaCapabilities.decodingInfo() must report support for 10-bit HEVC or AV1 with PQ and Rec. 2020. Check that HDR metadata is carried from the decoder to the display path.

<a id="hdr-003"></a>
#### HDR-003 Wide color gamut

**Requirement.** An HDR device SHOULD match the (color-gamut: p3) or (color-gamut: rec2020) media query.

**Why it matters.** HDR content is mastered in a wider gamut than sRGB. Apps need to know the display can show it before they choose wide-gamut artwork and video.

**How it is tested.** Evaluates the (color-gamut: p3) and (color-gamut: rec2020) media queries.

Kind: Capability (the device declares it).

**If it fails.** Report the panel gamut through the color-gamut media query so apps can serve wide-gamut artwork and video.

<a id="hdr-004"></a>
#### HDR-004 Declares Dolby Vision

**Requirement.** The device MAY declare Dolby Vision profile 5 or 8.

**Why it matters.** Dolby Vision is optional and licensed. Services that carry it send it only to devices that declare it.

**How it is tested.** Calls MediaSource.isTypeSupported() for Dolby Vision profile 5 and profile 8 in MP4.

Kind: Capability (the device declares it). Runs only after: MSE-001.

**If it fails.** If the chipset can decode this format, register the decoder with the media pipeline so MediaSource.isTypeSupported() reports it. Services use this answer to decide which encodes to send, so an undeclared decoder is never used.

### 5.7 Performance

<a id="perf-001"></a>
#### PERF-001 Time to first frame

**Requirement.** With the media already downloaded, the first video frame MUST be available within the profile budget after the stream is attached.

**Why it matters.** Time to first frame is what a viewer feels as the wait after pressing play. This test isolates the part the device controls by taking the network out of the measurement.

**How it is tested.** Downloads the clip first. Then starts a clock, attaches a MediaSource, appends the clip, calls play(), and stops the clock at the first "loadeddata" or "playing" event. A device that shows no frame within 10 seconds is recorded at 10,000 ms.

Kind: Performance (a measurement). Default limit: at most 3000 ms. Timing-sensitive: can vary between runs. Runs only after: MSE-010.

**If it fails.** Break the time down: MediaSource open, first append, decoder start, first frame. Slow decoder start is the usual cause on low-end chipsets. Keep a decoder instance warm or reduce pipeline setup work.

<a id="perf-002"></a>
#### PERF-002 Dropped frames during playback

**Requirement.** The device SHOULD drop no more than the profile limit of frames on a 360p 30 fps stream.

**Why it matters.** Dropped frames show up as judder. On a stream this light they point at the rendering path, not at decoder capacity.

**How it is tested.** Plays 3 seconds of the 640x360 30 fps clip and reads getVideoPlaybackQuality(). The value is dropped frames as a percentage of all frames. Not applicable when the runtime does not expose the API.

Kind: Performance (a measurement). Default limit: at most 5%. Timing-sensitive: can vary between runs. Runs only after: MSE-010.

**If it fails.** Dropped frames on a stream this light point at the render path, not decode capacity. Check compositor scheduling and whether video goes through a hardware overlay.

<a id="perf-003"></a>
#### PERF-003 UI frame rate

**Requirement.** requestAnimationFrame SHOULD deliver at least the profile minimum frame rate while the page is idle.

**Why it matters.** A TV interface is driven by a remote, one focus move at a time. If the UI cannot hold a steady frame rate, every move feels slow.

**How it is tested.** Counts requestAnimationFrame callbacks for one second while the page is idle.

Kind: Performance (a measurement). Default limit: at least 30 fps. Timing-sensitive: can vary between runs.

**If it fails.** The UI thread is not producing frames steadily. Check requestAnimationFrame scheduling, GPU compositing of the UI plane and background work on the main thread.

## 6. Known limitations

What a pass does not prove:

1. **Display resolution is what the web runtime reports.** PLAT-004 reads the graphics plane.
   Many TVs draw the UI at 1080p and video at 2160p, and such a device fails the UHD minimum
   even though its panel is 4K. Under automation the value is whatever `--screen` was set to,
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
| 0.1 | 2026-12-17 | First draft: 30 tests in 7 sections, three profiles. |
