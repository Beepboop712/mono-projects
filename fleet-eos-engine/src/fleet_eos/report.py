"""Static dashboard: one self-contained HTML file.

The page gets a view model with every number already formatted, so the
dashboard and the memo cannot disagree and no scoring logic exists in
JavaScript. Template: templates/dashboard.html.
"""

from __future__ import annotations

import html
import json
import math
from datetime import date, timedelta
from pathlib import Path

from . import fmt
from .config import FLAG_FIX_FIRST, TIER_KEEP, TIER_RECOMMEND, TIER_WATCH

TEMPLATE = Path(__file__).resolve().parent / "templates" / "dashboard.html"
TIER_KEYS = {TIER_RECOMMEND: "recommend", TIER_WATCH: "watch", TIER_KEEP: "keep"}


def _ticks_percent(low: float, high: float, step: float, digits: int = 0) -> list:
    ticks, value = [], math.ceil(low / step - 1e-9) * step
    while value <= high + 1e-9:
        ticks.append({"value": round(value, 6), "label": f"{value * 100:.{digits}f}%"})
        value += step
    return ticks


def _scatter_axes(models: list) -> dict:
    shares = [m["active_share"] for m in models]
    rates = [m["crash_free_rate"] for m in models]
    x_min = 0.0002 if min(shares) >= 0.00025 else min(shares) * 0.7
    x_max = max(0.08, max(shares) * 1.25)
    y_min = math.floor(min(rates) * 200 - 0.5) / 200
    candidates = [(0.0001, "0.01%"), (0.0003, "0.03%"), (0.001, "0.1%"), (0.003, "0.3%"),
                  (0.01, "1%"), (0.03, "3%"), (0.1, "10%")]
    return {
        "xMin": x_min,
        "xMax": x_max,
        "yMin": y_min,
        "yMax": 1.0,
        "xTicks": [{"value": v, "label": label} for v, label in candidates if x_min <= v <= x_max],
        "yTicks": _ticks_percent(y_min, 1.0, 0.01),
    }


def _group_table(groups: list, fleet: dict, row_label: str) -> dict:
    fleet_crash = 1.0 - fleet["crash_free_rate"]
    columns = [
        {"label": "Crash rate", "ref": {"value": fleet_crash, "label": f"Fleet {fmt.pct(fleet_crash, 2)}",
                                         "text": fmt.pct(fleet_crash, 2), "name": "fleet-wide"}},
        {"label": "Playback failure rate",
         "ref": {"value": fleet["playback_failure_rate"],
                 "label": f"Fleet {fmt.pct(fleet['playback_failure_rate'], 2)}",
                 "text": fmt.pct(fleet["playback_failure_rate"], 2), "name": "fleet-wide"}},
        {"label": "Startup p95", "ref": {"value": fleet["startup_p95_ms"],
                                          "label": f"Fleet {fmt.seconds(fleet['startup_p95_ms'])}",
                                          "text": fmt.seconds(fleet["startup_p95_ms"]), "name": "fleet-wide"}},
    ]
    rows = []
    for group in groups:
        crash = 1.0 - group["crash_free_rate"]
        rows.append({
            "name": group["group_name"],
            "note": f"{group['models']} model{'s' if group['models'] != 1 else ''}",
            "values": [round(crash, 5), group["playback_failure_rate"], group["startup_p95_ms"]],
            "texts": [fmt.pct(crash, 2), fmt.pct(group["playback_failure_rate"], 2),
                      fmt.seconds(group["startup_p95_ms"])],
            "detail": f"{group['sampled_sessions']:,} sampled sessions",
        })
    return {"rowLabel": row_label, "columns": columns, "rows": rows}


def _family_table(groups: list, fleet: dict) -> dict:
    table = _group_table(groups, fleet, "Chipset family")
    table["columns"] = [table["columns"][1]]
    for row in table["rows"]:
        row["values"], row["texts"] = [row["values"][1]], [row["texts"][1]]
    table["rows"].sort(key=lambda row: (-row["values"][0], row["name"]))
    return table


