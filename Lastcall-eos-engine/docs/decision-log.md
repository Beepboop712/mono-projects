# Decision log

The decisions and dead ends from building version 0.1, in the order they came up. Figures quoted here come
from runs made during the build, with seed 7 unless another seed is named.

## 1. A static dashboard file, not a hosted app

- **Decision:** The dashboard is one self-contained HTML file, `docs/index.html`, committed to the repo.
- **Why:** A reviewer can open it from a checkout or from GitHub Pages without installing anything, and there
  is no server to keep alive.
- **Trade-off:** No ad hoc filtering beyond the weighting switch. The file has to be regenerated and committed
  when the data or the code changes. A test compares the committed file with a fresh run.

## 2. Metrics in SQL, scoring in Python

- **Decision:** Every metric is a numbered SQL file run by DuckDB. Python handles scoring, guardrails and text.
- **Why:** Metric definitions are what analysts argue about, and SQL is where they can read and challenge them.
  Scoring needs branching and sentence building, which SQL does badly.
- **Trade-off:** Two languages, with a set of tables as the hand-off between them.

## 3. A stratified session sample with weights

- **Decision:** Every model gets 3,000 sampled sessions, plus a share of 70,000 more in proportion to its
  active devices. Each row carries the number of real sessions it stands for.
- **Why:** A purely proportional sample of the same size would give the smallest model about 65 sessions, too
  few for a crash rate anyone should act on.
- **Trade-off:** Every fleet and group figure has to be weighted, and the weighted percentile is written out by
  hand in SQL.

## 4. Exact arithmetic so the outputs can be committed

- **Decision:** Ratio and watch-time columns are `DECIMAL`, weights are integers, DuckDB runs on one thread, and
  the generator builds its own distributions on top of `random()`.
- **Why:** The committed dashboard and memo must match a fresh run byte for byte, or the freshness test cannot
  exist.
- **Trade-off:** Slower than it needs to be on larger data, and a small sampler to maintain. Matching output on
  another operating system was expected and then checked: a fresh run in Linux containers produced the same
  bytes as the committed files, on x86-64 with Python 3.11 to 3.13 and on ARM with Python 3.13.

## 5. Four conditions before a firmware version is called a regression

- **Decision:** A version is flagged only with enough sessions on both sides, a gap of at least 2 points, a
  ratio of at least 3, and a z statistic of at least 4.
- **Why:** A ratio-only rule was rejected before any code was written. With about 300 sessions on a firmware
  slice and a crash rate near 1%, a threefold ratio turns up by chance.
- **Evidence:** In runs with seeds 7, 1, 2, 3, 11 and 42 the rule flagged the planted model and no other.
- **Trade-off:** It misses small or slow regressions, and anything that hits every firmware version at once.

## 6. Tier thresholds at 60 and 40

- **Decision:** Recommend at 60 or above, Watch at 40 or above.
- **Why:** A first estimate, worked by hand before the pipeline ran, used 65 and 45. At 65 no believable
  support-hours figure put a high-reach model over the line under the Balanced weighting, so the reach
  guardrail would never have been seen doing its job in the default view.
- **Trade-off:** The thresholds were set on synthetic data to make a mechanism visible. They say nothing about
  where a real threshold belongs.

## 7. The synthetic catalog was retuned after the first full run

- **Decision:** Three mid-age models were given larger active bases: Brightwell Hub HD from 190,000 to 230,000,
  Corvane Stick 2 from 110,000 to 150,000, and Arvello A2 from 75,000 to 140,000.
- **Why:** The first run produced 11 robust recommendations and 1 sensitive one. The sensitivity view had almost
  nothing to show.
- **Trade-off:** The data is shaped to exercise the feature. The engine code did not change, and the tests
  check the planted patterns under three seeds.

## 8. Reach and commitment flags only where the guardrail binds

- **Decision:** "Protected by reach" and "Blocked by commitment" appear only when the score alone would have
  recommended the model. "Fix first" always appears.
- **Why:** 32 of the 50 models hold 1% or more of active devices. Flagging all of them would bury the few cases
  where the guardrail changed an outcome.
- **Trade-off:** A protected model that scores below the threshold shows no flag, so the ranking alone does not
  say it is protected.

## 9. A naive tier is kept next to the final tier

- **Decision:** Each row records what a score with every session counted and no guardrails would have said.
- **Why:** "What did the guardrails change" is the first thing a reviewer asks. Under Balanced the answer is
  three models, one per guardrail.
- **Trade-off:** One more field to explain.

