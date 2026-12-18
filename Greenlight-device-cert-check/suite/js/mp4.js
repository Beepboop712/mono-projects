/*
 * Minimal ISO BMFF (fragmented MP4) reader.
 *
 * Used on the device to split a clip into an init segment and media fragments, and
 * in Node (tools and tests) to derive the RFC 6381 codec string from the sample entry.
 *
 * Written in ES5 with no dependencies so it loads on old TV browsers. See
 * docs/decision-log.md, "Device code is ES5 with no build step".
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CertKitMp4 = factory();
  }
})(this, function () {
  'use strict';

  var VIDEO_ENTRIES = { avc1: 1, avc3: 1, hvc1: 1, hev1: 1, av01: 1, vp09: 1, encv: 1 };
  var AUDIO_ENTRIES = { mp4a: 1, 'ec-3': 1, 'ac-3': 1, Opus: 1, enca: 1 };

  function u32(b, o) {
    return ((b[o] << 24) >>> 0) + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3];
  }

  function type4(b, o) {
    return String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);
  }

  function hex2(n) {
    var s = n.toString(16).toUpperCase();
    return s.length < 2 ? '0' + s : s;
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  /** Lists the boxes found between start and end. Does not descend into children. */
  function readBoxes(b, start, end) {
    var boxes = [];
    var o = start;
    while (o + 8 <= end) {
      var size = u32(b, o);
      var header = 8;
      if (size === 1) {
        if (o + 16 > end) { throw new Error('truncated 64-bit box header at ' + o); }
        if (u32(b, o + 8) !== 0) { throw new Error('box larger than 4 GiB is not supported'); }
        size = u32(b, o + 12);
        header = 16;
      } else if (size === 0) {
        size = end - o;
      }
      if (size < header || o + size > end) {
        throw new Error('invalid box size ' + size + ' at offset ' + o);
      }
      boxes.push({ type: type4(b, o + 4), start: o, size: size, header: header });
      o += size;
    }
    return boxes;
  }

  function childOf(b, parent, type, payloadSkip) {
    var kids = readBoxes(b, parent.start + parent.header + (payloadSkip || 0), parent.start + parent.size);
    for (var i = 0; i < kids.length; i++) {
      if (kids[i].type === type) { return kids[i]; }
    }
    return null;
  }

  /**
   * Splits a fragmented MP4 into its init segment (everything up to the end of moov)
   * and its media fragments (each moof plus the mdat that follows it).
   */
  function split(b) {
    var boxes = readBoxes(b, 0, b.length);
    var initEnd = -1;
    var i;
    for (i = 0; i < boxes.length; i++) {
      if (boxes[i].type === 'moov') { initEnd = boxes[i].start + boxes[i].size; break; }
    }
    if (initEnd < 0) { throw new Error('no moov box found: not an MP4 init segment'); }

    var fragments = [];
    var fragStart = -1;
    for (i = 0; i < boxes.length; i++) {
      var box = boxes[i];
      if (box.start < initEnd) { continue; }
      if (box.type === 'mdat') {
        if (fragStart < 0) { continue; }
        fragments.push(b.subarray(fragStart, box.start + box.size));
        fragStart = -1;
      } else if (box.type === 'moof' || box.type === 'styp' || box.type === 'sidx' ||
                 box.type === 'prft' || box.type === 'emsg') {
        if (fragStart < 0) { fragStart = box.start; }
      }
    }
    return { init: b.subarray(0, initEnd), fragments: fragments };
  }

  /** Returns the first sample entry of the first track, with its child boxes. */
  function firstSampleEntry(b) {
    var top = readBoxes(b, 0, b.length);
    var moov = null;
    for (var i = 0; i < top.length; i++) {
      if (top[i].type === 'moov') { moov = top[i]; break; }
    }
    if (!moov) { throw new Error('no moov box'); }
    var trak = childOf(b, moov, 'trak');
    var mdia = trak && childOf(b, trak, 'mdia');
    var minf = mdia && childOf(b, mdia, 'minf');
    var stbl = minf && childOf(b, minf, 'stbl');
    var stsd = stbl && childOf(b, stbl, 'stsd');
    if (!stsd) { throw new Error('no stsd box'); }
    // stsd is a full box: 4 bytes version and flags, 4 bytes entry count.
    var entries = readBoxes(b, stsd.start + stsd.header + 8, stsd.start + stsd.size);
    if (!entries.length) { throw new Error('stsd has no sample entries'); }
    var entry = entries[0];
    var skip;
    if (VIDEO_ENTRIES[entry.type]) {
      skip = 78; // VisualSampleEntry fields that precede the child boxes
    } else if (AUDIO_ENTRIES[entry.type]) {
      skip = 28; // AudioSampleEntry (version 0) fields that precede the child boxes
    } else {
      throw new Error('unsupported sample entry type: ' + entry.type);
    }
    var kids = readBoxes(b, entry.start + entry.header + skip, entry.start + entry.size);
    var byType = {};
    for (var k = 0; k < kids.length; k++) { byType[kids[k].type] = kids[k]; }
    return { entry: entry, children: byType, isVideo: !!VIDEO_ENTRIES[entry.type] };
  }

  function reverseBits32(n) {
    var out = 0;
    for (var i = 0; i < 32; i++) {
      out = (out * 2) + (n % 2);
      n = Math.floor(n / 2);
    }
    return out;
  }

  function avcString(b, box) {
    var p = box.start + box.header;
    return 'avc1.' + hex2(b[p + 1]) + hex2(b[p + 2]) + hex2(b[p + 3]);
  }

  function hevcString(b, box, fourcc) {
    var p = box.start + box.header;
    var space = (b[p + 1] >> 6) & 3;
    var tier = (b[p + 1] >> 5) & 1;
    var profile = b[p + 1] & 31;
    var compat = reverseBits32(u32(b, p + 2));
    var level = b[p + 12];
    var constraints = [];
    var last = -1;
    var i;
    for (i = 0; i < 6; i++) {
      constraints.push(b[p + 6 + i]);
      if (b[p + 6 + i] !== 0) { last = i; }
    }
    var out = fourcc + '.' + ['', 'A', 'B', 'C'][space] + profile + '.' +
      compat.toString(16).toUpperCase() + '.' + (tier ? 'H' : 'L') + level;
    for (i = 0; i <= last; i++) {
      out += '.' + constraints[i].toString(16).toUpperCase();
    }
    return out;
  }

  function av1String(b, box) {
    var p = box.start + box.header;
    var profile = (b[p + 1] >> 5) & 7;
    var level = b[p + 1] & 31;
    var tier = (b[p + 2] >> 7) & 1;
    var high = (b[p + 2] >> 6) & 1;
    var twelve = (b[p + 2] >> 5) & 1;
    var depth = high ? (twelve ? 12 : 10) : 8;
    return 'av01.' + profile + '.' + pad2(level) + (tier ? 'H' : 'M') + '.' + pad2(depth);
  }

  /** Reads the MPEG-4 audio object type out of an esds box (2 means AAC-LC). */
  function mp4aString(b, box) {
    var p = box.start + box.header + 4; // skip version and flags
    var end = box.start + box.size;

    function readDescriptor(o) {
      var tag = b[o++];
      var len = 0;
      for (var i = 0; i < 4; i++) {
        var c = b[o++];
        len = (len << 7) | (c & 0x7f);
        if (!(c & 0x80)) { break; }
      }
      return { tag: tag, start: o, len: len };
    }

    var es = readDescriptor(p);
    if (es.tag !== 0x03) { throw new Error('esds: expected ES_Descriptor'); }
    var o = es.start + 2; // ES_ID
    var flags = b[o++];
    if (flags & 0x80) { o += 2; }                  // dependsOn_ES_ID
    if (flags & 0x40) { o += 1 + b[o]; }           // URL string
    if (flags & 0x20) { o += 2; }                  // OCR_ES_Id
    var dc = readDescriptor(o);
    if (dc.tag !== 0x04) { throw new Error('esds: expected DecoderConfigDescriptor'); }
    var oti = b[dc.start];
    var dsi = readDescriptor(dc.start + 13);
    if (dsi.tag !== 0x05 || dsi.start >= end) { return 'mp4a.' + hex2(oti).toLowerCase(); }
    var aot = b[dsi.start] >> 3;
    if (aot === 31) { aot = 32 + (((b[dsi.start] & 7) << 3) | (b[dsi.start + 1] >> 5)); }
    return 'mp4a.' + hex2(oti).toLowerCase() + '.' + aot;
  }

  /**
   * Derives the RFC 6381 codecs string for the first track of an MP4, for example
   * "avc1.64001E". Encrypted entries (encv, enca) resolve to their original format.
   */
  function codecString(b) {
    var se = firstSampleEntry(b);
    var c = se.children;
    var type = se.entry.type;
    if (type === 'encv' || type === 'enca') {
      var sinf = c.sinf;
      var frma = sinf && childOf(b, sinf, 'frma');
      if (!frma) { throw new Error('encrypted sample entry without sinf/frma'); }
      type = type4(b, frma.start + frma.header);
    }
    if (type === 'avc1' || type === 'avc3') { return avcString(b, c.avcC); }
    if (type === 'hvc1' || type === 'hev1') { return hevcString(b, c.hvcC, type); }
    if (type === 'av01') { return av1String(b, c.av1C); }
    if (type === 'mp4a') { return mp4aString(b, c.esds); }
    if (type === 'ec-3' || type === 'ac-3') { return type; }
    if (type === 'Opus') { return 'opus'; }
    throw new Error('no codec string rule for sample entry ' + type);
  }

  /** True when the first track's sample entry is an encrypted one (encv or enca). */
  function isEncrypted(b) {
    var t = firstSampleEntry(b).entry.type;
    return t === 'encv' || t === 'enca';
  }

  return {
    readBoxes: readBoxes,
    split: split,
    codecString: codecString,
    isEncrypted: isEncrypted,
    firstSampleEntry: firstSampleEntry
  };
});
