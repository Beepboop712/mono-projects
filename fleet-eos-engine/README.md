# Fleet Health and End-of-Support Engine

Turns device fleet telemetry into a ranked, explainable recommendation for which device models to stop
supporting, with the guardrails and caveats a decision maker needs before signing it.

Portfolio project. All data is synthetic and all device, OEM, OS and chipset names are fictional. Not affiliated with any streaming service or device maker.

- Read the output first: [dashboard](docs/index.html) (open the file in a browser) and
  [decision memo](docs/decision-memo.md). Both are committed, so nothing needs to run.
- Then the reasoning: [methodology](docs/methodology.md), [PRD](docs/PRD.md) and
  [decision log](docs/decision-log.md).

![Dashboard for the seed 7 run: reach versus reliability, the impact of the list, and the three cases where a guardrail overrode the score](docs/dashboard.png)

Screenshot of `docs/index.html` from the seed 7 run.

## Who it is for and the problem

A streaming app runs on a long tail of smart TVs, set-top boxes, streaming sticks and consoles. Old models
keep costing engineering and certification time while their reach shrinks, their firmware goes stale, and
they block new platform features. Ending support frees that time, but members on those models lose the app
and partners may hold contracts.

This is for the product lead who owns that call, and for the engineering and partner leads who have to live
with it. A single score would be easy to build and easy to misuse. The engine here is built around the parts
that take judgment:

- **Guardrails override the score.** High reach, an active partner commitment, or a crash problem that sits in
  one firmware version each stop a recommendation, and the output says which one and why.
- **Weights are a choice, so the choice is shown.** Every model is scored under four weightings. A
  recommendation that holds under all of them is robust. One that flips is a call about what matters most.
- **Every row has a reason in plain language**, built from that model's own numbers.
- **The memo says what the analysis cannot know** and what would change the recommendation.

## Success metrics

How a real deployment would be judged. No values are claimed, because this has not been used on real
decisions. Detail is in the [PRD](docs/PRD.md).

| Metric | What it shows |
| --- | --- |
| Review cycle time, from data refresh to a signed decision | Whether the call got faster and repeatable |
| Reversal rate, with the reason for each reversal | Whether a guardrail or an input is missing |
| Explanation coverage: outcomes accepted without a follow-up question | Whether the reasons do their job |
| Estimate accuracy: support hours freed against the estimate | Whether the cost input can be trusted |
| Guardrail saves: held-back recommendations that proved wrong to make | Whether the guardrails earn their place |

## Sample results

From one real run of the pipeline with seed 7 (`make run`). The data is synthetic, with six patterns planted on
purpose. The engine never sees the planted labels, and the tests check that it finds all six.

**Fleet:** 40.1M active devices across 50 models. 220,001 sampled sessions over 26 weeks. Crash-free sessions
99.13%, startup p95 5.4 s, playback failure rate 0.89%.

**Recommendation under the Balanced weighting:** end support for 10 of 50 models.

| What | Result |
| --- | --- |
| Active devices affected | 578K, or 1.4% of the fleet |
| Support hours freed per quarter | 3,141 |
| How firm the list is | 8 hold under all four weightings. 2 depend on the weights (Brightwell Hub HD, Corvane Stick 2) |
| Fleet crash-free sessions | 99.13% to 99.17%. Small, so the case rests on cost, security and capability, not reliability |
| Oldest SDK generation | Not retired. Three protected or blocked models still need SDK 3.x (1.5M devices) |

**Where a guardrail overrode the score:**

| Model | Guardrail | What happened |
| --- | --- | --- |
| Zephra Z6 | Fix first | Firmware 26.2 crashes in 9.3% of sessions against 0.9% on other versions. Counting every session the model scores 66.8 and would be recommended. Without that firmware it scores 58.5 |
| Telvia Box 2 | Blocked by commitment | Scores 74.0, but a partner agreement runs through 31 Dec 2027 |
| Zephra Z3 | Protected by reach | Scores 63.3, but holds 1.3% of active devices against a 1.0% guardrail |

**Across the four weightings:**

| Weighting | Models recommended | Active devices affected |
| --- | --- | --- |
| Balanced | 10 | 578K |
| Member-first | 8 | 196K |
| Cost-first | 10 | 578K |
| Security-first | 12 | 1.0M |

One more finding from the fleet health view: chipset family Corvid Silicon CS3 has a playback failure rate of
2.12% against 0.89% fleet-wide, across five models of different ages.

## Quick start

Needs Python 3.11 or newer (DuckDB 2.0 requires it). Developed on Python 3.13 on macOS, and also run on Python
3.11, 3.12 and 3.13 in Linux containers.