## 10. The reach guardrail counts viewing hours as well as devices

- **Decision:** A model is protected at 1% of active devices or 1% of viewing hours.
- **Why:** A model with fewer devices but heavy use is still a large amount of member time.
- **Trade-off:** Two set-top boxes sit under 1% of devices and over 1% of viewing hours. Both score Keep, so the
  rule changed no outcome in this data and is untested by a binding case.

## 11. All formatting in Python, no scoring in the page

- **Decision:** The page receives display strings. Switching the weighting swaps between four precomputed
  results.
- **Why:** One implementation of the score and one of the number formats, so the memo and the dashboard cannot
  disagree.
- **Trade-off:** Weights cannot be dragged in the browser. A fifth weighting means a code change and a rerun.

## 12. One hue for the whole dashboard

- **Decision:** Tiers and factor strength use steps of one blue. Keep is gray. Flagged models get a diamond
  marker and a text label.
- **Why:** Tier is ordered, and one hue with lightness steps shows the order. Six factor colors next to tier
  colors would have needed two legends.
- **Dead end:** The first Watch color, a light blue, sat too close to the Keep gray: 13.2 on the palette
  validator's normal-vision distance, against a floor of 15. A stronger blue and a lighter gray measure 19.3.
- **Trade-off:** Tier identity leans on lightness, which is why the legend, the labels and the table view carry
  it as well.

## 13. Factor breakdown as shaded cells, not a stacked bar

- **Decision:** Each factor is a cell from 0 to 100, shaded by strength, with its weight in the column header.
- **Why:** The cells do not change when the weighting changes. Only the header weights, the scores and the
  order do, which shows what a weighting is.
- **Trade-off:** A cell shows factor strength, not the points it adds to the score. The points are in the
  tooltip.

## 14. The ranking table did not fit

- **Dead end:** The first layout measured 1,246 px wide inside a 1,159 px card at a 1,280 px viewport, so the
  main table scrolled sideways on a desktop.
- **Decision:** Share moved into the active devices cell, factor headers became one word each, and the line
  under the model name lost the OS family.
- **Trade-off:** Factor headers are abbreviations. The full names are in the weighting note and the tooltips.

## 15. Scatter labels that collide are dropped

- **Dead end:** The first placement rule tried four positions and fell back to the first, which overlapped
  another label on a narrow plot.
- **Decision:** Ten positions are tried. A label with no free spot is not drawn. Under 520 px wide the label is
  the model name only.
- **Trade-off:** On a narrow screen the flag text is in the tooltip and the lists, not on the plot.

## 16. Three rendering defects found by looking at the page

- **Dead end:** The crosshair and the hover ring were parked at negative coordinates when idle. With overflow
  visible they showed up as a stray dot beside the weekly chart.
- **Dead end:** The dashed fleet line ran through the value labels of bars that ended near it.
- **Dead end:** The reach guardrail line showed between the letters of scatter labels that crossed it. An
  outline in the surface color around the text did not hide it. Moving those labels clear of the line did, but
  it put them too far from their own points to tell which label belonged to which.
- **Decision:** Idle markers are hidden with the visibility attribute. Bar value labels and scatter labels sit
  on a patch of surface color above the line.
- **Trade-off:** A dashed line is interrupted where a label sits.

## 17. The memo was shortened, and is still longer than one page

- **Decision:** The weights table and the guardrail definitions moved to `docs/methodology.md`.
- **Why:** The memo is for a decision maker. Reference material was pushing the recommendation down the page.
- **Trade-off:** The memo is not fully self-contained. With nine sections it is still about 110 lines of
  Markdown, which is longer than one page.

## 18. Small choices forced by the repo's own rules

- **Decision:** The page font is `system-ui, sans-serif`. An earlier stack named vendor system fonts, which the
  vendor-neutral test rejects.
- **Decision:** The SVG namespace is read from a parsed element, because the self-contained test forbids any
  URL in the file and the namespace is written as one.
- **Decision:** DuckDB is pinned to one patch series, and the license field uses the plain string form after
  the build tool warned that the table form is deprecated.
- **Trade-off:** Browsers without `system-ui` fall back to their default sans-serif.

## 19. The README screenshot is a static image

- **Decision:** `docs/dashboard.png` is a screenshot of the committed dashboard, taken with a headless browser
  at 1,280 px wide in the light theme.
- **Why:** A reviewer skimming the README sees the output without opening a file.
- **Trade-off:** The pipeline does not regenerate it and no test covers it, so it has to be retaken by hand
  when the dashboard changes.
