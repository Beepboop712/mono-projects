/* Platform and network tests. */
(function (root) {
  'use strict';

  var CertKit = root.CertKit;
  var media = CertKit.media;

  CertKit.define('PLAT-001', function () {
    var missing = [];
    if (typeof Promise !== 'function') { missing.push('Promise'); }
    if (typeof JSON !== 'object' || typeof JSON.parse !== 'function') { missing.push('JSON'); }
    if (typeof ArrayBuffer === 'undefined' || typeof Uint8Array === 'undefined') { missing.push('typed arrays'); }
    if (typeof XMLHttpRequest === 'undefined') { missing.push('XMLHttpRequest'); }
    return {
      observed: missing.length === 0,
      note: missing.length ? 'Missing: ' + missing.join(', ') + '.' : ''
    };
  });

  CertKit.define('PLAT-002', function () {
    if (!root.performance || typeof root.performance.now !== 'function') {
      return { observed: false, note: 'performance.now() is not available.' };
    }
    var previous = root.performance.now();
    var distinct = 1;
    for (var i = 0; i < 2000; i++) {
      var t = root.performance.now();
      if (t < previous) {
        return { observed: false, note: 'performance.now() went backwards (' + previous + ' then ' + t + ').' };
      }
      if (t > previous) { distinct += 1; }
      previous = t;
    }
    return { observed: true, details: { samples: 2000, distinctValues: distinct } };
  });

  CertKit.define('PLAT-003', function () {
    var key = 'certkit.probe';
    var value = 'v' + new Date().getTime();
    try {
      root.localStorage.setItem(key, value);
      var back = root.localStorage.getItem(key);
      root.localStorage.removeItem(key);
      return {
        observed: back === value,
        note: back === value ? '' : 'localStorage returned a different value than was written.'
      };
    } catch (e) {
      return { observed: false, note: 'localStorage is not usable: ' + CertKit.errorText(e) };
    }
  });

  CertKit.define('PLAT-004', function () {
    var scr = root.screen || {};
    var dpr = root.devicePixelRatio || 1;
    var width = scr.width || 0;
    var height = scr.height || 0;
    return {
      // The short side, so a portrait panel is judged the same way as a landscape one.
      value: Math.round(Math.min(width, height) * dpr),
      note: 'Reports ' + width + 'x' + height + ' at devicePixelRatio ' + dpr + '.',
      details: { width: width, height: height, devicePixelRatio: dpr }
    };
  });

  CertKit.define('PLAT-005', function () {
    var memory = root.navigator && root.navigator.deviceMemory;
    if (typeof memory !== 'number') {
      return { status: 'na', note: 'navigator.deviceMemory is not exposed by this runtime.' };
    }
    return { value: memory };
  });

  CertKit.define('NET-001', function (ctx) {
    var clip = ctx.media.clips.h264_180p;
    var started = CertKit.now();
    return media.download(clip.url).then(function (res) {
      var ok = res.status === 200 && res.bytes.length === clip.bytes;
      return {
        observed: ok,
        note: ok ? '' : 'HTTP ' + res.status + ' with ' + res.bytes.length + ' bytes, expected ' + clip.bytes + '.',
        details: { bytes: res.bytes.length, ms: Math.round(CertKit.now() - started) }
      };
    });
  });

  CertKit.define('NET-002', function (ctx) {
    var clip = ctx.media.clips.h264_180p;
    return media.download(clip.url, { Range: 'bytes=0-1023' }).then(function (res) {
      var ok = res.status === 206 && res.bytes.length === 1024;
      return {
        observed: ok,
        note: ok ? '' : 'Asked for bytes 0-1023 and got HTTP ' + res.status + ' with ' + res.bytes.length + ' bytes.'
      };
    });
  });
})(this);