def _fix_first(results: dict) -> list:
    meta = results["meta"]
    default = next(s for s in results["scenarios"] if s["id"] == meta["default_scenario"])
    rows = {r["model_id"]: r for r in default["rows"]}
    window_start = date.fromisoformat(meta["window_start"])
    items = []
    for model in results["models"]:
        regression = model["regression"]
        if not regression:
            continue
        mid, version = model["model_id"], regression["firmware_version"]
        firmware = [{
            "name": fw["firmware_version"],
            "note": f"{fmt.pct(fw['session_share'], 0)} of sessions",
            "values": [fw["crash_rate"]],
            "texts": [fmt.pct(fw["crash_rate"])],
            "muted": fw["firmware_version"] != version,
            "detail": f"{fw['sampled_sessions']:,} sampled sessions",
        } for fw in results["firmware"][mid]]
        weekly = [{
            "label": fmt.short_date((window_start + timedelta(days=7 * (w["week_index"] - 1))).isoformat()),
            "rate": w["crash_rate"],
            "rateText": fmt.pct(w["crash_rate"]),
            "share": fmt.pct(w["regression_firmware_share"], 0),
            "sessions": f"{w['sampled_sessions']:,}",
        } for w in results["weekly"][mid]]
        first = next((i for i, w in enumerate(results["weekly"][mid]) if w["regression_firmware_share"] > 0), -1)
        top = max(w["crash_rate"] for w in results["weekly"][mid])
        step = 0.05 if top <= 0.2 else 0.1
        y_max = max(step, math.ceil(top / step - 1e-9) * step)
        row = rows[mid]
        note = (f"Counting every session, this model scores {row['score_raw']:.1f} under the {default['name']} "
                f"weighting ({row['naive_tier']}). Leaving out firmware {version}, it scores {row['score']:.1f}. "
                f"Outcome: {row['tier']}, fix first.")
        items.append({
            "name": model["model_name"],
            "version": version,
            "summary": (f"{fmt.pct(model['crash_free_rate'])} crash-free sessions overall, against "
                        f"{fmt.pct(model['structural_crash_free_rate'])} without firmware {version}."),
            "note": note,
            "firmware": firmware,
            "rest": {"value": regression["crash_rate_rest"],
                     "label": f"Other versions {fmt.pct(regression['crash_rate_rest'])}",
                     "text": fmt.pct(regression["crash_rate_rest"]), "name": "other versions of this model"},
            "weekly": weekly,
            "firstWeekIndex": first,
            "yMax": round(y_max, 6),
            "yTicks": _ticks_percent(0.0, y_max, step),
        })
    return items


def build_payload(results: dict) -> dict:
    """Everything the page needs, with display strings already formatted."""
    meta, fleet, cfg = results["meta"], results["fleet"], results["meta"]["config"]
    factor_ids = [f["id"] for f in meta["factors"]]
    scenario_count = len(results["scenarios"])
    recommended_in = results["sensitivity"]["recommended_in"]
    names = {m["model_id"]: m["model_name"] for m in results["models"]}

    models = {}
    for m in results["models"]:
        held = len(recommended_in.get(m["model_id"], []))
        if held == scenario_count:
            holds = f"Holds under all {scenario_count} weightings"
        elif held:
            holds = f"Holds under {held} of {scenario_count} weightings"
        else:
            holds = ""
        models[m["model_id"]] = {
            "name": m["model_name"],
            "sub": f"{m['launch_year']} {m['device_type']}",
            "detail": f"{m['launch_year']} {m['device_type']}, {m['os_family']}",
            "share": m["active_share"],
            "crashFree": m["crash_free_rate"],
            "t": {
                "active": fmt.compact(m["active_devices"]),
                "share": fmt.share_pct(m["active_share"]),
                "trend": fmt.signed_pct(m["trend_26w"]),
                "crashFree": fmt.pct(m["crash_free_rate"]),
                "p95": fmt.seconds(m["startup_p95_ms"]),
                "cost": fmt.hours_per_1k(m["support_hours_per_1k_devices"]),
            },
            "f": [round(m["factors"][f] * 100) for f in factor_ids],
            "facts": [m["facts"][f] for f in factor_ids],
            "holds": holds,
        }

    scenarios = []
    for scenario in results["scenarios"]:
        impact = scenario["impact"]
        robust = sum(1 for mid in scenario["recommended"] if len(recommended_in.get(mid, [])) == scenario_count)
        gain = impact["crash_free_after"] - impact["crash_free_before"]
        generation = impact["oldest_sdk_generation_after"]
        if impact["sdk_generations_retired"]:
            retired = ", ".join(f"{g}.x" for g in impact["sdk_generations_retired"])
            sdk_note = f"this list retires {retired}"
        else:
            holders = [names[mid] for mid in impact["oldest_sdk_holders"]]
            listed = ", ".join(holders[:3]) + (f" and {len(holders) - 3} more" if len(holders) > 3 else "")
            sdk_note = f"kept in service by {listed}"
        stats = [
            {"label": "Active devices affected", "value": fmt.compact(impact["active_devices"]),
             "note": f"{fmt.share_pct(impact['active_share'])} of the fleet"},
            {"label": "Viewing hours affected", "value": fmt.share_pct(impact["viewing_share"]),
             "note": "of the last four weeks"},
            {"label": "Support hours freed per quarter", "value": f"{impact['support_hours_per_quarter']:,}",
             "note": f"{impact['eng_hours_per_quarter']:,} engineering, {impact['lab_hours_per_quarter']:,} lab"},
            {"label": "Fleet crash-free sessions",
             "value": f"{fmt.pct(impact['crash_free_before'], 2)} to {fmt.pct(impact['crash_free_after'], 2)}",
             "note": fmt.points(gain)},
            {"label": "Hold under every weighting", "value": f"{robust} of {impact['models']}", "note": ""},
            {"label": "Oldest SDK generation still in service",
             "value": f"{generation}.x" if generation is not None else "none", "note": sdk_note},
        ]
        guards = []
        for row in scenario["rows"]:
            if not row["changed_by_guardrail"]:
                continue
            if FLAG_FIX_FIRST in row["flags"] and row["score_raw"] != row["score"]:
                version = next(m["regression"]["firmware_version"] for m in results["models"]
                               if m["model_id"] == row["model_id"])
                text = (f"Score with every session: {row['score_raw']:.1f} ({row['naive_tier']}). "
                        f"Without firmware {version}: {row['score']:.1f}. Outcome: {row['tier']}.")
            else:
                text = f"Score alone ({row['score']:.1f}): {row['naive_tier']}. Outcome: {row['tier']}."
            guards.append({"name": names[row["model_id"]], "flags": row["flags"], "text": text})
        scenarios.append({
            "id": scenario["id"],
            "name": scenario["name"],
            "intent": scenario["intent"],
            "weights": [f"{round(scenario['weights'][f] * 100)}%" for f in factor_ids],
            "counts": {TIER_KEYS[tier]: count for tier, count in scenario["tier_counts"].items()},
            "impact": {"models": str(impact["models"]), "stats": stats},
            "guards": guards,
            "rows": [{
                "id": row["model_id"],
                "score": row["score"],
                "scoreText": f"{row['score']:.1f}",
                "tier": TIER_KEYS[row["tier"]],
                "flags": row["flags"],
                "reason": row["reason"],
                "points": [f"{row['contributions'][f]:.1f}" for f in factor_ids],
            } for row in scenario["rows"]],
        })

    return {
        "defaultScenario": meta["default_scenario"],
        "guardrailShare": cfg["reach_guardrail_share"],
        "guardrailText": fmt.share_pct(cfg["reach_guardrail_share"]),
        "recommendThreshold": cfg["recommend_threshold"],
        "factors": meta["factors"],
        "tiers": {key: tier for tier, key in TIER_KEYS.items()},
        "scatter": _scatter_axes(results["models"]),
        "models": models,
        "scenarios": scenarios,
        "groups": {
            "os": _group_table(results["groups"]["os_family"], fleet, "Operating system"),
            "vendor": _group_table(results["groups"]["chipset_vendor"], fleet, "Chipset vendor"),
            "family": _family_table(results["groups"]["chipset_family"], fleet),
        },
        "fixFirst": _fix_first(results),
    }


