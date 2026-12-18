# Metrics

How the kit measures whether a certification program is working. Every number here is
computed by `certkit stats` from the result files that `certkit run` and `certkit serve`
already write. Nothing is tracked separately.

```bash
node bin/certkit.mjs stats --dir reports
```

Add `--json` for the same numbers in machine-readable form. The code is in
[`src/stats.mjs`](../src/stats.mjs) and the definitions below are covered by
[`test/stats.test.mjs`](../test/stats.test.mjs).

## The unit: a device and profile pair

A certification attempt is one device trying to meet one profile. The same TV going for HD
baseline and for UHD HDR premium is two attempts. Devices are told apart by their label
(`--label`, or the `label` parameter in the URL), so give each model its own label.

## Certification funnel

| Metric | Definition | Reads as |
| --- | --- | --- |
| First-run pass rate | Of all device and profile pairs, the share whose earliest run was CERTIFIED. | How well partners understand the bar before they try. |
| Certified so far | The share of pairs with at least one CERTIFIED run. | Throughput of the program. |
| Runs to first pass | For a pair that reached CERTIFIED, how many runs it took, counting the passing one. The median across pairs is reported. | How many fix and retry cycles a partner goes through. |
| Time to first pass | For the same pairs, the time from the earliest run to the first CERTIFIED run. The median is reported. A pair that passed on its first run counts as zero. | Calendar cost of certification. |

Counting pairs instead of runs matters. One partner re-running a broken build twenty times
should not drag the pass rate down twenty times.

## What blocks devices most

For each test, the number of pairs whose most recent run is blocked by it. Only the latest
run counts, so a problem that has been fixed drops off the list.

This is the list to plan from. A test at the top is either a real gap across the ecosystem,
which is a partner engineering problem, or a requirement nobody understood, which is a
documentation problem. The remediation text for that test is the first thing to look at.

## Flakiness

A flaky suite is worse than a short one. If the same device gets different answers on
identical runs, partners learn to re-run instead of fix, and every other number here stops
meaning anything.

Flakiness is measured only on repeat groups, which are runs made back to back with:

```bash
node bin/certkit.mjs run --browser chromium --repeat 5
```

| Term | Definition |
| --- | --- |
| Repeat group | The runs from one `--repeat` invocation on one device. |
| Test slot | One test within one repeat group. A 30-test suite repeated on two devices is 60 slots. |
| Flaky slot | A slot where the runs did not all produce the same outcome. |
| Flake rate | Flaky slots divided by all slots. |

A test that fails every time is not flaky. It is a failure.

Each test in the catalog is tagged `deterministic` or `timing`. The three performance tests
are `timing`, because a measurement near its limit can land on either side. If a
`deterministic` test ever appears in the flaky list, that is a bug in the kit.

## Measures of the kit itself

These are not computed by `certkit stats`. They are how to judge the tool.

| Measure | How to get it |
| --- | --- |
| Time to first scorecard | Time from `git clone` to the first verdict on screen. |
| Suite duration | `durationMs` in every result file. |
| False failure rate | Failures later traced to the kit or the lab instead of the device. Needs a triage record that 0.1 does not have. |
| Share of blocking failures fixed without a support ticket | Needs partner feedback. Not measurable from result files. |

## What the numbers do not show

- They describe the devices that were tested. A partner who gave up before the first run is
  invisible.
- A high first-run pass rate can mean the bar is clear, or that it is too low.
- With a handful of devices, one device moves every percentage. The sample results in this
  repository come from four browser engines on one laptop and are there to show the output,
  not to say anything about devices.
