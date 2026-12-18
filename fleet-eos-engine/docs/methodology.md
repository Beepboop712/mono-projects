# Methodology

All data in this repo is synthetic. Device, maker, operating system and chipset names are fictional.

This page defines every metric, scale, threshold and guardrail the engine uses. Each number below is set in
`src/fleet_eos/config.py`. A test (`tests/test_docs.py`) fails if this page and the config drift apart.

## 1. Data

The generator (`src/fleet_eos/generate.py`) writes six tables to `out/data/`.

| Table | One row per | Main columns |
| --- | --- | --- |
| `devices` | device model (50) | maker, device type, launch year, chipset, RAM, OS, highest SDK the model can run, codec and HDR flags, DRM level, date of last maker firmware |
| `fleet_weekly` | model and week (26 weeks) | active devices, viewing hours |
| `sessions` | sampled session (about 220,000) | date, model, firmware version, SDK version, startup time, crashed, playback error, rebuffer ratio, watch minutes, weight |
| `support_costs` | model | engineering hours per quarter, certification lab hours per release, open defects, platform features the model cannot run |
| `commitments` | partner commitment | model, partner, support-through date |
| `platform_features` | platform feature (8) | minimum SDK, minimum RAM, other requirements |

### Sampling and weights

Sessions are a stratified sample. Every model gets 3,000 sampled sessions, and 70,000 more are shared out in
proportion to active devices. Small models are oversampled on purpose so their rates are stable.

Each sampled session carries a `weight`: the number of real sessions it stands for. Within one model every
session has the same weight, so per-model rates need no weighting. Fleet and group figures mix models with
different sampling rates, so they are always weighted.

### Planted patterns

The synthetic data contains six patterns placed there on purpose, so the analysis has something to find:

1. Old low-memory models on the oldest SDK start slowly and crash more.
2. Eight low-reach, high-cost old models are clear end-of-support candidates.
3. Two old models still have large active bases. They look bad on reliability and must be protected.
4. One old set-top box is under a partner commitment that runs past the review date.
5. One 2019 model has a crash problem that sits in a single firmware version. It must be flagged "Fix first".
6. One chipset family has a visibly higher playback failure rate.

The planted labels are written to `out/data/planted_patterns.json` and read only by the tests. The SQL and the
scoring code never see them. `tests/test_pipeline.py` checks that the engine rediscovers all six from the
telemetry tables alone, for three different seeds.

## 2. Metrics

| Metric | Definition | Where |
| --- | --- | --- |
| Crash-free session rate | 1 minus crashed sessions divided by sessions | `sql/01_model_health.sql` |
| Crash rate | crashed sessions divided by sessions | derived |
| Playback failure rate | sessions with a playback error divided by sessions | `sql/01_model_health.sql` |
| Startup time p50, p95 | 50th and 95th percentile of startup time in milliseconds | `sql/01_model_health.sql` |
| Rebuffer ratio | watch-time-weighted mean of the per-session rebuffer ratio | `sql/01_model_health.sql` |
| Active devices | active devices in the latest week | `sql/05_fleet_reach.sql` |
| Share of active devices | a model's active devices divided by the fleet total, latest week | `sql/05_fleet_reach.sql` |
| Share of viewing hours | a model's viewing hours divided by the fleet total, latest four weeks | `sql/05_fleet_reach.sql` |
| 26-week trend | average active devices in the last four weeks divided by the first four weeks, minus 1 | `sql/05_fleet_reach.sql` |
| Support hours per quarter | engineering hours per quarter plus certification lab hours per release times 2 releases per quarter | `sql/06_support_cost.sql` |
| Support hours per 1,000 devices | support hours per quarter divided by active devices in thousands | `sql/06_support_cost.sql` |
| Years since firmware | days from the last maker firmware update to the review date, divided by 365.25 | `sql/10_model_summary.sql` |
| Capability drag | platform features the model cannot run divided by all platform features | `support_costs`, `platform_features` |
| Structural metrics | crash-free rate, playback failure rate and startup p95 with a flagged regression firmware left out | `sql/04_structural_health.sql` |

Fleet, OS family, chipset vendor, chipset family and device type figures (`sql/07_group_health.sql`,
`sql/08_fleet_kpis.sql`) use the session weights. A weighted percentile is the smallest startup time at which
the cumulative weight reaches the percentile.

## 3. Fixable regressions

A crash problem confined to one firmware version is a software defect, not a reason to retire hardware.
`sql/03_regressions.sql` compares each firmware version of a model with the rest of that model's sessions and
flags it only when all four conditions hold:

1. Both sides have at least 300 sampled sessions.
2. Its crash rate is at least 2 percentage points above the rest.
3. Its crash rate is at least 3 times the rest.
4. A two-proportion z statistic of at least 4.

The four conditions together keep sampling noise on a small firmware slice from raising a flag. A flagged model
is scored on its structural metrics and carries the "Fix first" flag.

What this does not catch: a regression shipped in the app or the SDK that hits every firmware version, and a
slow decline with no step change.

## 4. Score

