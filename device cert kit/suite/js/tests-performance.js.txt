/*
 * Performance tests. These are the timing-sensitive ones.
 *
 * PERF-001 and PERF-002 need basic H.264 playback (MSE-010) to pass first, so a
 * device that cannot play at all is not also reported as slow.
 */
(function (root) {
  'use strict';

  var CertKit = root.CertKit;
  var media = CertKit.media;

  var FIRST_FRAME_CAP_MS = 10000;

  CertKit.define('PERF-001', { timeoutMs: 25000 }, function (ctx) {
    var clip = ctx.media.clips.h264_360p;

    // Download first, so the measurement covers the device pipeline and not the network.
    return media.fetchClip(ctx, 'h264_360p').then(function (bytes) {
      var player = new media.Player(ctx);
      var firstFrameAt = null;
      var marks = {};
      var firstFrame = new Promise(function (resolve) {
        function mark() {
          if (firstFrameAt === null) {
            firstFrameAt = CertKit.now();
            resolve();
          }
        }
        player.video.addEventListener('loadeddata', mark);
        player.video.addEventListener('playing', mark);
      });

      var t0 = CertKit.now();
      return player.open().then(function () {
        marks.sourceOpenMs = Math.round(CertKit.now() - t0);
        return player.addBuffer(clip.mime).append(bytes);
      }).then(function () {
        marks.appendedMs = Math.round(CertKit.now() - t0);
        player.end();
        // Start playback without waiting on the play() promise: some engines only
        // settle it after the first frame, which is the thing being measured.
        player.play().then(null, function () { /* reported through the timeout below */ });
        return CertKit.withTimeout(firstFrame, FIRST_FRAME_CAP_MS, 'first frame');
      }).then(function () {
        return { value: firstFrameAt - t0, details: marks };
      }, function (err) {
        if (err && err.certkitTimeout) {
          return {
            value: FIRST_FRAME_CAP_MS,
            note: 'No frame within ' + (FIRST_FRAME_CAP_MS / 1000) + ' s. ' + player.describe(),
            details: marks
          };
        }
        throw err;
      });
    });
  });

  CertKit.define('PERF-002', { timeoutMs: 25000 }, function (ctx) {
    var player;
    return media.load(ctx, ['h264_360p']).then(function (p) {
      player = p;
      if (typeof player.video.getVideoPlaybackQuality !== 'function') {
        return { status: 'na', note: 'getVideoPlaybackQuality() is not exposed by this runtime.' };
      }
      return player.play().then(function () {
        return player.waitForTime(3, 12000);
      }).then(function () {
        var quality = player.video.getVideoPlaybackQuality();
        var total = quality.totalVideoFrames || 0;
        var dropped = quality.droppedVideoFrames || 0;
        if (total === 0) {
          throw new Error('The runtime reported zero decoded frames after 3 s of playback.');
        }
        return {
          value: (100 * dropped) / total,
          note: dropped + ' of ' + total + ' frames dropped.',
          details: { totalVideoFrames: total, droppedVideoFrames: dropped }
        };
      });
    });
  });

  CertKit.define('PERF-003', { timeoutMs: 8000 }, function () {
    var raf = root.requestAnimationFrame;
    if (typeof raf !== 'function') {
      return { value: 0, note: 'requestAnimationFrame is not available.' };
    }
    return new Promise(function (resolve) {
      var windowMs = 1000;
      var frames = 0;
      var first = null;
      var last = null;
      var settled = false;

      function finish(note) {
        if (settled) { return; }
        settled = true;
        var elapsed = first !== null && last !== null ? last - first : 0;
        var fps = frames > 1 && elapsed > 0 ? ((frames - 1) * 1000) / elapsed : 0;
        resolve({ value: fps, note: note || (frames + ' frames in ' + Math.round(elapsed) + ' ms.') });
      }

      function tick() {
        var t = CertKit.now();
        if (first === null) { first = t; }
        last = t;
        frames += 1;
        if (t - first >= windowMs) {
          finish();
        } else {
          raf(tick);
        }
      }

      raf(tick);
      // If frames stop arriving (for example the page is hidden), report what was seen.
      setTimeout(function () {
        finish(frames < 2 ? 'requestAnimationFrame delivered ' + frames + ' frames in 4 s.' : null);
      }, 4000);
    });
  });
})(this);
