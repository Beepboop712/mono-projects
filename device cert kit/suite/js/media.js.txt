/*
 * Playback helper used by the behavior and performance tests.
 *
 * It wraps a muted <video> fed through Media Source Extensions and keeps a short
 * log of media events, so that a failed test can say what the pipeline was doing
 * instead of just "timed out".
 */
(function (root) {
  'use strict';

  var CertKit = root.CertKit;
  var caps = CertKit.caps;
  var byteCache = {};

  var LOGGED_EVENTS = ['loadedmetadata', 'loadeddata', 'canplay', 'playing', 'waiting', 'stalled',
    'seeking', 'seeked', 'ended', 'error', 'resize', 'pause', 'emptied', 'encrypted', 'waitingforkey'];

  /** Marks an error as a harness or hosting problem rather than a device failure. */
  function infraError(message) {
    var err = new Error(message);
    err.certkitInfra = true;
    return err;
  }

  /** Downloads a URL as bytes. Does not use the cache, so tests can measure it. */
  function download(url, headers) {
    return new Promise(function (resolve, reject) {
      var xhr = new XMLHttpRequest();
      xhr.open('GET', url, true);
      xhr.responseType = 'arraybuffer';
      if (headers) {
        for (var name in headers) {
          if (Object.prototype.hasOwnProperty.call(headers, name)) { xhr.setRequestHeader(name, headers[name]); }
        }
      }
      xhr.onload = function () {
        resolve({ status: xhr.status, bytes: xhr.response ? new Uint8Array(xhr.response) : new Uint8Array(0) });
      };
      xhr.onerror = function () { reject(infraError('GET ' + url + ' failed with a network error')); };
      xhr.send();
    });
  }

  /** Downloads a clip from the manifest once and reuses it afterwards. */
  function fetchClip(ctx, clipId) {
    var clip = ctx.media.clips[clipId];
    if (!clip) { return Promise.reject(infraError('Unknown clip ' + clipId)); }
    if (byteCache[clipId]) { return Promise.resolve(byteCache[clipId]); }
    return download(clip.url).then(function (res) {
      if (res.status !== 200 || res.bytes.length !== clip.bytes) {
        throw infraError('GET ' + clip.url + ' returned HTTP ' + res.status + ' with ' + res.bytes.length +
          ' bytes, expected ' + clip.bytes);
      }
      byteCache[clipId] = res.bytes;
      return res.bytes;
    });
  }

  function bufferedText(video) {
    var parts = [];
    try {
      for (var i = 0; i < video.buffered.length; i++) {
        parts.push(video.buffered.start(i).toFixed(2) + '-' + video.buffered.end(i).toFixed(2));
      }
    } catch (e) { /* buffered can throw once the element is torn down */ }
    return parts.length ? parts.join(' ') : 'none';
  }

  /** A muted video element attached to the stage and fed through MediaSource. */
  function Player(ctx) {
    var self = this;
    var video = document.createElement('video');
    video.muted = true;
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.preload = 'auto';
    video.width = 320;
    video.height = 180;
    if (!root.MediaSource && root.ManagedMediaSource) { video.disableRemotePlayback = true; }
    ctx.stage.appendChild(video);

    var events = [];
    var born = CertKit.now();
    var mediaSource = null;
    var objectUrl = null;
    var destroyed = false;
    var playRejection = null;

    function logEvent(e) {
      events.push(e.type + '@' + Math.round(CertKit.now() - born));
      if (events.length > 30) { events.shift(); }
    }
    for (var i = 0; i < LOGGED_EVENTS.length; i++) { video.addEventListener(LOGGED_EVENTS[i], logEvent); }

    this.video = video;

    this.open = function () {
      return new Promise(function (resolve, reject) {
        var MS = caps.mediaSourceCtor();
        if (!MS) { reject(new Error('MediaSource is not available')); return; }
        mediaSource = new MS();
        mediaSource.addEventListener('sourceopen', function onOpen() {
          mediaSource.removeEventListener('sourceopen', onOpen);
          resolve();
        });
        objectUrl = URL.createObjectURL(mediaSource);
        video.src = objectUrl;
      });
    };

    /** Adds a SourceBuffer and returns an object with append(bytes) -> Promise. */
    this.addBuffer = function (mime) {
      var sb = mediaSource.addSourceBuffer(mime);
      return {
        raw: sb,
        append: function (bytes) {
          return new Promise(function (resolve, reject) {
            function cleanup() {
              sb.removeEventListener('updateend', onDone);
              sb.removeEventListener('error', onError);
            }
            function onDone() { cleanup(); resolve(); }
            function onError() { cleanup(); reject(new Error('SourceBuffer rejected data for ' + mime)); }
            sb.addEventListener('updateend', onDone);
            sb.addEventListener('error', onError);
            try {
              sb.appendBuffer(bytes);
            } catch (e) {
              cleanup();
              reject(e);
            }
          });
        }
      };
    };

    this.end = function () {
      try {
        if (mediaSource && mediaSource.readyState === 'open') { mediaSource.endOfStream(); }
      } catch (e) { /* some engines throw if a buffer is still settling; playback still works */ }
    };

    /**
     * Starts playback. Rejects if the engine refuses to play (for example autoplay
     * is blocked). It does not wait for playback to actually begin: some engines
     * keep the play() promise pending for as long as the pipeline is stuck, and a
     * stuck pipeline has to surface as a failed test with a description, not as a
     * hung one. Tests confirm progress through currentTime instead.
     */
    this.play = function () {
      var p;
      try { p = video.play(); } catch (e) { return Promise.reject(e); }
      if (!p || typeof p.then !== 'function') { return Promise.resolve(); }
      return new Promise(function (resolve, reject) {
        var settled = false;
        var timer = setTimeout(function () {
          if (!settled) {
            settled = true;
            resolve();
          }
        }, 500);
        p.then(function () {
          if (settled) { return; }
          settled = true;
          clearTimeout(timer);
          resolve();
        }, function (e) {
          if (settled) {
            playRejection = CertKit.errorText(e);
            return;
          }
          settled = true;
          clearTimeout(timer);
          reject(e);
        });
      });
    };

    /** Resolves when check() is true. Rejects on a media error or after timeoutMs. */
    this.waitFor = function (check, timeoutMs, what) {
      return new Promise(function (resolve, reject) {
        var started = CertKit.now();
        (function poll() {
          if (destroyed) { reject(new Error(what + ': player was torn down')); return; }
          if (check()) { resolve(); return; }
          if (video.error) { reject(new Error(what + ' not reached. ' + self.describe())); return; }
          if (CertKit.now() - started > timeoutMs) {
            reject(new Error(what + ' not reached in ' + timeoutMs + ' ms. ' + self.describe()));
            return;
          }
          setTimeout(poll, 40);
        })();
      });
    };

    this.waitForTime = function (seconds, timeoutMs) {
      return self.waitFor(function () { return video.currentTime >= seconds; }, timeoutMs,
        'currentTime ' + seconds + ' s');
    };

    /** One line describing the element, for failure notes. */
    this.describe = function () {
      var text = 'currentTime=' + video.currentTime.toFixed(2) + ' readyState=' + video.readyState +
        ' buffered=' + bufferedText(video) + ' size=' + video.videoWidth + 'x' + video.videoHeight;
      if (video.error) {
        text += ' MediaError=' + video.error.code + (video.error.message ? ' (' + video.error.message + ')' : '');
      }
      if (playRejection) { text += ' play() rejected late: ' + playRejection; }
      return text + ' events=[' + events.join(' ') + ']';
    };

    this.destroy = function () {
      if (destroyed) { return; }
      destroyed = true;
      try { video.pause(); } catch (e) { /* ignore */ }
      try {
        video.removeAttribute('src');
        video.load();
      } catch (e) { /* ignore */ }
      if (objectUrl) {
        try { URL.revokeObjectURL(objectUrl); } catch (e) { /* ignore */ }
      }
      if (video.parentNode) { video.parentNode.removeChild(video); }
    };

    ctx.onCleanup(this.destroy);
  }

  /**
   * Downloads the given clips, attaches each to its own SourceBuffer, signals end
   * of stream, and resolves with the player. One clip is video only; two clips are
   * the usual separate video and audio buffers.
   */
  function load(ctx, clipIds, existingPlayer) {
    var player = existingPlayer || new Player(ctx);
    var payloads = [];
    return CertKit.sequence(clipIds, function (clipId) {
      return fetchClip(ctx, clipId).then(function (bytes) { payloads.push(bytes); });
    }).then(function () {
      return player.open();
    }).then(function () {
      // Create every SourceBuffer before appending anything. Once the first init
      // segment has been processed, engines refuse to add another buffer.
      var buffers = [];
      for (var i = 0; i < clipIds.length; i++) {
        buffers.push(player.addBuffer(ctx.media.clips[clipIds[i]].mime));
      }
      return CertKit.sequence(buffers, function (buffer, index) {
        return buffer.append(payloads[index]);
      });
    }).then(function () {
      player.end();
      return player;
    });
  }

  /**
   * Turns a rejection into a result. Harness and hosting problems are rethrown so
   * the test is reported as an error. Anything else means the device did not do
   * what was asked, which is a failed observation.
   */
  function failed(err) {
    if (err && err.certkitInfra) { throw err; }
    return { observed: false, note: CertKit.errorText(err) };
  }

  CertKit.media = {
    Player: Player,
    download: download,
    fetchClip: fetchClip,
    load: load,
    failed: failed,
    infraError: infraError
  };
})(this);
