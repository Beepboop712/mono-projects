#!/usr/bin/env bash
# Regenerates docs/sample-results/ and docs/img/ from real browser runs on this machine.
# Needs the Playwright browsers (npm run browsers) and Google Chrome.
#
# The results depend on the machine: which browsers are installed, their versions,
# and the display. Treat the committed samples as an example of the output, not as
# a statement about any browser.
set -uo pipefail

cd "$(dirname "$0")/.."
OUT=docs/sample-results
rm -rf "$OUT/runs" "$OUT/scorecards"

# --report-only: a NOT CERTIFIED run is an expected sample, not a script failure.
node bin/certkit.mjs run -b chromium -b chrome -b firefox -b webkit -p hd-baseline -o "$OUT/runs" --report-only
node bin/certkit.mjs run -b chrome -b webkit -p uhd-hdr-premium --screen 3840x2160 -o "$OUT/runs" --report-only
node bin/certkit.mjs run -b chromium -b firefox -p hd-baseline --repeat 5 -o "$OUT/runs" --report-only

# Keep the result files (certkit stats reads them). Scorecards get stable names below.
rm -f "$OUT"/runs/*.html
node tools/make-sample-scorecards.mjs
node bin/certkit.mjs stats --dir "$OUT/runs" > "$OUT/stats.txt"
node tools/make-screenshots.mjs
cat "$OUT/stats.txt"