```bash
make setup    # virtual environment, DuckDB and pytest
make run      # generate (seed 7), analyze, score, write the dashboard and the memo
make test     # run the test suite
open docs/index.html    # macOS. On other systems, open the file in a browser
```

Without `make`:

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -e ".[dev]"
.venv/bin/python -m fleet_eos run --seed 7
.venv/bin/python -m pytest -q
```

The steps also run one at a time: `python -m fleet_eos generate`, `analyze`, `score`, `report`. A full run
takes about two seconds on a laptop. Another seed gives different magnitudes and the same planted patterns.

To publish the dashboard with GitHub Pages, serve the `docs/` folder of the main branch. Adding `?theme=light`
or `?theme=dark` to the dashboard address pins the color theme.

The workflow in `.github/workflows/ci.yml` runs the tests, runs the pipeline, and fails if the committed
dashboard or memo is stale. It has not been run on GitHub yet. The steps it runs pass in Linux containers on
x86-64 and ARM, and the outputs there match the committed ones byte for byte.

## How it works

```mermaid
flowchart LR
    G["generate.py<br/>synthetic telemetry"] --> D[("out/data<br/>six CSV tables")]
    D --> S["sql/00 to 10<br/>metrics in DuckDB"]
    S --> M[("metric tables")]
    M --> P["scoring.py<br/>factors, guardrails, weightings"]
    P --> R[("out/results.json")]
    R --> H["docs/index.html<br/>dashboard"]
    R --> K["docs/decision-memo.md<br/>memo"]
```

| Step | Code | What it does |
| --- | --- | --- |
| Generate | `src/fleet_eos/generate.py` | Writes devices, weekly fleet, sampled sessions, support costs, commitments and platform features |
| Analyze | `sql/*.sql`, `src/fleet_eos/analyze.py` | Health per model, firmware, OS family and chipset. Reach, trend and cost. Regression detection |
| Score | `src/fleet_eos/scoring.py`, `src/fleet_eos/config.py` | Six factors, three guardrails, four weightings, fleet impact, reasons |
| Report | `src/fleet_eos/report.py`, `src/fleet_eos/memo.py` | One self-contained HTML file and a Markdown memo |

The score is 100 times a weighted sum of six factors: low reach, declining use, reliability gap, support cost,
security exposure and capability drag. Every scale and threshold lives in `config.py` and is defined in
[methodology](docs/methodology.md).

## Decisions and trade-offs

The full list, including the dead ends, is in the [decision log](docs/decision-log.md). The ones that shaped
the project:

| Decision | Why | Trade-off |
| --- | --- | --- |
| Guardrails override the score and are reported separately | The cases worth a meeting are where judgment and the number disagree | More concepts for a reader to hold |
| A firmware regression is scored out, then flagged "Fix first" | A fixable defect is not a reason to retire hardware | Misses defects that hit every firmware version |
| Four fixed weightings instead of one tuned score | Shows how much of the list depends on values and how much on data | No free-form weights in the browser |
| Metrics in SQL, scoring in Python | Definitions stay readable for the people who argue about them | Two languages and a hand-off |
| Static dashboard and memo, committed | Readable from the repo with no setup | Must be regenerated when code or data changes. A test enforces it |
| Exact, single-threaded arithmetic | Committed outputs can be checked byte for byte | Slower than it needs to be on bigger data |

## What was cut and why

- **A hosted, interactive app.** It needs a server that stays up. A static file can be read straight from the repo.
- **Draggable weights.** They would put a second copy of the scoring logic in the browser.
- **Intervals on every metric.** The memo states the sampling margin once. Per-cell intervals were left out to
  keep the table readable.
- **Revenue, plan mix and regions.** There is no honest way to synthesize them, so the memo lists them as
  things the score cannot see.
- **A separate "freeze" tier.** The memo treats freezing on the last compatible version as an option. The tier
  model stays at three.
- **Real telemetry connectors.** Out of scope for a portfolio repo.

## Roadmap

1. Intervals on per-model rates and on the score, shown as a band in the ranking.
2. Split support cost into a fixed cost per SDK generation and a per-model cost, so retiring a generation is
   valued properly.
3. Forecast when each protected model passes under the reach guardrail.
4. Read the same six tables from a warehouse instead of the generator.
5. Run the workflow on GitHub itself. Its steps already pass in Linux containers.
6. Backtest against past reviews. This needs real history.

## How this was built

Built with AI assistance (Claude Code). The code, tests and docs were produced in a pairing session and run end to end before publishing. The decisions in `docs/decision-log.md` are the ones made during that build.

## License

MIT. See [LICENSE](LICENSE). The copyright line holds a `[your name]` placeholder to fill in.
