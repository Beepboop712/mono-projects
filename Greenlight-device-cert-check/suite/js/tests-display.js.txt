/* Display and HDR tests. */
(function (root) {
  'use strict';

  var CertKit = root.CertKit;
  var caps = CertKit.caps;

  CertKit.define('HDR-001', function (ctx) {
    var hdr = ctx.caps.display ? ctx.caps.display.hdr : null;
    if (hdr === null) {
      return { observed: false, note: 'This runtime does not recognise the dynamic-range media query.' };
    }
    return { observed: hdr, note: hdr ? '' : 'The display reports standard dynamic range.' };
  });

  CertKit.define('HDR-002', function (ctx) {
    var decoding = ctx.caps.decoding;
    if (!decoding || !decoding.api) {
      return { observed: false, note: 'navigator.mediaCapabilities.decodingInfo() is not available.' };
    }
    var supported = [];
    var ids = ['hevc-2160p-hdr10', 'av1-2160p-hdr10'];
    for (var i = 0; i < ids.length; i++) {
      var entry = decoding.configs[ids[i]];
      if (entry && entry.supported) { supported.push(entry.label); }
    }
    return {
      observed: supported.length > 0,
      note: supported.length ? 'Supported: ' + supported.join(', ') + '.'
        : 'Neither HEVC Main10 nor AV1 10-bit is reported as supported with PQ and Rec. 2020.'
    };
  });

  CertKit.define('HDR-003', function (ctx) {
    var gamut = ctx.caps.display ? ctx.caps.display.gamut : null;
    var wide = gamut === 'p3' || gamut === 'rec2020';
    return {
      observed: wide,
      note: wide ? 'Reports ' + gamut + '.'
        : (gamut ? 'Reports ' + gamut + '.' : 'This runtime does not recognise the color-gamut media query.')
    };
  });

  CertKit.define('HDR-004', function () {
    var types = ['dvh1.05.06', 'dvhe.05.06', 'dvh1.08.06', 'dvhe.08.06'];
    for (var i = 0; i < types.length; i++) {
      if (caps.isTypeSupported('video/mp4; codecs="' + types[i] + '"')) {
        return { observed: true, note: 'Declares ' + types[i] + '.' };
      }
    }
    return { observed: false, note: 'Dolby Vision profiles 5 and 8 are not declared.' };
  });
})(this);
