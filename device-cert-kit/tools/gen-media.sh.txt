#!/usr/bin/env bash
# Regenerates the test clips in suite/media/ from ffmpeg's built-in test pattern.
# Every clip is 6 seconds, 30 fps, one keyframe per second, no B-frames, so that
# fragments are exactly 1 second long and start at presentation time 0.
#
# Requires an ffmpeg build with libx264, libx265, libvpx-vp9, libsvtav1 and aac.
# The clips are committed, so you only need this if you change the encode settings.
set -euo pipefail

cd "$(dirname "$0")/.."
OUT=suite/media
mkdir -p "$OUT"

FF="ffmpeg -y -hide_banner -loglevel error"
SRC360='testsrc2=size=640x360:rate=30'
SRC180='testsrc2=size=320x180:rate=30'
DUR=6
FRAG='+frag_keyframe+empty_moov+default_base_moof+skip_trailer'
EXACT='-fflags +bitexact -flags:v +bitexact'

# ClearKey test key. This is a public test value, not a secret: ClearKey keys are
# delivered in the clear by design and exist to test the EME pipeline end to end.
KID=a7e61c373e219033c21091fa607bf3b8
KEY=0123456789abcdef0123456789abcdef

echo "h264_360p.mp4"
$FF -f lavfi -i "$SRC360" -t $DUR \
  -c:v libx264 -profile:v high -level:v 3.0 -pix_fmt yuv420p -preset slow \
  -bf 0 -g 30 -keyint_min 30 -sc_threshold 0 -b:v 220k -maxrate 260k -bufsize 440k \
  $EXACT -movflags $FRAG "$OUT/h264_360p.mp4"

echo "h264_180p.mp4"
$FF -f lavfi -i "$SRC180" -t $DUR \
  -c:v libx264 -profile:v high -level:v 1.3 -pix_fmt yuv420p -preset slow \
  -bf 0 -g 30 -keyint_min 30 -sc_threshold 0 -b:v 90k -maxrate 110k -bufsize 180k \
  $EXACT -movflags $FRAG "$OUT/h264_180p.mp4"

echo "aac_lc.mp4"
$FF -f lavfi -i "sine=frequency=440:sample_rate=48000:duration=$DUR" \
  -c:a aac -b:a 64k -ac 2 \
  -fflags +bitexact -flags:a +bitexact \
  -movflags +empty_moov+default_base_moof+skip_trailer -frag_duration 1000000 "$OUT/aac_lc.mp4"

echo "vp9_360p.webm"
$FF -f lavfi -i "$SRC360" -t $DUR \
  -c:v libvpx-vp9 -pix_fmt yuv420p -b:v 200k -g 30 -keyint_min 30 \
  -deadline good -cpu-used 2 -row-mt 1 -level 2.1 \
  $EXACT -cluster_time_limit 1000 -f webm "$OUT/vp9_360p.webm"

echo "av1_360p.mp4"
$FF -f lavfi -i "$SRC360" -t $DUR \
  -c:v libsvtav1 -pix_fmt yuv420p -preset 8 -b:v 200k -g 30 \
  -svtav1-params "keyint=30:scd=0" \
  $EXACT -movflags $FRAG "$OUT/av1_360p.mp4" 2>/dev/null

echo "hevc_360p.mp4"
$FF -f lavfi -i "$SRC360" -t $DUR \
  -c:v libx265 -pix_fmt yuv420p -preset medium -b:v 180k -tag:v hvc1 \
  -x265-params "keyint=30:min-keyint=30:scenecut=0:bframes=0:log-level=error" \
  $EXACT -movflags $FRAG "$OUT/hevc_360p.mp4"

echo "h264_360p_cenc.mp4 (ClearKey, AES-CTR)"
$FF -i "$OUT/h264_360p.mp4" -c copy \
  -encryption_scheme cenc-aes-ctr -encryption_key $KEY -encryption_kid $KID \
  $EXACT -movflags $FRAG "$OUT/h264_360p_cenc.mp4"

echo "manifest"
node tools/build-manifest.mjs

ls -l "$OUT"
