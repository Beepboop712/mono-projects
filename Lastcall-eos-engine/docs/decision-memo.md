# Decision memo: end of support for 10 device models

> **Synthetic data.** Every figure in this memo comes from generated telemetry (seed 7). All device, OEM, OS and chipset names are fictional. The memo is written by the pipeline (`python -m fleet_eos report`); edit the code or the config, not this file.

- Data window: 26 weeks, 15 Jun 2026 to 13 Dec 2026
- Review date: 14 Dec 2026
- Fleet: 40.1M active devices across 50 models, 220,001 sampled sessions
- Weighting: Balanced (three other weightings are compared under Sensitivity)

## Recommendation

End support for 10 device models. Together they hold 1.4% of active devices (578K) and 1.3% of viewing hours.

8 of the 10 are recommended under every weighting tested and can proceed. The other 2 (Brightwell Hub HD and Corvane Stick 2) depend on how much cost and security count against reach, so they need an explicit call.

The list frees an estimated 3,141 support hours per quarter (2,749 engineering, 392 certification lab). Fleet crash-free sessions move from 99.13% to 99.17% (+0.04 pts). That gain is small because these models are a small share of sessions. The case rests on support cost, security exposure and capability drag, not on fleet reliability.

## The list

| Model | Launched | Active devices | Share of active devices | Crash-free sessions | Startup p95 | Support hours per 1,000 devices | Score | Holds under |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Zephra Z1 | 2014 | 13.8K | 0.03% | 95.0% | 13.2 s | 18.0 | 96.6 | all 4 weightings |
| Telvia Box 1 | 2014 | 11.8K | 0.03% | 96.1% | 11.6 s | 25.3 | 96.1 | all 4 weightings |
| Halden Vista 3 | 2014 | 20.4K | 0.05% | 95.6% | 12.3 s | 11.8 | 94.7 | all 4 weightings |
| Lumenor L40 | 2015 | 17.3K | 0.04% | 95.9% | 12.2 s | 11.5 | 94.4 | all 4 weightings |
| Zephra Z2 | 2015 | 25.3K | 0.06% | 96.1% | 13.6 s | 11.4 | 94.2 | all 4 weightings |
| Arvello A1 | 2016 | 16.8K | 0.04% | 96.4% | 11.4 s | 15.2 | 93.7 | all 4 weightings |
| Corvane Stick 1 | 2015 | 28.2K | 0.07% | 95.1% | 13.6 s | 9.1 | 92.3 | all 4 weightings |
| Lumenor L50 | 2016 | 62.8K | 0.16% | 96.7% | 10.7 s | 3.2 | 77.6 | all 4 weightings |
| Brightwell Hub HD | 2017 | 230K | 0.57% | 97.1% | 10.2 s | 3.5 | 66.0 | 3 of 4 (not Member-first) |
| Corvane Stick 2 | 2017 | 152K | 0.38% | 97.5% | 8.5 s | 2.3 | 62.8 | 3 of 4 (not Member-first) |

Scores run from 0 to 100. A model is recommended at 60 or above and watched at 40 or above. Fleet-wide figures for comparison: crash-free sessions 99.1%, startup p95 5.4 s.

## What it changes

- Active devices affected: 578K (1.4% of the fleet)
- Viewing hours affected: 1.3% of the last four weeks
- Support hours freed per quarter: 3,141 (2,749 engineering, 392 certification lab)
- Fleet crash-free sessions: 99.13% to 99.17%
- Fleet playback failure rate: 0.89% to 0.88%

The list does not retire an SDK generation. SDK 3.x stays in service for Halden Vista 4, Zephra Z3 and Telvia Box 2 (1.5M active devices). The fixed cost of keeping that SDK branch alive remains until those models leave too.

## Guardrails and exclusions

These models score like candidates but are not on the list. A score with no guardrails would have recommended each of them.

| Model | Guardrail | Score alone says | Outcome | Why |
| --- | --- | --- | --- | --- |
| Telvia Box 2 | Blocked by commitment | Recommend end of support | Watch | Agreement with Telvia runs through 31 Dec 2027. |
| Zephra Z3 | Protected by reach | Recommend end of support | Watch | 1.3% of active devices (510K), above the 1.0% guardrail. |
| Zephra Z6 | Fix first | Recommend end of support | Watch | Firmware 26.2 crashes in 9.3% of sessions against 0.9% on other versions. Score counting that firmware: 66.8. Score leaving it out: 58.5. |