Six factors, each scaled to 0 to 1, where 1 is the strongest case for ending support.

| Factor | Input | Scores 0 at | Scores 1 at | Scale |
| --- | --- | --- | --- | --- |
| Low reach | share of active devices | 3% or more | 0.05% or less | logarithmic |
| Declining use | 26-week trend | flat or growing | -40% or worse | linear |
| Reliability gap | structural crash rate, startup p95 and playback failure rate against the fleet | at or better than the fleet | see below | linear |
| Support cost | support hours per 1,000 devices per quarter | 0.1 or less | 10 or more | logarithmic |
| Security exposure | years since firmware, DRM level | fresh firmware and hardware DRM | see below | linear |
| Capability drag | blocked platform features | none blocked | all blocked | linear |

Reliability gap is 0.5 times the crash gap, plus 0.3 times the startup gap, plus 0.2 times the playback gap.
Each gap is the amount by which the model is worse than the fleet-wide figure, divided by a full-scale value
and capped at 1: 3 percentage points of crash rate, 8 seconds of startup p95, 2 percentage points of playback
failure rate. Being better than the fleet scores 0, not a bonus.

Security exposure is 0.7 times the firmware staleness (years since firmware divided by 5, capped at 1), plus 0.3
if the model has software-only DRM.

The score is 100 times the weighted sum of the factors, rounded to one decimal. Tiers are assigned on the
rounded score:

| Tier | Score |
| --- | --- |
| Recommend end of support | 60 or above |
| Watch | 40 or above |
| Keep | below 40 |

## 5. Guardrails

Guardrails override the score. A guardrail can only move a model from Recommend to Watch. It never raises a
tier.

| Guardrail | Applies when | Flag shown |
| --- | --- | --- |
| Fix first | a fixable regression was detected (section 3) | always, at any tier |
| Partner commitment | a commitment for the model runs to the review date or later | when the score alone would recommend |
| Reach | the model has 1.0% or more of active devices, or 1.0% or more of viewing hours | when the score alone would recommend |

Each scored row also keeps a "naive tier": what a score with every session counted and no guardrails would
have said. The dashboard and the memo list the models where the naive tier was Recommend and the final tier is
not. That list is the answer to "what did the guardrails change".

## 6. Scenarios and sensitivity

The same factors are scored under four sets of weights.

| Weighting | Low reach | Declining use | Reliability gap | Support cost | Security exposure | Capability drag |
| --- | --- | --- | --- | --- | --- | --- |
| Balanced | 25% | 10% | 20% | 20% | 15% | 10% |
| Member-first | 40% | 10% | 25% | 5% | 10% | 10% |
| Cost-first | 15% | 10% | 10% | 45% | 10% | 10% |
| Security-first | 15% | 5% | 10% | 10% | 45% | 15% |

- **Robust**: recommended under all four weightings.
- **Sensitive**: recommended under some of them. These are calls about what matters most, not about the data.
- **Cost check**: support hours are the least certain input. For each model recommended under Balanced, the
  engine re-scores it with half the recorded hours and reports which ones would drop off the list.

## 7. Fleet impact

For a list of models (`fleet_impact` in `src/fleet_eos/scoring.py`):

- Devices and viewing hours affected: sums over the list, as shares of the fleet.
- Support hours freed: engineering plus lab hours per quarter over the list.
- Hours freed by a freeze: the memo assumes 25% of engineering hours remain for critical fixes. That share is an
  assumption, not a measurement.
- Fleet crash-free rate after: weighted crashes and weighted sessions of the list are removed from the fleet
  totals.
- SDK generations retired: major SDK versions that no remaining model depends on.

## 8. Reproducibility

- The seed fixes everything. The generator uses only `random.Random(seed).random()` and derives its own
  distributions, because that sequence is stable across Python versions.
- The rebuffer ratio and watch-time columns are loaded as `DECIMAL`, weights are integers, and DuckDB runs
  single-threaded, so every aggregate is exact and independent of row order.
- The data window is fixed in the config (26 weeks ending 13 Dec 2026). No wall-clock time enters an output.
- `docs/index.html` and `docs/decision-memo.md` are committed. `tests/test_repo.py` regenerates both and
  compares bytes.
- The committed outputs were produced on macOS (arm64) with Python 3.13 and DuckDB 2.0.1. The math library can
  differ in the last bit between platforms, so this was checked. A fresh run in Linux containers produced the
  same bytes on x86-64 with Python 3.11, 3.12 and 3.13, and on ARM with Python 3.13.

## 9. Limits

- The data is synthetic and the patterns were planted. Finding them shows the method works on data shaped like
  this. It does not show how the method behaves on real telemetry.
- Session metrics come from a sample. With about 3,000 sampled sessions, a crash-free rate near 96% carries a
  margin of roughly plus or minus 0.7 points.
- Support hours are recorded estimates, not tracked time.
- The score does not see revenue or plan mix by device, regional or strategic importance, accessibility needs,
  how fast members replace devices, or contract terms beyond a support-through date.
- Every threshold, scale and weight is a product choice. Different choices give different lists, which is why
  the scenarios exist.
