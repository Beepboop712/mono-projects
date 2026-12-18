/*
 * Content protection tests.
 *
 * EME-002 to EME-004 need EME-001 to pass first (see shared/catalog.js), and
 * EME-004 also needs plain H.264 playback (MSE-010), so they do not re-check either.
 */
(function (root) {
  'use strict';

  var CertKit = root.CertKit;
  var caps = CertKit.caps;
  var media = CertKit.media;

  /**
   * Browsers hide EME on insecure origins. That is a hosting problem, not a device
   * gap, so it is reported as an error (verdict "incomplete") instead of a failure.
   */
  function requireSecureContext() {
    if (root.isSecureContext === false) {
      throw media.infraError('This page is not a secure context, so the browser hides EME. ' +
        'Run the suite from https or localhost.');
    }
  }

  function keySystems(ctx) {
    return (ctx.caps && ctx.caps.eme && ctx.caps.eme.keySystems) || {};
  }

  function hexToBytes(hex) {
    var out = new Uint8Array(hex.length / 2);
    for (var i = 0; i < out.length; i++) { out[i] = parseInt(hex.substr(i * 2, 2), 16); }
    return out;
  }

  function base64url(bytes) {
    var bin = '';
    for (var i = 0; i < bytes.length; i++) { bin += String.fromCharCode(bytes[i]); }
    return root.btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function asciiBytes(text) {
    var out = new Uint8Array(text.length);
    for (var i = 0; i < text.length; i++) { out[i] = text.charCodeAt(i) & 0xff; }
    return out;
  }

  CertKit.define('EME-001', function () {
    requireSecureContext();
    var ok = caps.hasEme() && typeof root.MediaKeys !== 'undefined';
    return { observed: ok, note: ok ? '' : 'navigator.requestMediaKeySystemAccess is not available.' };
  });

  CertKit.define('EME-002', function (ctx) {
    var systems = keySystems(ctx);
    var found = [];
    for (var i = 0; i < caps.KEY_SYSTEMS.length; i++) {
      var ks = caps.KEY_SYSTEMS[i];
      if (ks.commercial && systems[ks.name] && systems[ks.name].available) { found.push(ks.label); }
    }
    return {
      observed: found.length > 0,
      note: found.length ? 'Available: ' + found.join(', ') + '.'
        : 'None of Widevine, PlayReady or FairPlay is available.'
    };
  });

  CertKit.define('EME-003', function (ctx) {
    var systems = keySystems(ctx);
    var wv = systems['com.widevine.alpha'];
    var pr = systems['com.microsoft.playready.recommendation'];
    var fps = systems['com.apple.fps'];
    var fps1 = systems['com.apple.fps.1_0'];
    var hardware = [];
    if (wv && wv.available && (wv.robustness.HW_SECURE_ALL || wv.robustness.HW_SECURE_DECODE)) {
      hardware.push('Widevine L1');
    }
    if (pr && pr.available && pr.robustness['3000']) { hardware.push('PlayReady SL3000'); }
    // FairPlay does not expose robustness levels. It is treated as hardware-backed
    // here; see the known limitations in spec/SPEC.md.
    if ((fps && fps.available) || (fps1 && fps1.available)) { hardware.push('FairPlay'); }
    return {
      observed: hardware.length > 0,
      note: hardware.length ? 'Available: ' + hardware.join(', ') + '.'
        : 'No hardware-backed robustness level is exposed (software DRM only, or none).'
    };
  });

  CertKit.define('EME-004', { timeoutMs: 30000 }, function (ctx) {
    var clip = ctx.media.clips.h264_360p_cenc;

    var kid = base64url(hexToBytes(clip.encryption.kid));
    var key = base64url(hexToBytes(clip.encryption.key));
    var config = [{
      initDataTypes: ['keyids', 'cenc'],
      videoCapabilities: [{ contentType: clip.mime }],
      sessionTypes: ['temporary']
    }];
    var player = new media.Player(ctx);
    var mediaKeys;
    var request;
    try {
      request = root.navigator.requestMediaKeySystemAccess('org.w3.clearkey', config);
    } catch (e) {
      return { observed: false, note: 'The ClearKey key system is not available: ' + CertKit.errorText(e) };
    }

    // Every step gets its own deadline, so a pipeline that stalls is reported as a
    // failure that names the step, not as a harness timeout.
    function step(name, promise) {
      return CertKit.withTimeout(promise, 5000, 'ClearKey step "' + name + '"');
    }

    return step('request key system access', request).then(function (access) {
      return step('create MediaKeys', access.createMediaKeys());
    }, function (e) {
      throw new Error('The ClearKey key system is not available: ' + CertKit.errorText(e));
    }).then(function (keys) {
      mediaKeys = keys;
      return step('attach MediaKeys to the video', player.video.setMediaKeys(keys));
    }).then(function () {
      // A ClearKey "license" is the key itself, as a JSON Web Key set.
      var license = asciiBytes(JSON.stringify({ keys: [{ kty: 'oct', kid: kid, k: key }], type: 'temporary' }));

      // Players get keys in one of two ways, and devices differ in which they need.
      // 1. Up front: open a session for the key id before any media arrives.
      var session = mediaKeys.createSession('temporary');
      var licensed = new Promise(function (resolve, reject) {
        session.addEventListener('message', function () {
          session.update(license).then(resolve, reject);
        });
      });

      // 2. On demand: when the stream announces it is encrypted, open a session
      //    from the init data the device hands over, and answer that one as well.
      var extraSessions = 0;
      player.video.addEventListener('encrypted', function (event) {
        if (!event.initData || extraSessions >= 3) { return; }
        extraSessions += 1;
        try {
          var extra = mediaKeys.createSession('temporary');
          extra.addEventListener('message', function () {
            extra.update(license).then(null, function () { /* seen as a stalled stream below */ });
          });
          extra.generateRequest(event.initDataType, event.initData).then(null, function () { /* same */ });
        } catch (ignore) { /* same */ }
      });

      var initData = asciiBytes(JSON.stringify({ kids: [kid] }));
      return step('generate license request', session.generateRequest('keyids', initData)).then(function () {
        return step('license exchange', licensed);
      });
    }).then(function () {
      return media.load(ctx, ['h264_360p_cenc'], player);
    }).then(function () {
      return player.play();
    }).then(function () {
      return player.waitForTime(1.5, 10000);
    }).then(function () {
      return { observed: true, note: 'Key session, license update, decrypt and decode all worked.' };
    }).then(null, media.failed);
  });
})(this);
