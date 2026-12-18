/*
 * Media pipeline and declared-versus-verified tests.
 *
 * These lean on the prerequisites in shared/catalog.js: the playback tests only run
 * once the device has declared H.264 and AAC (MSE-002), and MSE-011, MSE-012 only
 * once basic playback works (MSE-010). So they do not re-check those conditions.
 */
(function (root) {
  'use strict';

  var CertKit = root.CertKit;
  var caps = CertKit.caps;
  var media = CertKit.media;
  var mp4 = root.CertKitMp4;

  var NO_MSE = 'MediaSource is not available.';

  function declares(mimes) {
    for (var i = 0; i < mimes.length; i++) {
      if (caps.isTypeSupported(mimes[i])) { return true; }
    }
    return false;
  }

  /** A capability test that passes when any of the given types is declared. */
  function declareTest(id, mimes, missingNote) {
    CertKit.define(id, function () {
      var ok = declares(mimes);
      return { observed: ok, note: ok ? '' : missingNote };
    });
  }

  CertKit.define('MSE-001', function () {
    var api = caps.mseApiName();
    return { observed: !!api, note: api ? 'Uses ' + api + '.' : NO_MSE };
  });

  CertKit.define('MSE-002', function () {
    var missing = [];
    if (!caps.isTypeSupported('video/mp4; codecs="avc1.640028"')) { missing.push('H.264 High level 4.0'); }
    if (!caps.isTypeSupported('audio/mp4; codecs="mp4a.40.2"')) { missing.push('AAC-LC'); }
    return {
      observed: missing.length === 0,
      note: missing.length ? 'Not declared: ' + missing.join(' and ') + '.' : ''
    };
  });

  declareTest('MSE-003',
    ['video/mp4; codecs="hvc1.2.4.L153.B0"', 'video/mp4; codecs="hev1.2.4.L153.B0"',
      'video/mp4; codecs="av01.0.13M.10"'],
    'Neither HEVC Main10 level 5.1 nor AV1 Main 10-bit level 5.1 is declared.');

  declareTest('MSE-004',
    ['video/webm; codecs="vp09.00.40.08"', 'video/mp4; codecs="vp09.00.40.08"'],
    'VP9 profile 0 level 4.0 is not declared.');

  declareTest('MSE-005',
    ['video/mp4; codecs="av01.0.08M.08"'],
    'AV1 Main level 4.0 is not declared.');

  declareTest('MSE-006',
    ['audio/mp4; codecs="ec-3"'],
    'E-AC-3 is not declared.');

  CertKit.define('MSE-010', { timeoutMs: 25000 }, function (ctx) {
    var clip = ctx.media.clips.h264_360p;
    var player;
    return media.load(ctx, ['h264_360p', 'aac_lc']).then(function (p) {
      player = p;
      return player.play();
    }).then(function () {
      return player.waitForTime(2, 12000);
    }).then(function () {
      var v = player.video;
      var sized = v.videoWidth === clip.width && v.videoHeight === clip.height;
      return {
        observed: sized,
        note: sized ? '' : 'Decoded size ' + v.videoWidth + 'x' + v.videoHeight + ' does not match the ' +
          clip.width + 'x' + clip.height + ' stream.',
        details: { videoWidth: v.videoWidth, videoHeight: v.videoHeight, currentTime: v.currentTime }
      };
    }).then(null, media.failed);
  });

  CertKit.define('MSE-011', { timeoutMs: 25000 }, function (ctx) {
    var target = 4;
    var player;
    var seeked = false;
    var landedAt = null;
    return media.load(ctx, ['h264_360p']).then(function (p) {
      player = p;
      player.video.addEventListener('seeked', function () {
        seeked = true;
        if (landedAt === null) { landedAt = player.video.currentTime; }
      });
      return player.play();
    }).then(function () {
      return player.waitForTime(0.5, 8000);
    }).then(function () {
      player.video.currentTime = target;
      return player.waitFor(function () { return seeked; }, 5000, '"seeked" event');
    }).then(function () {
      if (Math.abs(landedAt - target) > 0.3) {
        return { observed: false, note: 'Seek to ' + target + ' s landed at ' + landedAt.toFixed(2) + ' s.' };
      }
      return player.waitForTime(target + 0.5, 6000).then(function () {
        return { observed: true, details: { landedAt: landedAt } };
      });
    }).then(null, media.failed);
  });

  CertKit.define('MSE-012', { timeoutMs: 30000 }, function (ctx) {
    var low = ctx.media.clips.h264_180p;
    var high = ctx.media.clips.h264_360p;
    var switchAt = 3; // seconds: the first three fragments are 180p, the last three are 360p
    var player = new media.Player(ctx);
    var widthBefore = 0;
    var lowParts;
    var highParts;

    return media.fetchClip(ctx, 'h264_180p').then(function (bytes) {
      lowParts = mp4.split(bytes);
      return media.fetchClip(ctx, 'h264_360p');
    }).then(function (bytes) {
      highParts = mp4.split(bytes);
      if (lowParts.fragments.length !== 6 || highParts.fragments.length !== 6) {
        throw media.infraError('Test clips are not split into six fragments.');
      }
      return player.open();
    }).then(function () {
      var buffer = player.addBuffer(low.mime);
      var queue = [lowParts.init].concat(lowParts.fragments.slice(0, switchAt))
        .concat([highParts.init]).concat(highParts.fragments.slice(switchAt));
      return CertKit.sequence(queue, function (chunk) { return buffer.append(chunk); });
    }).then(function () {
      player.end();
      return player.play();
    }).then(function () {
      return player.waitForTime(1.5, 10000);
    }).then(function () {
      widthBefore = player.video.videoWidth;
      return player.waitForTime(switchAt + 1.2, 10000);
    }).then(function () {
      var widthAfter = player.video.videoWidth;
      var ok = widthBefore === low.width && widthAfter === high.width;
      return {
        observed: ok,
        note: ok ? '' : 'Expected width ' + low.width + ' then ' + high.width + ', saw ' + widthBefore +
          ' then ' + widthAfter + '.',
        details: { widthBefore: widthBefore, widthAfter: widthAfter }
      };
    }).then(null, media.failed);
  });

  /**
   * Declared versus verified. If the device does not declare the codec there is no
   * claim to check, so the test is not applicable. If it does, a real stream must play.
   */
  function claimTest(id, clipId, name) {
    CertKit.define(id, { timeoutMs: 25000 }, function (ctx) {
      var clip = ctx.media.clips[clipId];
      if (!caps.isTypeSupported(clip.mime)) {
        return { status: 'na', note: name + ' is not declared, so there is no claim to verify.' };
      }
      var player;
      return media.load(ctx, [clipId]).then(function (p) {
        player = p;
        return player.play();
      }).then(function () {
        return player.waitForTime(1.5, 10000);
      }).then(function () {
        var v = player.video;
        var ok = v.videoWidth === clip.width && v.videoHeight === clip.height;
        return {
          observed: ok,
          note: ok ? 'Declared and decoded.' : 'Declared, but decoded size was ' + v.videoWidth + 'x' + v.videoHeight + '.'
        };
      }).then(null, function (err) {
        var result = media.failed(err);
        result.note = 'Declared ' + clip.codecs + ' but could not play it. ' + result.note;
        return result;
      });
    });
  }

  claimTest('CLAIM-001', 'vp9_360p', 'VP9');
  claimTest('CLAIM-002', 'av1_360p', 'AV1');
  claimTest('CLAIM-003', 'hevc_360p', 'HEVC');
})(this);
