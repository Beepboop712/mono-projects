/*
 * Capability survey: what the device says it can do, collected once before the tests
 * run and stored in the report under "capabilities". Tests read from it, and the
 * scorecard prints it as a matrix.
 *
 * Nothing here is verified. Verification is the job of the behavior tests.
 */
(function (root) {
  'use strict';

  var CertKit = root.CertKit;

  /** Formats the kit asks about. The label is what the scorecard shows. */
  var PROBE_TYPES = [
    { label: 'H.264 High L4.0 (1080p)', mime: 'video/mp4; codecs="avc1.640028"' },
    { label: 'H.264 High L5.1 (2160p)', mime: 'video/mp4; codecs="avc1.640033"' },
    { label: 'HEVC Main L4.0 (1080p)', mime: 'video/mp4; codecs="hvc1.1.6.L120.B0"' },
    { label: 'HEVC Main10 L5.1 (2160p)', mime: 'video/mp4; codecs="hvc1.2.4.L153.B0"' },
    { label: 'VP9 profile 0 L4.0 (1080p)', mime: 'video/webm; codecs="vp09.00.40.08"' },
    { label: 'VP9 profile 2 L5.1 10-bit (2160p)', mime: 'video/webm; codecs="vp09.02.51.10"' },
    { label: 'AV1 Main L4.0 (1080p)', mime: 'video/mp4; codecs="av01.0.08M.08"' },
    { label: 'AV1 Main L5.1 10-bit (2160p)', mime: 'video/mp4; codecs="av01.0.13M.10"' },
    { label: 'Dolby Vision profile 5', mime: 'video/mp4; codecs="dvh1.05.06"' },
    { label: 'Dolby Vision profile 8', mime: 'video/mp4; codecs="dvh1.08.06"' },
    { label: 'AAC-LC', mime: 'audio/mp4; codecs="mp4a.40.2"' },
    { label: 'HE-AAC', mime: 'audio/mp4; codecs="mp4a.40.5"' },
    { label: 'Dolby Digital (AC-3)', mime: 'audio/mp4; codecs="ac-3"' },
    { label: 'Dolby Digital Plus (E-AC-3)', mime: 'audio/mp4; codecs="ec-3"' },
    { label: 'Opus', mime: 'audio/webm; codecs="opus"' },
    { label: 'FLAC', mime: 'audio/mp4; codecs="flac"' }
  ];

  var KEY_SYSTEMS = [
    { name: 'com.widevine.alpha', label: 'Widevine', commercial: true,
      robustness: ['SW_SECURE_CRYPTO', 'SW_SECURE_DECODE', 'HW_SECURE_CRYPTO', 'HW_SECURE_DECODE', 'HW_SECURE_ALL'] },
    { name: 'com.microsoft.playready', label: 'PlayReady', commercial: true, robustness: [] },
    { name: 'com.microsoft.playready.recommendation', label: 'PlayReady (recommendation)', commercial: true,
      robustness: ['2000', '3000'] },
    { name: 'com.apple.fps', label: 'FairPlay', commercial: true, robustness: [] },
    { name: 'com.apple.fps.1_0', label: 'FairPlay 1.0', commercial: true, robustness: [] },
    { name: 'org.w3.clearkey', label: 'ClearKey', commercial: false, robustness: [] }
  ];

  var DECODE_CONFIGS = [
    { id: 'h264-1080p-sdr', label: 'H.264 1080p SDR',
      video: { contentType: 'video/mp4; codecs="avc1.640028"', width: 1920, height: 1080, bitrate: 6000000, framerate: 30 } },
    { id: 'hevc-2160p-hdr10', label: 'HEVC Main10 2160p HDR10',
      video: { contentType: 'video/mp4; codecs="hvc1.2.4.L153.B0"', width: 3840, height: 2160, bitrate: 16000000, framerate: 30,
               transferFunction: 'pq', colorGamut: 'rec2020', hdrMetadataType: 'smpteSt2086' } },
    { id: 'av1-2160p-hdr10', label: 'AV1 10-bit 2160p HDR10',
      video: { contentType: 'video/mp4; codecs="av01.0.13M.10"', width: 3840, height: 2160, bitrate: 16000000, framerate: 30,
               transferFunction: 'pq', colorGamut: 'rec2020', hdrMetadataType: 'smpteSt2086' } },
    { id: 'vp9-2160p-hdr10', label: 'VP9 profile 2 2160p HDR10',
      video: { contentType: 'video/webm; codecs="vp09.02.51.10"', width: 3840, height: 2160, bitrate: 16000000, framerate: 30,
               transferFunction: 'pq', colorGamut: 'rec2020', hdrMetadataType: 'smpteSt2086' } }
  ];

  function mediaSourceCtor() {
    return root.MediaSource || root.ManagedMediaSource || null;
  }

  function mseApiName() {
    if (root.MediaSource) { return 'MediaSource'; }
    if (root.ManagedMediaSource) { return 'ManagedMediaSource'; }
    return null;
  }

  function isTypeSupported(mime) {
    var MS = mediaSourceCtor();
    if (!MS || typeof MS.isTypeSupported !== 'function') { return false; }
    try { return !!MS.isTypeSupported(mime); } catch (e) { return false; }
  }

  function hasEme() {
    return !!(root.navigator && typeof root.navigator.requestMediaKeySystemAccess === 'function');
  }

  /** Resolves true when the key system accepts a basic H.264 or VP9 configuration. */
  function probeKeySystem(name, robustness) {
    if (!hasEme()) { return Promise.resolve(false); }
    var mp4 = { contentType: 'video/mp4; codecs="avc1.640028"' };
    var webm = { contentType: 'video/webm; codecs="vp09.00.10.08"' };
    if (robustness) {
      mp4.robustness = robustness;
      webm.robustness = robustness;
    }
    var initTypes = name.indexOf('com.apple.fps') === 0 ? ['cenc', 'sinf', 'skd'] : ['cenc', 'keyids', 'webm'];
    var configs = [
      { initDataTypes: initTypes, videoCapabilities: [mp4] },
      { initDataTypes: initTypes, videoCapabilities: [webm] }
    ];
    var request;
    try {
      request = root.navigator.requestMediaKeySystemAccess(name, configs);
    } catch (e) {
      return Promise.resolve(false);
    }
    return CertKit.withTimeout(request, 4000, name).then(function () { return true; }, function () { return false; });
  }

  function surveyKeySystem(system) {
    var entry = { label: system.label, commercial: system.commercial, available: false, robustness: {} };
    return probeKeySystem(system.name, null).then(function (available) {
      entry.available = available;
      if (!available || !system.robustness.length) { return entry; }
      return CertKit.sequence(system.robustness, function (level) {
        return probeKeySystem(system.name, level).then(function (ok) { entry.robustness[level] = ok; });
      }).then(function () { return entry; });
    });
  }

  function surveyEme() {
    var eme = { api: hasEme(), keySystems: {} };
    if (!eme.api) { return Promise.resolve(eme); }
    return CertKit.sequence(KEY_SYSTEMS, function (system) {
      return surveyKeySystem(system).then(function (entry) { eme.keySystems[system.name] = entry; });
    }).then(function () { return eme; });
  }

  function surveyDecoding() {
    var mc = root.navigator && root.navigator.mediaCapabilities;
    var out = { api: !!(mc && typeof mc.decodingInfo === 'function'), configs: {} };
    if (!out.api) { return Promise.resolve(out); }
    return CertKit.sequence(DECODE_CONFIGS, function (config) {
      var entry = { label: config.label, supported: false, smooth: false, powerEfficient: false };
      out.configs[config.id] = entry;
      var request;
      try {
        request = mc.decodingInfo({ type: 'media-source', video: config.video });
      } catch (e) {
        entry.error = CertKit.errorText(e);
        return null;
      }
      return CertKit.withTimeout(request, 4000, config.id).then(function (info) {
        entry.supported = !!info.supported;
        entry.smooth = !!info.smooth;
        entry.powerEfficient = !!info.powerEfficient;
      }, function (e) {
        entry.error = CertKit.errorText(e);
      });
    }).then(function () { return out; });
  }

  function matches(query) {
    if (typeof root.matchMedia !== 'function') { return null; }
    try {
      var mq = root.matchMedia(query);
      // An engine that does not know the feature reports the query as "not all".
      if (mq.media === 'not all') { return null; }
      return !!mq.matches;
    } catch (e) {
      return null;
    }
  }

  function surveyDisplay() {
    var scr = root.screen || {};
    var gamut = null;
    if (matches('(color-gamut: rec2020)')) {
      gamut = 'rec2020';
    } else if (matches('(color-gamut: p3)')) {
      gamut = 'p3';
    } else if (matches('(color-gamut: srgb)')) {
      gamut = 'srgb';
    }
    return {
      width: scr.width || 0,
      height: scr.height || 0,
      devicePixelRatio: root.devicePixelRatio || 1,
      colorDepth: scr.colorDepth || 0,
      hdr: matches('(dynamic-range: high)'),
      videoHdr: matches('(video-dynamic-range: high)'),
      gamut: gamut
    };
  }

  function surveyMse() {
    var out = { api: mseApiName(), types: [] };
    for (var i = 0; i < PROBE_TYPES.length; i++) {
      out.types.push({
        label: PROBE_TYPES[i].label,
        mime: PROBE_TYPES[i].mime,
        supported: isTypeSupported(PROBE_TYPES[i].mime)
      });
    }
    return out;
  }

  /** Resolves with the full capability survey. Never rejects. */
  function collectCapabilities() {
    var caps = {
      secureContext: typeof root.isSecureContext === 'boolean' ? root.isSecureContext : null,
      mse: surveyMse(),
      display: surveyDisplay(),
      eme: null,
      decoding: null
    };
    return surveyEme().then(function (eme) {
      caps.eme = eme;
      return surveyDecoding();
    }).then(function (decoding) {
      caps.decoding = decoding;
      return caps;
    }, function (err) {
      caps.error = CertKit.errorText(err);
      return caps;
    });
  }

  CertKit.collectCapabilities = collectCapabilities;
  CertKit.caps = {
    mediaSourceCtor: mediaSourceCtor,
    mseApiName: mseApiName,
    isTypeSupported: isTypeSupported,
    hasEme: hasEme,
    matches: matches,
    KEY_SYSTEMS: KEY_SYSTEMS
  };
})(this);
