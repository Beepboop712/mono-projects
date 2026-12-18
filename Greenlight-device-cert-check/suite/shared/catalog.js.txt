/*
 * Test catalog: the single source of truth for what each test is called, what it
 * requires and why, how it is judged, and what to tell a partner when it fails.
 *
 * Loaded by the device page (as a script) and by the Node CLI (as a CommonJS module).
 * The code that runs each test lives in suite/js/tests-*.js under the same id.
 * spec/SPEC.md is generated from this file by tools/build-spec.mjs.
 *
 * type      "boolean": passes when the device observation is true.
 *           "metric":  passes when the measured value is inside the threshold.
 * kind      "capability" (the device declares something), "behavior" (the kit
 *           verifies it by doing it) or "performance" (a measurement).
 * stability "deterministic" or "timing". Timing tests can vary run to run and are
 *           the ones to watch in `certkit stats` flake reports.
 * why       the reason the requirement exists, in terms of what a viewer or a
 *           service would see.
 * how       exactly what the test does, so a partner can reproduce it by hand.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CertKitCatalog = factory();
  }
})(this, function () {
  'use strict';

  var OPTIONAL_CODEC_HINT = 'If the chipset can decode this format, register the decoder with the ' +
    'media pipeline so MediaSource.isTypeSupported() reports it. Services use this answer to decide ' +
    'which encodes to send, so an undeclared decoder is never used.';

  var FALSE_CLAIM_HINT = 'The device declares support for this codec but could not decode a 360p ' +
    'test stream. Fix the decoder path or stop declaring support. A false claim is worse than no ' +
    'support, because services will send streams the device cannot play.';

  var CLAIM_WHY = 'Services trust what a device declares. A device that declares a codec it cannot ' +
    'decode is sent streams that fail in the home, which is worse than not declaring it.';

  var CLAIM_HOW = 'If MediaSource.isTypeSupported() is true for the test clip, the clip must play to ' +
    '1.5 seconds at the right size. If the codec is not declared, the test is not applicable.';

  /*
   * Prerequisites. A test runs only if every test it needs has passed. Otherwise it
   * is reported as not applicable, with a note naming what it was waiting for.
   * This keeps one root cause from showing up as a column of failures: a device
   * with no H.264 is blocked by MSE-002, not by MSE-002 plus every playback test.
   * A needed test must come earlier in the list than the tests that need it.
   */
  var NEEDS = {
    'MSE-002': ['MSE-001'],
    'MSE-003': ['MSE-001'],
    'MSE-004': ['MSE-001'],
    'MSE-005': ['MSE-001'],
    'MSE-006': ['MSE-001'],
    'MSE-010': ['MSE-002'],
    'MSE-011': ['MSE-010'],
    'MSE-012': ['MSE-010'],
    'CLAIM-001': ['MSE-001'],
    'CLAIM-002': ['MSE-001'],
    'CLAIM-003': ['MSE-001'],
    'EME-002': ['EME-001'],
    'EME-003': ['EME-001'],
    'EME-004': ['EME-001', 'MSE-010'],
    'HDR-004': ['MSE-001'],
    'PERF-001': ['MSE-010'],
    'PERF-002': ['MSE-010']
  };

  var catalog = {
    specVersion: '0.1',

    categories: [
      { id: 'platform', title: 'Platform' },
      { id: 'network', title: 'Network' },
      { id: 'media', title: 'Media pipeline' },
      { id: 'claims', title: 'Declared versus verified' },
      { id: 'drm', title: 'Content protection' },
      { id: 'display', title: 'Display and HDR' },
      { id: 'performance', title: 'Performance' }
    ],

    tests: [
      {
        id: 'PLAT-001', category: 'platform', title: 'JavaScript runtime baseline',
        type: 'boolean', kind: 'capability', stability: 'deterministic',
        requirement: 'The runtime MUST provide Promise, JSON, typed arrays and XMLHttpRequest.',
        why: 'These are the building blocks of every streaming player and of this suite. A runtime ' +
          'without them cannot be tested further.',
        how: 'Checks that Promise, JSON, ArrayBuffer, Uint8Array and XMLHttpRequest exist.',
        remediation: 'Update the browser engine or web runtime. Every modern streaming player ' +
          'depends on these APIs, and the rest of this suite cannot run reliably without them.'
      },
      {
        id: 'PLAT-002', category: 'platform', title: 'Monotonic high-resolution clock',
        type: 'boolean', kind: 'capability', stability: 'deterministic',
        requirement: 'performance.now() MUST exist and MUST NOT go backwards.',
        why: 'Players pace downloads and judge buffer health against a clock. If that clock can ' +
          'jump, for example when the system time is corrected, playback stalls or the buffer overruns.',
        how: 'Reads performance.now() 2,000 times and fails if any reading is lower than the one before it.',
        remediation: 'Expose performance.now() backed by a monotonic clock. Players use it for ' +
          'buffer control, and this suite uses it for the startup and frame measurements. A wall ' +
          'clock that can jump breaks both.'
      },
      {
        id: 'PLAT-003', category: 'platform', title: 'Persistent storage',
        type: 'boolean', kind: 'behavior', stability: 'deterministic',
        requirement: 'localStorage MUST accept a write and return the same value.',
        why: 'Sign-in state, profile choice and playback settings have to survive closing and ' +
          'reopening the app.',
        how: 'Writes a value to localStorage, reads it back, compares the two, and removes it.',
        remediation: 'Enable DOM storage for the app origin and give it a persistent quota. Apps ' +
          'use it to keep sign-in state and playback preferences across launches.'
      },
      {
        id: 'PLAT-004', category: 'platform', title: 'Display resolution',
        type: 'metric', unit: 'px', threshold: { min: 720 }, kind: 'capability', stability: 'deterministic',
        requirement: 'The device MUST report a display height of at least the profile minimum ' +
          '(720 for HD, 2160 for UHD).',
        why: 'Apps choose which resolutions to request from what the device reports. A device that ' +
          'under-reports gets lower quality than it can show. One that over-reports wastes ' +
          'bandwidth and decode capacity.',
        how: 'Takes the shorter side of screen.width and screen.height, multiplies it by ' +
          'devicePixelRatio, and compares the result with the profile minimum.',
        remediation: 'Report the real panel resolution through screen.width, screen.height and ' +
          'devicePixelRatio. Many TV runtimes draw the UI at 720p or 1080p on a 4K panel. If this ' +
          'device does, apps cannot pick UHD streams from these values and the platform needs to ' +
          'expose the video plane resolution another way.'
      },
      {
        id: 'PLAT-005', category: 'platform', title: 'Device memory class',
        type: 'metric', unit: 'GB', threshold: { min: 1 }, kind: 'capability', stability: 'deterministic',
        requirement: 'The device SHOULD expose its memory class through navigator.deviceMemory.',
        why: 'Memory, more than processor speed, is what separates device tiers. Apps use the ' +
          'memory class to decide how much artwork to keep and how large a buffer to hold.',
        how: 'Reads navigator.deviceMemory. The test is not applicable when the runtime does not expose it.',
        remediation: 'Expose navigator.deviceMemory, or document the RAM available to the app, so ' +
          'apps can choose an asset tier that fits the device.'
      },

      {
        id: 'NET-001', category: 'network', title: 'Binary segment download',
        type: 'boolean', kind: 'behavior', stability: 'deterministic',
        requirement: 'The device MUST download a media segment as an ArrayBuffer over XMLHttpRequest.',
        why: 'Media segments are binary. A runtime that can only fetch text cannot feed the media pipeline.',
        how: 'Downloads a test clip with responseType "arraybuffer" and checks the status and the byte count.',
        remediation: 'Support responseType "arraybuffer" on XMLHttpRequest. Players download every ' +
          'media segment this way before handing it to the media pipeline.'
      },
      {
        id: 'NET-002', category: 'network', title: 'HTTP range requests',
        type: 'boolean', kind: 'behavior', stability: 'deterministic',
        requirement: 'The device SHOULD send Range headers unchanged and surface a 206 response ' +
          'with exactly the requested bytes.',
        why: 'Some streams are stored as one file per quality level and addressed by byte range. ' +
          'A device or proxy that drops the Range header downloads whole files instead.',
        how: 'Requests bytes 0 to 1023 of a test clip and expects a 206 response with exactly 1,024 bytes.',
        remediation: 'Pass the Range header through the network stack unchanged and surface 206 ' +
          'responses. Players that address segments by byte range depend on it. If the suite is ' +
          'hosted on a server without range support, this test fails for that reason instead.'
      },

      {
        id: 'MSE-001', category: 'media', title: 'Media Source Extensions available',
        type: 'boolean', kind: 'capability', stability: 'deterministic',
        requirement: 'The device MUST implement Media Source Extensions (MediaSource and SourceBuffer).',
        why: 'Adaptive streaming works by appending media segments to a buffer from script. Media ' +
          'Source Extensions is the API for that.',
        how: 'Checks for MediaSource, or for ManagedMediaSource on platforms that only offer the managed form.',
        remediation: 'Enable Media Source Extensions. Adaptive streaming players cannot run without it.'
      },
      {
        id: 'MSE-002', category: 'media', title: 'Declares H.264 High and AAC-LC',
        type: 'boolean', kind: 'capability', stability: 'deterministic',
        requirement: 'MediaSource.isTypeSupported() MUST return true for H.264 High profile level ' +
          '4.0 in MP4 and for AAC-LC in MP4.',
        why: 'H.264 with AAC is the one combination every service encodes and every device is ' +
          'expected to play. It is the fallback when nothing better is available.',
        how: 'Calls MediaSource.isTypeSupported() for avc1.640028 in MP4 and for mp4a.40.2 in MP4.',
        remediation: 'Check that the hardware H.264 decoder is registered with the media pipeline ' +
          'and that the level limit it reports matches the chipset. H.264 with AAC is the one ' +
          'format every service can fall back to.'
      },
      {
        id: 'MSE-003', category: 'media', title: 'Declares a 10-bit UHD codec',
        type: 'boolean', kind: 'capability', stability: 'deterministic',
        requirement: 'A UHD device MUST declare HEVC Main10 level 5.1 or AV1 Main 10-bit level 5.1.',
        why: 'UHD and HDR streams are delivered in 10-bit HEVC or AV1. A device that declares ' +
          'neither is never sent them.',
        how: 'Calls MediaSource.isTypeSupported() for hvc1.2.4.L153.B0, hev1.2.4.L153.B0 and ' +
          'av01.0.13M.10 in MP4. Any one is enough.',
        remediation: OPTIONAL_CODEC_HINT
      },
      {
        id: 'MSE-004', category: 'media', title: 'Declares VP9',
        type: 'boolean', kind: 'capability', stability: 'deterministic',
        requirement: 'The device SHOULD declare VP9 profile 0 level 4.0.',
        why: 'VP9 delivers the same picture as H.264 at a lower bitrate, so viewers on slow ' +
          'connections get a better picture.',
        how: 'Calls MediaSource.isTypeSupported() for vp09.00.40.08 in WebM and in MP4. Either is enough.',
        remediation: OPTIONAL_CODEC_HINT
      },
      {
        id: 'MSE-005', category: 'media', title: 'Declares AV1 Main',
        type: 'boolean', kind: 'capability', stability: 'deterministic',
        requirement: 'The device SHOULD declare AV1 Main profile level 4.0.',
        why: 'AV1 is more efficient again than VP9 and HEVC. Services send it only to devices that declare it.',
        how: 'Calls MediaSource.isTypeSupported() for av01.0.08M.08 in MP4.',
        remediation: OPTIONAL_CODEC_HINT
      },
      {
        id: 'MSE-006', category: 'media', title: 'Declares Dolby Digital Plus',
        type: 'boolean', kind: 'capability', stability: 'deterministic',
        requirement: 'A premium device MUST declare E-AC-3 (Dolby Digital Plus) in MP4.',
        why: 'Surround sound and Dolby Atmos are delivered as Dolby Digital Plus. Without it a ' +
          'premium device is limited to stereo.',
        how: 'Calls MediaSource.isTypeSupported() for ec-3 in MP4.',
        remediation: 'Register the E-AC-3 decoder or passthrough path with the media pipeline so ' +
          'MediaSource.isTypeSupported() reports it. Surround and Atmos audio are delivered in ' +
          'this format.'
      },
      {
        id: 'MSE-010', category: 'media', title: 'Plays H.264 and AAC through MSE',
        type: 'boolean', kind: 'behavior', stability: 'deterministic',
        requirement: 'The device MUST play a fragmented MP4 stream with separate H.264 video and ' +
          'AAC audio buffers, starting at time zero.',
        why: 'Declaring a codec is not the same as playing it. This is the basic proof that the ' +
          'pipeline accepts fragmented MP4, keeps audio and video in separate buffers, and renders frames.',
        how: 'Appends a 6 second 640x360 H.264 clip and an AAC clip to two SourceBuffers and plays ' +
          'them muted. Passes when playback reaches 2 seconds within 12 seconds and the decoded ' +
          'size is 640x360.',
        remediation: 'The device accepted the stream but playback did not advance. Common causes: ' +
          'the pipeline does not start until it has more data than was buffered, fragment ' +
          'timestamps (tfdt) are mishandled, or muted autoplay is blocked. The test detail shows ' +
          'the last media events and any MediaError code.'
      },
      {
        id: 'MSE-011', category: 'media', title: 'Seeks inside the buffered range',
        type: 'boolean', kind: 'behavior', stability: 'deterministic',
        requirement: 'A seek to a buffered position MUST fire "seeked" at the target time and ' +
          'playback MUST resume.',
        why: 'Viewers skip and scrub. A device that stalls on a seek into data it already holds ' +
          'makes the app feel broken.',
        how: 'Buffers the whole clip, plays to 0.5 seconds, then seeks to 4 seconds. Passes when ' +
          '"seeked" fires within 5 seconds, the position is within 0.3 seconds of the target, and ' +
          'playback continues past 4.5 seconds.',
        remediation: 'Check that the pipeline flushes its decoders on seek and resumes from the ' +
          'nearest keyframe without waiting for new data.'
      },
      {
        id: 'MSE-012', category: 'media', title: 'Switches resolution without interruption',
        type: 'boolean', kind: 'behavior', stability: 'deterministic',
        requirement: 'Appending a new init segment with a different resolution MUST NOT stall or ' +
          'reset playback, and the new resolution MUST be reported.',
        why: 'Adaptive streaming changes resolution whenever the network changes. If the decoder ' +
          'restarts each time, the viewer sees a black frame or a stall.',
        how: 'Appends three seconds of 320x180 video and then three seconds of 640x360 video to one ' +
          'SourceBuffer, each with its own init segment. Passes when the reported width is 320 ' +
          'before the switch and 640 after it, and playback crosses the switch point.',
        remediation: 'Devices fail this when the decoder is torn down and rebuilt on a resolution ' +
          'change. Adaptive streaming changes resolution every few seconds on a variable network, ' +
          'so the decoder must reconfigure in place.'
      },

      {
        id: 'CLAIM-001', category: 'claims', title: 'VP9 claim is backed by real decode',
        type: 'boolean', kind: 'behavior', stability: 'deterministic',
        requirement: 'If the device declares VP9 support, it MUST decode a conformant VP9 stream.',
        why: CLAIM_WHY,
        how: CLAIM_HOW,
        remediation: FALSE_CLAIM_HINT
      },
      {
        id: 'CLAIM-002', category: 'claims', title: 'AV1 claim is backed by real decode',
        type: 'boolean', kind: 'behavior', stability: 'deterministic',
        requirement: 'If the device declares AV1 support, it MUST decode a conformant AV1 stream.',
        why: CLAIM_WHY,
        how: CLAIM_HOW,
        remediation: FALSE_CLAIM_HINT
      },
      {
        id: 'CLAIM-003', category: 'claims', title: 'HEVC claim is backed by real decode',
        type: 'boolean', kind: 'behavior', stability: 'deterministic',
        requirement: 'If the device declares HEVC support, it MUST decode a conformant HEVC stream.',
        why: CLAIM_WHY,
        how: CLAIM_HOW,
        remediation: FALSE_CLAIM_HINT
      },

      {
        id: 'EME-001', category: 'drm', title: 'Encrypted Media Extensions available',
        type: 'boolean', kind: 'capability', stability: 'deterministic',
        requirement: 'The device MUST implement Encrypted Media Extensions.',
        why: 'Almost all licensed content is encrypted. Encrypted Media Extensions is how a web app ' +
          'talks to the DRM on the device.',
        how: 'Checks for navigator.requestMediaKeySystemAccess and MediaKeys. Reported as an error, ' +
          'not a failure, when the page is not a secure context, because browsers hide the API there.',
        remediation: 'Enable navigator.requestMediaKeySystemAccess. Browsers only expose it on ' +
          'secure origins, so run the suite from https or localhost before treating this as a ' +
          'device gap.'
      },
      {
        id: 'EME-002', category: 'drm', title: 'Commercial DRM key system available',
        type: 'boolean', kind: 'capability', stability: 'deterministic',
        requirement: 'The device MUST expose at least one of Widevine, PlayReady or FairPlay.',
        why: 'Content owners require a commercial DRM. ClearKey alone is not accepted for licensed content.',
        how: 'Asks for com.widevine.alpha, com.microsoft.playready, ' +
          'com.microsoft.playready.recommendation, com.apple.fps and com.apple.fps.1_0 with a basic ' +
          'H.264 or VP9 configuration. Any one is enough.',
        remediation: 'Integrate a commercial DRM and expose it through ' +
          'requestMediaKeySystemAccess(). Without one the device cannot play protected content.'
      },
      {
        id: 'EME-003', category: 'drm', title: 'Hardware-backed DRM',
        type: 'boolean', kind: 'capability', stability: 'deterministic',
        requirement: 'A premium device MUST expose a hardware-backed robustness level ' +
          '(Widevine L1, PlayReady SL3000 or equivalent).',
        why: 'Content licences commonly allow full HD and UHD only where keys and decoded frames ' +
          'are protected by hardware.',
        how: 'Passes when Widevine accepts HW_SECURE_DECODE or HW_SECURE_ALL robustness, or ' +
          'PlayReady accepts robustness 3000, or FairPlay is present.',
        remediation: 'Provision device keys in the trusted execution environment and expose the ' +
          'hardware robustness level. Most services cap software-only DRM below full HD.'
      },
      {
        id: 'EME-004', category: 'drm', title: 'ClearKey decrypt and play',
        type: 'boolean', kind: 'behavior', stability: 'deterministic',
        requirement: 'The device SHOULD decrypt and play a CENC stream through the ClearKey key system.',
        why: 'ClearKey is the one key system the EME specification asks every implementation to ' +
          'include, and it needs no licence server. That makes it the cheapest way to prove the ' +
          'encrypted path works end to end.',
        how: 'Opens a ClearKey session, supplies the test key, appends a CENC (AES-CTR) encrypted ' +
          'H.264 clip, and passes when playback reaches 1.5 seconds.',
        remediation: 'ClearKey exercises the whole EME path (key session, license update, ' +
          'decrypt, decode) without a license server. If EME-002 passes and this fails, look at ' +
          'the handoff from decrypt to decode rather than the DRM integration.'
      },

      {
        id: 'HDR-001', category: 'display', title: 'Display signals HDR',
        type: 'boolean', kind: 'capability', stability: 'deterministic',
        requirement: 'An HDR device MUST match the (dynamic-range: high) media query.',
        why: 'Apps decide whether to request HDR streams from this signal. HDR sent to a display ' +
          'that cannot show it looks worse than SDR.',
        how: 'Evaluates the (dynamic-range: high) media query.',
        remediation: 'Expose HDR through the dynamic-range media query so apps can detect it. If ' +
          'the panel is HDR but the query says standard, the UI plane may be SDR-only and the ' +
          'platform needs to expose the video plane capability.'
      },
      {
        id: 'HDR-002', category: 'display', title: 'Declares HDR10 decode',
        type: 'boolean', kind: 'capability', stability: 'deterministic',
        requirement: 'An HDR device MUST report support for a 10-bit UHD stream with the PQ ' +
          'transfer function and Rec. 2020 gamut through Media Capabilities.',
        why: 'HDR10 needs a 10-bit decoder that also handles the PQ transfer function and the ' +
          'Rec. 2020 gamut. Decoding the codec alone is not enough.',
        how: 'Calls navigator.mediaCapabilities.decodingInfo() for 3840x2160 HEVC Main10 and AV1 ' +
          '10-bit with transferFunction "pq", colorGamut "rec2020" and static HDR metadata. Either ' +
          'one is enough.',
        remediation: 'navigator.mediaCapabilities.decodingInfo() must report support for 10-bit ' +
          'HEVC or AV1 with PQ and Rec. 2020. Check that HDR metadata is carried from the decoder ' +
          'to the display path.'
      },
      {
        id: 'HDR-003', category: 'display', title: 'Wide color gamut',
        type: 'boolean', kind: 'capability', stability: 'deterministic',
        requirement: 'An HDR device SHOULD match the (color-gamut: p3) or (color-gamut: rec2020) media query.',
        why: 'HDR content is mastered in a wider gamut than sRGB. Apps need to know the display ' +
          'can show it before they choose wide-gamut artwork and video.',
        how: 'Evaluates the (color-gamut: p3) and (color-gamut: rec2020) media queries.',
        remediation: 'Report the panel gamut through the color-gamut media query so apps can ' +
          'serve wide-gamut artwork and video.'
      },
      {
        id: 'HDR-004', category: 'display', title: 'Declares Dolby Vision',
        type: 'boolean', kind: 'capability', stability: 'deterministic',
        requirement: 'The device MAY declare Dolby Vision profile 5 or 8.',
        why: 'Dolby Vision is optional and licensed. Services that carry it send it only to ' +
          'devices that declare it.',
        how: 'Calls MediaSource.isTypeSupported() for Dolby Vision profile 5 and profile 8 in MP4.',
        remediation: OPTIONAL_CODEC_HINT
      },

      {
        id: 'PERF-001', category: 'performance', title: 'Time to first frame',
        type: 'metric', unit: 'ms', threshold: { max: 3000 }, kind: 'performance', stability: 'timing',
        requirement: 'With the media already downloaded, the first video frame MUST be available ' +
          'within the profile budget after the stream is attached.',
        why: 'Time to first frame is what a viewer feels as the wait after pressing play. This test ' +
          'isolates the part the device controls by taking the network out of the measurement.',
        how: 'Downloads the clip first. Then starts a clock, attaches a MediaSource, appends the ' +
          'clip, calls play(), and stops the clock at the first "loadeddata" or "playing" event. A ' +
          'device that shows no frame within 10 seconds is recorded at 10,000 ms.',
        remediation: 'Break the time down: MediaSource open, first append, decoder start, first ' +
          'frame. Slow decoder start is the usual cause on low-end chipsets. Keep a decoder ' +
          'instance warm or reduce pipeline setup work.'
      },
      {
        id: 'PERF-002', category: 'performance', title: 'Dropped frames during playback',
        type: 'metric', unit: '%', threshold: { max: 5 }, kind: 'performance', stability: 'timing',
        requirement: 'The device SHOULD drop no more than the profile limit of frames on a 360p ' +
          '30 fps stream.',
        why: 'Dropped frames show up as judder. On a stream this light they point at the rendering ' +
          'path, not at decoder capacity.',
        how: 'Plays 3 seconds of the 640x360 30 fps clip and reads getVideoPlaybackQuality(). The ' +
          'value is dropped frames as a percentage of all frames. Not applicable when the runtime ' +
          'does not expose the API.',
        remediation: 'Dropped frames on a stream this light point at the render path, not decode ' +
          'capacity. Check compositor scheduling and whether video goes through a hardware overlay.'
      },
      {
        id: 'PERF-003', category: 'performance', title: 'UI frame rate',
        type: 'metric', unit: 'fps', threshold: { min: 30 }, kind: 'performance', stability: 'timing',
        requirement: 'requestAnimationFrame SHOULD deliver at least the profile minimum frame rate ' +
          'while the page is idle.',
        why: 'A TV interface is driven by a remote, one focus move at a time. If the UI cannot hold ' +
          'a steady frame rate, every move feels slow.',
        how: 'Counts requestAnimationFrame callbacks for one second while the page is idle.',
        remediation: 'The UI thread is not producing frames steadily. Check requestAnimationFrame ' +
          'scheduling, GPU compositing of the UI plane and background work on the main thread.'
      }
    ]
  };

  for (var i = 0; i < catalog.tests.length; i++) {
    catalog.tests[i].needs = NEEDS[catalog.tests[i].id] || [];
  }

  return catalog;
});
