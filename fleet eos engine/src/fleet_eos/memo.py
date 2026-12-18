"""Decision memo, generated from results.json as Markdown.

Every figure in the memo is read from the results. The only fixed text is the
structure, the option descriptions and the notice timeline template.
"""

from __future__ import annotations

import math

from . import fmt
from .config import FLAG_COMMITMENT, FLAG_FIX_FIRST, FLAG_REACH, TIER_RECOMMEND, TIER_WATCH


def _join_names(names: list) -> str:
    if not names:
        return "none"
    if len(names) == 1:
        return names[0]
    return ", ".join(names[:-1]) + " and " + names[-1]


def _table(headers: list, rows: list) -> list:
    lines = ["| " + " | ".join(headers) + " |", "| " + " | ".join("---" for _ in headers) + " |"]
    lines += ["| " + " | ".join(str(cell) for cell in row) + " |" for row in rows]
    return lines


def _weeks_to_guardrail(share: float, trend_26w: float, guardrail: float, weeks: int):
    """Weeks until a shrinking model drops under the reach guardrail, or None."""
    if trend_26w >= 0 or share <= guardrail:
        return None
    weekly = (1.0 + trend_26w) ** (1.0 / max(1, weeks - 4)) - 1.0
    if weekly >= 0:
        return None
    return math.ceil(math.log(guardrail / share) / math.log(1.0 + weekly))


