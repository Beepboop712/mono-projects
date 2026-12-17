import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { test } from 'node:test';
import { SUITE_DIR } from '../src/kit.mjs';

const require = createRequire(import.meta.url);
const mp4 = require('../suite/js/mp4.js');
const manifest = require('../suite/media/manifest.js');

function load(clipId) {
  return new Uint8Array(readFileSync(join(SUITE_DIR, manifest.clips[clipId].url)));
}

test('the manifest describes the files that are actually on disk', () => {
  for (const [id, clip] of Object.entries(manifest.clips)) {
    assert.equal(load(id).length, clip.bytes, `${id} size`);
    assert.match(clip.mime, /^(video|audio)\/(mp4|webm); codecs="[^"]+"$/);
  }
});

test('codec strings are derived from the sample entry of each MP4 clip', () => {
  const expected = {
    h264_360p: /^avc1\.64001E$/,          // High profile, level 3.0
    h264_180p: /^avc1\.64000D$/,          // High profile, level 1.3
    aac_lc: /^mp4a\.40\.2$/,              // AAC-LC
    av1_360p: /^av01\.0\.\d\dM\.08$/,     // Main profile, main tier, 8 bit
    hevc_360p: /^hvc1\.1\.6\.L\d+\.[0-9A-F]+$/ // Main profile
  };
  for (const [id, pattern] of Object.entries(expected)) {
    assert.match(mp4.codecString(load(id)), pattern, id);
    assert.equal(mp4.codecString(load(id)), manifest.clips[id].codecs, `${id} matches the manifest`);
  }
});

test('an encrypted clip resolves to its original codec', () => {
  const bytes = load('h264_360p_cenc');
  assert.equal(mp4.isEncrypted(bytes), true);
  assert.equal(mp4.isEncrypted(load('h264_360p')), false);
  assert.equal(mp4.codecString(bytes), 'avc1.64001E');
  assert.equal(manifest.clips.h264_360p_cenc.encryption.scheme, 'cenc');
});

test('split returns the init segment and six one-second fragments that cover the file', () => {
  for (const id of ['h264_360p', 'h264_180p', 'av1_360p', 'hevc_360p', 'h264_360p_cenc']) {
    const bytes = load(id);
    const parts = mp4.split(bytes);
    assert.equal(parts.fragments.length, 6, id);
    assert.equal(String.fromCharCode(...parts.init.subarray(4, 8)), 'ftyp', `${id} init starts with ftyp`);
    for (const fragment of parts.fragments) {
      assert.equal(String.fromCharCode(...fragment.subarray(4, 8)), 'moof', `${id} fragment starts with moof`);
    }
    const total = parts.init.length + parts.fragments.reduce((sum, f) => sum + f.length, 0);
    assert.equal(total, bytes.length, `${id} parts add up to the whole file`);
  }
});

test('the two H.264 renditions are fragment-aligned, so a switch lands on a keyframe', () => {
  assert.equal(mp4.split(load('h264_180p')).fragments.length, mp4.split(load('h264_360p')).fragments.length);
});

test('malformed input is rejected with a clear error', () => {
  assert.throws(() => mp4.split(new Uint8Array([0, 0, 0, 8, 0x66, 0x72, 0x65, 0x65])), /no moov box/);
  assert.throws(() => mp4.readBoxes(new Uint8Array([0, 0, 0, 99, 0x6d, 0x6f, 0x6f, 0x76]), 0, 8), /invalid box size/);
  assert.throws(() => mp4.readBoxes(new Uint8Array([0, 0, 0, 4, 0x6d, 0x6f, 0x6f, 0x76]), 0, 8), /invalid box size/);
});