def _kpi_tiles(results: dict) -> str:
    fleet = results["fleet"]
    tiles = [
        ("Active devices", fmt.compact(fleet["active_devices"]), f"latest week, {fleet['models']} models"),
        ("Crash-free sessions", fmt.pct(fleet["crash_free_rate"], 2), "weighted by session volume"),
        ("Startup time, p95", fmt.seconds(fleet["startup_p95_ms"]),
         f"median {fmt.seconds(fleet['startup_p50_ms'])}"),
        ("Playback failure rate", fmt.pct(fleet["playback_failure_rate"], 2), "of sessions"),
        ("Rebuffer ratio", fmt.pct(fleet["rebuffer_ratio"], 2), "of watch time"),
        ("Viewing hours", fmt.compact(fleet["viewing_hours_week"]), "latest week"),
    ]
    return "\n".join(
        '  <div class="tile"><div class="tile-label">{}</div><div class="tile-value">{}</div>'
        '<div class="tile-note">{}</div></div>'.format(html.escape(label), html.escape(value), html.escape(note))
        for label, value, note in tiles
    )


def render_dashboard(results: dict) -> str:
    meta, fleet, cfg = results["meta"], results["fleet"], results["meta"]["config"]
    payload = json.dumps(build_payload(results), ensure_ascii=True, separators=(",", ":"))
    payload = payload.replace("</", "<\\/")  # keep the JSON from closing its script tag
    replacements = {
        "{{SEED}}": html.escape(str(meta["seed"])),
        "{{WEEKS}}": str(meta["weeks"]),
        "{{WINDOW}}": f"{fmt.long_date(meta['window_start'])} to {fmt.long_date(meta['window_end'])}",
        "{{AS_OF}}": fmt.long_date(meta["as_of"]),
        "{{SAMPLED}}": f"{fleet['sampled_sessions']:,}",
        "{{MODELS}}": str(fleet["models"]),
        "{{RECOMMEND_T}}": f"{cfg['recommend_threshold']:.0f}",
        "{{WATCH_T}}": f"{cfg['watch_threshold']:.0f}",
        "{{GUARDRAIL}}": fmt.share_pct(cfg["reach_guardrail_share"]),
        "{{KPI_TILES}}": _kpi_tiles(results),
        "{{PAYLOAD}}": payload,
    }
    page = TEMPLATE.read_text(encoding="utf-8")
    for token, value in replacements.items():
        page = page.replace(token, value)
    return page