def render_memo(results: dict) -> str:
    meta, fleet, cfg = results["meta"], results["fleet"], results["meta"]["config"]
    models = {m["model_id"]: m for m in results["models"]}
    scenarios = results["scenarios"]
    scenario_names = {s["id"]: s["name"] for s in scenarios}
    default = next(s for s in scenarios if s["id"] == meta["default_scenario"])
    rows = {r["model_id"]: r for r in default["rows"]}
    impact = default["impact"]
    sensitivity = results["sensitivity"]
    recommended_in = sensitivity["recommended_in"]
    threshold = cfg["recommend_threshold"]
    scenario_count = len(scenarios)

    recommended = default["recommended"]
    robust = [mid for mid in recommended if len(recommended_in.get(mid, [])) == scenario_count]
    sensitive = [mid for mid in recommended if mid not in robust]
    name = lambda mid: models[mid]["model_name"]  # noqa: E731

    out = []
    add = out.append

    if recommended:
        add(f"# Decision memo: end of support for {len(recommended)} device models")
    else:
        add("# Decision memo: no end-of-support recommendation")
    add("")
    add(f"> **Synthetic data.** Every figure in this memo comes from generated telemetry (seed {meta['seed']}). "
        "All device, OEM, OS and chipset names are fictional. The memo is written by the pipeline "
        "(`python -m fleet_eos report`); edit the code or the config, not this file.")
    add("")
    add(f"- Data window: {meta['weeks']} weeks, {fmt.long_date(meta['window_start'])} to "
        f"{fmt.long_date(meta['window_end'])}")
    add(f"- Review date: {fmt.long_date(meta['as_of'])}")
    add(f"- Fleet: {fmt.compact(fleet['active_devices'])} active devices across {fleet['models']} models, "
        f"{fleet['sampled_sessions']:,} sampled sessions")
    add(f"- Weighting: {default['name']} (three other weightings are compared under Sensitivity)")
    add("")

    # --- recommendation ---------------------------------------------------
    add("## Recommendation")
    add("")
    if not recommended:
        add(f"No device model reaches the recommend threshold of {threshold:.0f} under the {default['name']} "
            "weighting, so no end of support is proposed in this review.")
        add("")
        return "\n".join(out + _closing_sections(results, default, models, name))
    add(f"End support for {len(recommended)} device models. Together they hold "
        f"{fmt.share_pct(impact['active_share'])} of active devices ({fmt.compact(impact['active_devices'])}) "
        f"and {fmt.share_pct(impact['viewing_share'])} of viewing hours.")
    add("")
    if sensitive:
        add(f"{len(robust)} of the {len(recommended)} are recommended under every weighting tested and can "
            f"proceed. The other {len(sensitive)} ({_join_names([name(m) for m in sensitive])}) depend on how "
            "much cost and security count against reach, so they need an explicit call.")
    else:
        add(f"All {len(recommended)} are recommended under every weighting tested.")
    add("")
    gain = impact["crash_free_after"] - impact["crash_free_before"]
    add(f"The list frees an estimated {impact['support_hours_per_quarter']:,} support hours per quarter "
        f"({impact['eng_hours_per_quarter']:,} engineering, {impact['lab_hours_per_quarter']:,} certification lab). "
        f"Fleet crash-free sessions move from {fmt.pct(impact['crash_free_before'], 2)} to "
        f"{fmt.pct(impact['crash_free_after'], 2)} ({fmt.points(gain)}). That gain is small because these models "
        "are a small share of sessions. The case rests on support cost, security exposure and capability drag, "
        "not on fleet reliability.")
    add("")

    # --- the list -----------------------------------------------------------
    add("## The list")
    add("")
    table_rows = []
    for mid in recommended:
        m, r = models[mid], rows[mid]
        held = recommended_in.get(mid, [])
        if len(held) == scenario_count:
            holds = f"all {scenario_count} weightings"
        else:
            missing = [scenario_names[s["id"]] for s in scenarios if s["id"] not in held]
            holds = f"{len(held)} of {scenario_count} (not {_join_names(missing)})"
        table_rows.append([
            m["model_name"], m["launch_year"], fmt.compact(m["active_devices"]), fmt.share_pct(m["active_share"]),
            fmt.pct(m["crash_free_rate"]), fmt.seconds(m["startup_p95_ms"]),
            fmt.hours_per_1k(m["support_hours_per_1k_devices"]), f"{r['score']:.1f}", holds,
        ])
    out += _table(
        ["Model", "Launched", "Active devices", "Share of active devices", "Crash-free sessions",
         "Startup p95", "Support hours per 1,000 devices", "Score", "Holds under"],
        table_rows,
    )
    add("")
    add(f"Scores run from 0 to 100. A model is recommended at {threshold:.0f} or above and watched at "
        f"{cfg['watch_threshold']:.0f} or above. Fleet-wide figures for comparison: crash-free sessions "
        f"{fmt.pct(fleet['crash_free_rate'])}, startup p95 {fmt.seconds(fleet['startup_p95_ms'])}.")
    add("")

    # --- impact ---------------------------------------------------------------
    add("## What it changes")
    add("")
    add(f"- Active devices affected: {fmt.compact(impact['active_devices'])} "
        f"({fmt.share_pct(impact['active_share'])} of the fleet)")
    add(f"- Viewing hours affected: {fmt.share_pct(impact['viewing_share'])} of the last four weeks")
    add(f"- Support hours freed per quarter: {impact['support_hours_per_quarter']:,} "
        f"({impact['eng_hours_per_quarter']:,} engineering, {impact['lab_hours_per_quarter']:,} certification lab)")
    add(f"- Fleet crash-free sessions: {fmt.pct(impact['crash_free_before'], 2)} to "
        f"{fmt.pct(impact['crash_free_after'], 2)}")
    add(f"- Fleet playback failure rate: {fmt.pct(impact['playback_failure_before'], 2)} to "
        f"{fmt.pct(impact['playback_failure_after'], 2)}")
    add("")
    generation = impact["oldest_sdk_generation_after"]
    if impact["sdk_generations_retired"]:
        retired = _join_names([f"{g}.x" for g in impact["sdk_generations_retired"]])
        after = f"{generation}.x" if generation is not None else "none"
        add(f"The list retires SDK generation {retired}. After it, the oldest SDK generation still in service "
            f"is {after}.")
    else:
        holders = impact["oldest_sdk_holders"]
        holder_devices = sum(models[m]["active_devices"] for m in holders)
        listed = _join_names([name(m) for m in holders[:5]])
        if len(holders) > 5:
            listed += f" and {len(holders) - 5} more"
        add(f"The list does not retire an SDK generation. SDK {generation}.x stays in service for {listed} "
            f"({fmt.compact(holder_devices)} active devices). The fixed cost of keeping that SDK branch alive "
            "remains until those models leave too.")
    add("")

    # --- guardrails -------------------------------------------------------------
    add("## Guardrails and exclusions")
    add("")
    changed = [r for r in default["rows"] if r["changed_by_guardrail"]]
    if changed:
        add("These models score like candidates but are not on the list. A score with no guardrails would "
            "have recommended each of them.")
        add("")
        guard_rows = []
        for r in changed:
            m = models[r["model_id"]]
            reasons = []
            if FLAG_FIX_FIRST in r["flags"]:
                reg = m["regression"]
                reasons.append(
                    f"Firmware {reg['firmware_version']} crashes in {fmt.pct(reg['crash_rate'])} of sessions "
                    f"against {fmt.pct(reg['crash_rate_rest'])} on other versions. Score counting that firmware: "
                    f"{r['score_raw']:.1f}. Score leaving it out: {r['score']:.1f}.")
            if FLAG_COMMITMENT in r["flags"]:
                reasons.append(f"Agreement with {m['commitment']['partner']} runs through "
                               f"{fmt.long_date(m['commitment']['support_through'])}.")
            if FLAG_REACH in r["flags"]:
                if m["active_share"] >= cfg["reach_guardrail_share"]:
                    basis = (f"{fmt.share_pct(m['active_share'])} of active devices "
                             f"({fmt.compact(m['active_devices'])})")
                else:
                    basis = f"{fmt.share_pct(m['viewing_share'])} of viewing hours"
                reasons.append(f"{basis}, above the {fmt.share_pct(cfg['reach_guardrail_share'])} guardrail.")
            guard_rows.append([m["model_name"], ", ".join(r["flags"]), r["naive_tier"], r["tier"],
                               " ".join(reasons)])
        out += _table(["Model", "Guardrail", "Score alone says", "Outcome", "Why"], guard_rows)
        add("")
    else:
        add("No guardrail changed an outcome under this weighting.")
        add("")
    elsewhere = []
    default_changed = {r["model_id"] for r in changed}
    for scenario in scenarios:
        if scenario["id"] == default["id"]:
            continue
        for r in scenario["rows"]:
            if r["changed_by_guardrail"] and r["model_id"] not in default_changed:
                elsewhere.append(f"{name(r['model_id'])} ({', '.join(r['flags'])}, under {scenario['name']})")
    if elsewhere:
        add(f"Under other weightings a guardrail also holds back: {'; '.join(dict.fromkeys(elsewhere))}.")
        add("")
    add(f"Guardrails override the score: a crash problem confined to one firmware version (fix first), an "
        f"active partner commitment, and reach of {fmt.share_pct(cfg['reach_guardrail_share'])} or more of "
        "active devices or viewing hours. Definitions are in `docs/methodology.md`.")
    add("")

    # --- options ------------------------------------------------------------------
    add("## Options considered")
    add("")
    years = sorted(int(models[m]["last_firmware_update"][:4]) for m in recommended)
    blocked = sorted(models[m]["blocked_feature_count"] for m in recommended)
    feature_count = fleet["platform_feature_count"]
    year_text = str(years[0]) if years[0] == years[-1] else f"{years[0]} to {years[-1]}"
    blocked_text = str(blocked[0]) if blocked[0] == blocked[-1] else f"{blocked[0]} to {blocked[-1]}"
    retained = round(cfg["freeze_retained_eng_share"] * 100)
    add(f"1. **Keep full support.** {impact['support_hours_per_quarter']:,} support hours per quarter continue. "
        f"The models stay on firmware last updated by their makers in {year_text}, and each cannot run "
        f"{blocked_text} of {feature_count} platform features.")
    add(f"2. **Freeze on the last compatible app version.** Members keep playback and get no new features. "
        f"Assuming {retained}% of engineering hours remain for critical fixes, this frees about "
        f"{impact['freeze_hours_saved_per_quarter']:,} hours per quarter. That share is an assumption, "
        "not a measurement.")
    add(f"3. **End support.** The app stops working on these models at the end of the notice period. "
        f"Frees the full {impact['support_hours_per_quarter']:,} hours per quarter and affects "
        f"{fmt.compact(impact['active_devices'])} active devices.")
    add("")
    add("Proposed path: option 2 first, then option 3 at the review if the active base has kept shrinking. "
        "The score identifies candidates. The choice between freezing and ending is a policy call that the "
        "score does not make.")
    add("")
    return "\n".join(out + _closing_sections(results, default, models, name))