Under other weightings a guardrail also holds back: Halden Vista 4 (Protected by reach, under Security-first).

Guardrails override the score: a crash problem confined to one firmware version (fix first), an active partner commitment, and reach of 1.0% or more of active devices or viewing hours. Definitions are in `docs/methodology.md`.

## Options considered

1. **Keep full support.** 3,141 support hours per quarter continue. The models stay on firmware last updated by their makers in 2016 to 2022, and each cannot run 8 of 8 platform features.
2. **Freeze on the last compatible app version.** Members keep playback and get no new features. Assuming 25% of engineering hours remain for critical fixes, this frees about 2,454 hours per quarter. That share is an assumption, not a measurement.
3. **End support.** The app stops working on these models at the end of the notice period. Frees the full 3,141 hours per quarter and affects 578K active devices.

Proposed path: option 2 first, then option 3 at the review if the active base has kept shrinking. The score identifies candidates. The choice between freezing and ending is a policy call that the score does not make.

## Sensitivity

The same six factors under four sets of weights. The weights are listed in `docs/methodology.md`.

| Weighting | Models recommended | Active devices affected | Share of fleet | Support hours freed per quarter |
| --- | --- | --- | --- | --- |
| Balanced | 10 | 578K | 1.4% | 3,141 |
| Member-first | 8 | 196K | 0.49% | 1,985 |
| Cost-first | 10 | 578K | 1.4% | 3,141 |
| Security-first | 12 | 1.0M | 2.6% | 3,402 |

- Robust, recommended under all 4: Arvello A1, Corvane Stick 1, Halden Vista 3, Lumenor L40, Lumenor L50, Telvia Box 1, Zephra Z1 and Zephra Z2.
- Sensitive, recommended under some weightings only: Arvello A2 (Security-first); Arvello A3 (Security-first); Brightwell Hub HD (Balanced, Cost-first and Security-first); Corvane Stick 2 (Balanced, Cost-first and Security-first).

## What would change this recommendation

- **Close call on the list.** Corvane Stick 2 (62.8) sits within 5 points of the threshold of 60. A modest correction to its reach or cost data would move it to Watch.
- **Just under the threshold.** Arvello A2 (58.8) sits within 5 points of it and should be re-scored at the next review.
- **Support cost is the least certain input.** If the recorded support hours were double the real figure, Corvane Stick 2 (score 59.8) would drop off the list. The other models stay on it.
- **The Telvia agreement.** Telvia Box 2 would be on the list today without it. The commitment ends on 31 Dec 2027.
- **Reach of Zephra Z3.** It holds 1.3% of active devices against a guardrail of 1.0%. At its current trend (-15% over 26 weeks) it would pass under the guardrail in about 34 weeks, if the rest of the fleet holds steady.
- **A fix for Zephra Z6 firmware 26.2.** If the crash rate returns to the level of the other versions, the model scores 58.5 and stays off the list. If no fix lands, it should be scored with every session counted (66.8).
- **A firmware path from a device maker.** An update that lifts a model to a newer SDK removes most of its capability drag and security exposure, and would change its score.

## Notice timeline (template)

This sequence is a generic template. It is not derived from the data.

| Day | Step |
| --- | --- |
| 0 | Decision recorded. Partner account owners briefed. |
| 30 | Written notice to the affected device makers and operators. |
| 90 | Notice on affected devices, with the date and the options members have. |
| 180 | Freeze on the last compatible app version. No new features after this point. |
| 270 | Review. Re-run this analysis, then confirm the end date or extend the freeze. |

## Caveats: what this analysis cannot know

- The data is synthetic. It was generated with planted patterns so the method could be tested. Nothing here describes a real device, partner or service.
- Session metrics come from a sample. The smallest models have about 3,021 sampled sessions, so a crash-free rate near 96% carries a margin of roughly ±0.7 points.
- Support hours are recorded estimates per model, not tracked time.
- The score does not see revenue or plan mix by device, regional or strategic importance, accessibility needs, how fast members replace devices, or contract terms beyond the support-through date.
- The thresholds, scales and weights are choices. They are listed in `docs/methodology.md` and set in `src/fleet_eos/config.py`.
