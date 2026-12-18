# PRD: fleet health and end-of-support review

Status: portfolio exercise, version 0.1. All data is synthetic. Nothing in this document has been validated
with users, partners or real telemetry. Statements about users and their needs are assumptions and are marked
as such.

## Problem

A streaming app runs on a long tail of device models: smart TVs, set-top boxes, streaming sticks and consoles,
each on its own hardware, operating system and firmware. Old models never stop costing anything. Each one
needs compatibility fixes, certification runs on every release, and often a legacy SDK branch kept alive just
for it. Meanwhile its active base shrinks, its firmware stops getting security updates, and it cannot run new
platform features.

Ending support for a model is a hard call with real costs on both sides. Members on that model lose the app.
Partners may hold contracts. Keeping it costs engineering time that could go to the devices most members use.

Assumption (not validated): these calls are often made case by case, on one metric such as device share, and
the reasoning is hard to reconstruct later. That makes the calls slow, inconsistent and difficult to defend to
partners.

## Users (assumed)

| User | What they need from a review |
| --- | --- |
| Device platform product lead, who owns the call | A ranked list with reasons, the impact of acting on it, and the cases where judgment should override the number |
| SDK engineering lead | Which SDK generations can be retired, and which models block that |
| Partner manager | Which commitments stand in the way, and a notice timeline to plan against |
| Reliability and analytics | One set of metric definitions everyone uses |

## Goals

1. Produce a ranked, explainable recommendation for every device model in each review cycle.
2. Encode the things a score must never override as explicit guardrails.
3. Show how much of the recommendation depends on what the organization chooses to value.
4. Give the decision maker a memo that can be read in five minutes.
5. Give the same answer every time for the same data.

## Non-goals

- Making the decision. The engine proposes and explains. People decide.
- Forecasting churn or revenue from ending support.
- Real-time monitoring or alerting on device health.
- Regional, plan-level or language-level breakdowns.
- Connecting to real telemetry. This repo runs on generated data only.

## What version 0.1 does

| Requirement | Status |
| --- | --- |
| Fleet health metrics per model, firmware, OS family, chipset vendor and chipset family | Done (`sql/`) |
| Transparent score from six factors, with every threshold in one config file | Done |
| Guardrails for reach, partner commitments and fixable firmware regressions | Done |
| Four weightings, with robust and sensitive recommendations separated | Done |
| Fleet impact of a list: devices, viewing hours, support hours, crash-free rate, SDK generations | Done |
| Generated decision memo | Done (`docs/decision-memo.md`) |
| Static dashboard that needs no server | Done (`docs/index.html`) |
| Tests that the engine rediscovers planted patterns without seeing the labels | Done |

## Success metrics

These are the measures a real deployment would be judged on. No values are claimed, because the tool has not
been used on real decisions.

| Metric | Why it matters |
| --- | --- |
| Review cycle time: data refresh to a signed decision | The point is a faster, repeatable call |
| Reversal rate: recommendations overturned in review, and the reason | A high rate means a guardrail or an input is missing |
| Explanation coverage: outcomes a reviewer accepts without a follow-up question | The reasons are the product, not the score |
| Estimate accuracy: support hours actually freed against the estimate, one quarter later | Cost is the least certain input |
| Reach accuracy: active devices on an ended model at its end date against the forecast | Member impact must not be understated |
| Guardrail saves: recommendations a guardrail held back that later proved wrong to make | Shows whether the guardrails earn their place |

## Risks

| Risk | Mitigation in this version |
| --- | --- |
| False precision. A single number invites more trust than it deserves. | Four weightings, robust and sensitive labels, a reason on every row, caveats in the memo |
| Bad cost data moves the list. | A check that re-scores the list with half the recorded hours |
| Guardrail thresholds are arbitrary. | They are named, documented and in one file. The memo says what would change the call |
| The regression check misses defects that hit every firmware version. | Documented as a limit. Not addressed |
| Synthetic data flatters the method. The patterns were planted. | Stated in the README, the methodology, the dashboard and the memo |

## Open questions

1. Should the reach guardrail be a share of the fleet, an absolute device count, or both?
2. What notice periods do partner agreements require, and do they differ by region?
3. How should capability drag be valued: by feature count, or by the revenue of the features a model blocks?
4. Should "freeze on the last compatible version" be its own tier between Watch and Recommend?
5. Who owns the weights, and how often may they change?
6. Is 26 weeks the right window for trend, or should seasonal peaks be handled explicitly?