def _closing_sections(results: dict, default: dict, models: dict, name) -> list:
    """Sensitivity, what would change the call, timeline and caveats."""
    meta, fleet, cfg = results["meta"], results["fleet"], results["meta"]["config"]
    scenarios = results["scenarios"]
    scenario_names = {s["id"]: s["name"] for s in scenarios}
    rows = {r["model_id"]: r for r in default["rows"]}
    sensitivity = results["sensitivity"]
    recommended_in = sensitivity["recommended_in"]
    recommended = default["recommended"]
    threshold = cfg["recommend_threshold"]
    scenario_count = len(scenarios)
    out = []
    add = out.append

    # --- sensitivity -----------------------------------------------------------------
    add("## Sensitivity")
    add("")
    add("The same six factors under four sets of weights. The weights are listed in `docs/methodology.md`.")
    add("")
    out += _table(
        ["Weighting", "Models recommended", "Active devices affected", "Share of fleet",
         "Support hours freed per quarter"],
        [[s["name"], s["impact"]["models"], fmt.compact(s["impact"]["active_devices"]),
          fmt.share_pct(s["impact"]["active_share"]), f"{s['impact']['support_hours_per_quarter']:,}"]
         for s in scenarios],
    )
    add("")
    add(f"- Robust, recommended under all {scenario_count}: "
        f"{_join_names([name(m) for m in sensitivity['robust']])}.")
    if sensitivity["sensitive"]:
        parts = []
        for mid in sensitivity["sensitive"]:
            held = [scenario_names[s] for s in recommended_in[mid]]
            parts.append(f"{name(mid)} ({_join_names(held)})")
        add(f"- Sensitive, recommended under some weightings only: {'; '.join(parts)}.")
    else:
        add("- No model is recommended under some weightings only.")
    add("")

    # --- what would change it ------------------------------------------------------------
    add("## What would change this recommendation")
    add("")
    close_in = [mid for mid in recommended if rows[mid]["score"] < threshold + 5]
    close_out = [r["model_id"] for r in default["rows"]
                 if r["tier"] == TIER_WATCH and not r["flags"] and r["score"] >= threshold - 5]
    if close_in:
        listed = _join_names([f"{name(m)} ({rows[m]['score']:.1f})" for m in close_in])
        if len(close_in) == 1:
            add(f"- **Close call on the list.** {listed} sits within 5 points of the threshold of "
                f"{threshold:.0f}. A modest correction to its reach or cost data would move it to Watch.")
        else:
            add(f"- **Close calls on the list.** {listed} sit within 5 points of the threshold of "
                f"{threshold:.0f}. A modest correction to their reach or cost data would move them to Watch.")
    if close_out:
        listed = _join_names([f"{name(m)} ({rows[m]['score']:.1f})" for m in close_out])
        verb = "sits" if len(close_out) == 1 else "sit"
        add(f"- **Just under the threshold.** {listed} {verb} within 5 points of it and should be re-scored "
            "at the next review.")
    drops = sensitivity["cost_halved"]["drops"]
    if drops:
        listed = _join_names([f"{name(d['model_id'])} (score {d['score']:.1f})" for d in drops])
        add(f"- **Support cost is the least certain input.** If the recorded support hours were double the real "
            f"figure, {listed} would drop off the list. The other models stay on it.")
    else:
        add("- **Support cost is the least certain input.** If the recorded support hours were double the real "
            "figure, every model would still be on the list.")
    for r in default["rows"]:
        m = models[r["model_id"]]
        if FLAG_FIX_FIRST in r["flags"]:
            reg = m["regression"]
            add(f"- **A fix for {m['model_name']} firmware {reg['firmware_version']}.** If the crash rate returns "
                f"to the level of the other versions, the model scores {r['score']:.1f} and stays off the list. "
                f"If no fix lands, it should be scored with every session counted ({r['score_raw']:.1f}).")
        if FLAG_COMMITMENT in r["flags"]:
            add(f"- **The {m['commitment']['partner']} agreement.** {m['model_name']} would be on the list today "
                f"without it. The commitment ends on {fmt.long_date(m['commitment']['support_through'])}.")
        if FLAG_REACH in r["flags"] and m["active_share"] >= cfg["reach_guardrail_share"]:
            weeks = _weeks_to_guardrail(m["active_share"], m["trend_26w"], cfg["reach_guardrail_share"],
                                        meta["weeks"])
            text = (f"- **Reach of {m['model_name']}.** It holds {fmt.share_pct(m['active_share'])} of active "
                    f"devices against a guardrail of {fmt.share_pct(cfg['reach_guardrail_share'])}.")
            if weeks is not None and weeks <= 104:
                text += (f" At its current trend ({fmt.signed_pct(m['trend_26w'], 0)} over 26 weeks) it would "
                         f"pass under the guardrail in about {weeks} weeks, if the rest of the fleet holds steady.")
            add(text)
    add("- **A firmware path from a device maker.** An update that lifts a model to a newer SDK removes most "
        "of its capability drag and security exposure, and would change its score.")
    add("")

    # --- timeline ---------------------------------------------------------------------------
    add("## Notice timeline (template)")
    add("")
    add("This sequence is a generic template. It is not derived from the data.")
    add("")
    out += _table(
        ["Day", "Step"],
        [
            [0, "Decision recorded. Partner account owners briefed."],
            [cfg["notice_partner_days"], "Written notice to the affected device makers and operators."],
            [cfg["notice_member_days"], "Notice on affected devices, with the date and the options members have."],
            [cfg["freeze_days"], "Freeze on the last compatible app version. No new features after this point."],
            [cfg["review_days"], "Review. Re-run this analysis, then confirm the end date or extend the freeze."],
        ],
    )
    add("")

    # --- caveats ------------------------------------------------------------------------------
    add("## Caveats: what this analysis cannot know")
    add("")
    smallest = min(m["sampled_sessions"] for m in results["models"])
    margin = 1.96 * math.sqrt(0.04 * 0.96 / smallest)
    add("- The data is synthetic. It was generated with planted patterns so the method could be tested. "
        "Nothing here describes a real device, partner or service.")
    add(f"- Session metrics come from a sample. The smallest models have about {smallest:,} sampled sessions, "
        f"so a crash-free rate near 96% carries a margin of roughly ±{margin * 100:.1f} points.")
    add("- Support hours are recorded estimates per model, not tracked time.")
    add("- The score does not see revenue or plan mix by device, regional or strategic importance, "
        "accessibility needs, how fast members replace devices, or contract terms beyond the support-through date.")
    add("- The thresholds, scales and weights are choices. They are listed in `docs/methodology.md` and set in "
        "`src/fleet_eos/config.py`.")
    add("")
    return out
