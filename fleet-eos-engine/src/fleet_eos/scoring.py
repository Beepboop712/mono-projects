"""End-of-support scoring.

The score is a weighted sum of six factors, each scaled to 0..1 where 1 is the
strongest case for ending support. Three guardrails override the score:

  reach       a model above the reach guardrail is never recommended
  commitment  a model under an active partner commitment is never recommended
  fix first   a model whose crash problem sits in one firmware version is never
              recommended until that firmware is fixed

Scoring runs once per scenario (a named set of weights). A model recommended in
every scenario is "robust"; one recommended in some scenarios is "sensitive".

This module reads only the metric tables. It never sees the planted labels the
synthetic generator writes for the tests.
"""

from __future__ import annotations

import math
from datetime import date, timedelta

from . import fmt
from .config import (
    DEFAULT_CONFIG,
    DEFAULT_SCENARIO,
    FACTOR_LABELS,
    FACTOR_SHORT_LABELS,
    FACTORS,
    FLAG_COMMITMENT,
    FLAG_FIX_FIRST,
    FLAG_REACH,
    SCENARIOS,
    TIER_KEEP,
    TIER_RECOMMEND,
    TIER_WATCH,
    Config,
)


def clamp01(value: float) -> float:
    return max(0.0, min(1.0, value))


# --- factors ---------------------------------------------------------------

def reach_factor(active_share: float, cfg: Config) -> float:
    """Log scale: small models score high, models near the ceiling score zero."""
    if active_share <= cfg.reach_floor_share:
        return 1.0
    if active_share >= cfg.reach_ceiling_share:
        return 0.0
    top = math.log(cfg.reach_ceiling_share)
    return (top - math.log(active_share)) / (top - math.log(cfg.reach_floor_share))


def decline_factor(trend_26w: float, cfg: Config) -> float:
    if trend_26w >= 0:
        return 0.0
    return clamp01(trend_26w / cfg.decline_full)


def reliability_components(crash_rate: float, startup_p95_ms: float, playback_rate: float,
                           fleet: dict, cfg: Config) -> tuple:
    """Gap to the fleet-wide figure for crashes, startup and playback, each 0..1."""
    fleet_crash = 1.0 - fleet["crash_free_rate"]
    crash = clamp01((crash_rate - fleet_crash) / cfg.crash_gap_full)
    startup = clamp01((startup_p95_ms - fleet["startup_p95_ms"]) / cfg.startup_gap_full_ms)
    playback = clamp01((playback_rate - fleet["playback_failure_rate"]) / cfg.playback_gap_full)
    return crash, startup, playback


def reliability_factor(crash_rate: float, startup_p95_ms: float, playback_rate: float,
                       fleet: dict, cfg: Config) -> float:
    parts = reliability_components(crash_rate, startup_p95_ms, playback_rate, fleet, cfg)
    return sum(weight * part for weight, part in zip(cfg.reliability_mix, parts))


def cost_factor(hours_per_1k: float, cfg: Config) -> float:
    """Log scale between the cost floor and ceiling."""
    if hours_per_1k <= cfg.cost_floor:
        return 0.0
    if hours_per_1k >= cfg.cost_ceiling:
        return 1.0
    low = math.log(cfg.cost_floor)
    return (math.log(hours_per_1k) - low) / (math.log(cfg.cost_ceiling) - low)


def security_factor(years_since_firmware: float, drm_level: str, cfg: Config) -> float:
    stale = clamp01(years_since_firmware / cfg.stale_firmware_full_years)
    weak_drm = 1.0 if drm_level == "software" else 0.0
    return cfg.security_mix[0] * stale + cfg.security_mix[1] * weak_drm


def capability_factor(blocked_count: int, feature_count: int) -> float:
    if feature_count <= 0:
        return 0.0
    return clamp01(blocked_count / feature_count)


def compute_factors(model: dict, fleet: dict, cfg: Config, structural: bool = True) -> dict:
    """All six factors for one model_summary row.

    structural=True leaves out sessions on a firmware flagged as a fixable
    regression. structural=False uses every session; it is kept only to show
    what the score would have said without that check.
    """
    if structural:
        crash_rate = 1.0 - model["structural_crash_free_rate"]
        startup = model["structural_startup_p95_ms"]
        playback = model["structural_playback_failure_rate"]
    else:
        crash_rate = 1.0 - model["crash_free_rate"]
        startup = model["startup_p95_ms"]
        playback = model["playback_failure_rate"]
    return {
        "low_reach": reach_factor(model["active_share"], cfg),
        "decline": decline_factor(model["trend_26w"], cfg),
        "reliability_gap": reliability_factor(crash_rate, startup, playback, fleet, cfg),
        "support_cost": cost_factor(model["support_hours_per_1k_devices"], cfg),
        "security_exposure": security_factor(model["years_since_firmware"], model["drm_level"], cfg),
        "capability_drag": capability_factor(model["blocked_feature_count"], fleet["platform_feature_count"]),
    }


def weighted_score(factors: dict, weights: dict) -> float:
    """0..100, one decimal. Tiers are assigned on this rounded value."""
    return round(100.0 * sum(weights[name] * factors[name] for name in FACTORS), 1)


def tier_for(score: float, cfg: Config) -> str:
    if score >= cfg.recommend_threshold:
        return TIER_RECOMMEND
    if score >= cfg.watch_threshold:
        return TIER_WATCH
    return TIER_KEEP


# --- guardrails --------------------------------------------------------------

def guardrail_state(model: dict, cfg: Config) -> dict:
    """Which guardrails apply to this model, whatever its score."""
    return {
        "reach": model["active_share"] >= cfg.reach_guardrail_share
        or model["viewing_share"] >= cfg.reach_guardrail_share,
        "commitment": model.get("commitment_through") is not None,
        "fix_first": model.get("regression_firmware") is not None,
    }


def reach_basis(model: dict, cfg: Config) -> str:
    """The share that puts a model above the reach guardrail, as a phrase."""
    if model["active_share"] >= cfg.reach_guardrail_share:
        return f"{fmt.share_pct(model['active_share'])} of active devices"
    return f"{fmt.share_pct(model['viewing_share'])} of viewing hours"


def apply_guardrails(score_tier: str, guards: dict) -> tuple:
    """Return (final tier, flags). A guardrail only ever lowers Recommend to Watch."""
    flags = []
    if guards["fix_first"]:
        flags.append(FLAG_FIX_FIRST)
    if score_tier == TIER_RECOMMEND:
        if guards["commitment"]:
            flags.append(FLAG_COMMITMENT)
        if guards["reach"]:
            flags.append(FLAG_REACH)
    tier = score_tier
    if score_tier == TIER_RECOMMEND and (guards["fix_first"] or guards["commitment"] or guards["reach"]):
        tier = TIER_WATCH
    return tier, flags


# --- plain-language reasons --------------------------------------------------

def model_facts(model: dict, fleet: dict, cfg: Config) -> dict:
    """One short factual phrase per factor, built from the model's own numbers."""
    trend = model["trend_26w"]
    if trend <= -0.005:
        trend_text = f"active devices down {abs(trend) * 100:.0f}% in 26 weeks"
    elif trend >= 0.005:
        trend_text = f"active devices up {trend * 100:.0f}% in 26 weeks"
    else:
        trend_text = "active devices flat over 26 weeks"

    crash, startup, _ = reliability_components(
        1.0 - model["structural_crash_free_rate"], model["structural_startup_p95_ms"],
        model["structural_playback_failure_rate"], fleet, cfg)
    if cfg.reliability_mix[1] * startup > cfg.reliability_mix[0] * crash:
        reliability_text = (f"startup p95 {fmt.seconds(model['structural_startup_p95_ms'])} "
                            f"against {fmt.seconds(fleet['startup_p95_ms'])} fleet-wide")
    else:
        reliability_text = (f"crash-free sessions {fmt.pct(model['structural_crash_free_rate'])} "
                            f"against {fmt.pct(fleet['crash_free_rate'])} fleet-wide")

    security_text = f"no OEM firmware update since {model['last_firmware_update'][:4]}"
    if model["drm_level"] == "software":
        security_text += " and software-only DRM"

    return {
        "low_reach": f"{fmt.share_pct(model['active_share'])} of active devices",
        "decline": trend_text,
        "reliability_gap": reliability_text,
        "support_cost": (f"{fmt.hours_per_1k(model['support_hours_per_1k_devices'])} support hours "
                         "per 1,000 devices each quarter"),
        "security_exposure": security_text,
        "capability_drag": (f"cannot run {model['blocked_feature_count']} of "
                            f"{fleet['platform_feature_count']} platform features"),
    }


def _top_drivers(contributions: dict, facts: dict, count: int = 3) -> str:
    ranked = sorted(FACTORS, key=lambda name: (-contributions[name], FACTORS.index(name)))
    chosen = [facts[name] for name in ranked[:count] if contributions[name] > 0]
    return "; ".join(chosen)


def build_reason(model: dict, fleet: dict, cfg: Config, row: dict) -> str:
    facts = model_facts(model, fleet, cfg)
    drivers = _top_drivers(row["contributions"], facts)
    sentences = []

    if FLAG_FIX_FIRST in row["flags"]:
        sentence = (
            f"Fix first. Firmware {model['regression_firmware']} crashes in "
            f"{fmt.pct(model['regression_crash_rate'])} of sessions against "
            f"{fmt.pct(model['regression_crash_rate_rest'])} on the other versions of this model. "
            "Fix or roll back that firmware, then re-score."
        )
        if row["score_raw"] != row["score"]:
            sentence += (f" Counting that firmware would lift the score from {row['score']:.1f} to "
                         f"{row['score_raw']:.1f} ({tier_for(row['score_raw'], cfg)}).")
        sentences.append(sentence)

    if FLAG_COMMITMENT in row["flags"]:
        through = date.fromisoformat(model["commitment_through"])
        sentences.append(
            f"Blocked by commitment. The score ({row['score']:.1f}) supports end of support, but the "
            f"agreement with {model['commitment_partner']} runs through {fmt.long_date(through.isoformat())}. "
            f"Earliest end-of-support date: {fmt.long_date((through + timedelta(days=1)).isoformat())}."
        )

    if FLAG_REACH in row["flags"]:
        sentences.append(
            f"Protected by reach. {reach_basis(model, cfg)} is above the "
            f"{fmt.share_pct(cfg.reach_guardrail_share)} guardrail, so this model is not recommended at any "
            f"score. The score alone ({row['score']:.1f}) would recommend end of support."
        )

    if sentences:
        if drivers:
            sentences.append(f"Main drivers: {drivers}.")
        return " ".join(sentences)

    if row["tier"] == TIER_RECOMMEND:
        return f"Recommend end of support. Main drivers: {drivers}."
    if row["tier"] == TIER_WATCH:
        return (f"Watch. Score {row['score']:.1f} is below the recommend threshold of "
                f"{cfg.recommend_threshold:.0f}. Main drivers: {drivers}.")
    capability = ("runs every platform feature" if model["blocked_feature_count"] == 0
                  else facts["capability_drag"])
    return (f"Keep. {facts['low_reach']}; crash-free sessions "
            f"{fmt.pct(model['structural_crash_free_rate'])}; {capability}.")


# --- fleet impact ------------------------------------------------------------

def _sdk_generation(version: str) -> int:
    return int(version.split(".")[0])


def fleet_impact(model_ids: list, models: dict, fleet: dict, cfg: Config) -> dict:
    """What changes fleet-wide if support ends for the given models."""
    chosen = [models[model_id] for model_id in model_ids]
    devices = sum(m["active_devices"] for m in chosen)
    viewing = sum(m["viewing_hours_4w"] for m in chosen)
    sessions = sum(m["sessions_weighted"] for m in chosen)
    crashes = sum(m["crashes_weighted"] for m in chosen)
    playback = sum(m["playback_errors_weighted"] for m in chosen)
    eng = sum(m["eng_hours_per_quarter"] for m in chosen)
    lab = sum(m["lab_hours_per_quarter"] for m in chosen)

    remaining_sessions = fleet["sessions_weighted"] - sessions
    if remaining_sessions > 0:
        crash_free_after = 1.0 - (fleet["crashes_weighted"] - crashes) / remaining_sessions
        playback_after = (fleet["playback_errors_weighted"] - playback) / remaining_sessions
    else:  # the whole fleet is on the list, so there is no "after" to measure
        crash_free_after = fleet["crash_free_rate"]
        playback_after = fleet["playback_failure_rate"]

    remaining = [m for m in models.values() if m["model_id"] not in set(model_ids)]
    generations_before = {_sdk_generation(m["max_sdk_version"]) for m in models.values()}
    generations_after = {_sdk_generation(m["max_sdk_version"]) for m in remaining}
    oldest_after = min(generations_after) if generations_after else None
    holders = sorted(
        (m for m in remaining if _sdk_generation(m["max_sdk_version"]) == oldest_after),
        key=lambda m: (-m["active_devices"], m["model_id"]),
    )

    return {
        "models": len(chosen),
        "active_devices": devices,
        "active_share": devices / fleet["active_devices"],
        "viewing_share": viewing / fleet["viewing_hours_4w"],
        "eng_hours_per_quarter": eng,
        "lab_hours_per_quarter": lab,
        "support_hours_per_quarter": eng + lab,
        "freeze_hours_saved_per_quarter": round(eng * (1.0 - cfg.freeze_retained_eng_share)) + lab,
        "crash_free_before": fleet["crash_free_rate"],
        "crash_free_after": crash_free_after,
        "playback_failure_before": fleet["playback_failure_rate"],
        "playback_failure_after": playback_after,
        "sdk_generations_retired": sorted(generations_before - generations_after),
        "oldest_sdk_generation_after": oldest_after,
        "oldest_sdk_holders": [m["model_id"] for m in holders],
    }


# --- orchestration -----------------------------------------------------------

def _round_map(values: dict, digits: int) -> dict:
    return {key: round(value, digits) for key, value in values.items()}


def _public_model(model: dict, factors: dict, factors_raw: dict, guards: dict, facts: dict) -> dict:
    """The per-model record written to results.json."""
    regression = None
    if model.get("regression_firmware") is not None:
        regression = {
            "firmware_version": model["regression_firmware"],
            "first_seen": model["regression_first_seen"],
            "crash_rate": round(model["regression_crash_rate"], 5),
            "crash_rate_rest": round(model["regression_crash_rate_rest"], 5),
            "z_score": round(model["regression_z_score"], 2),
        }
    commitment = None
    if model.get("commitment_through") is not None:
        commitment = {"partner": model["commitment_partner"], "support_through": model["commitment_through"]}
    blocked = [name for name in (model.get("blocked_features") or "").split("; ") if name]
    return {
        "model_id": model["model_id"],
        "model_name": model["model_name"],
        "oem": model["oem"],
        "device_type": model["device_type"],
        "launch_year": model["launch_year"],
        "os_family": model["os_family"],
        "chipset_vendor": model["chipset_vendor"],
        "chipset_family": model["chipset_family"],
        "ram_mb": model["ram_mb"],
        "max_sdk_version": model["max_sdk_version"],
        "drm_level": model["drm_level"],
        "last_firmware_update": model["last_firmware_update"],
        "oem_support_status": model["oem_support_status"],
        "years_since_firmware": round(model["years_since_firmware"], 2),
        "active_devices": model["active_devices"],
        "active_share": round(model["active_share"], 6),
        "viewing_hours_4w": model["viewing_hours_4w"],
        "viewing_share": round(model["viewing_share"], 6),
        "trend_26w": round(model["trend_26w"], 4),
        "sampled_sessions": model["sampled_sessions"],
        "sessions_weighted": model["sessions_weighted"],
        "crashes_weighted": model["crashes_weighted"],
        "playback_errors_weighted": model["playback_errors_weighted"],
        "crash_free_rate": round(model["crash_free_rate"], 5),
        "playback_failure_rate": round(model["playback_failure_rate"], 5),
        "startup_p50_ms": round(model["startup_p50_ms"], 1),
        "startup_p95_ms": round(model["startup_p95_ms"], 1),
        "rebuffer_ratio": round(model["rebuffer_ratio"], 5),
        "structural_crash_free_rate": round(model["structural_crash_free_rate"], 5),
        "structural_playback_failure_rate": round(model["structural_playback_failure_rate"], 5),
        "structural_startup_p95_ms": round(model["structural_startup_p95_ms"], 1),
        "eng_hours_per_quarter": model["eng_hours_per_quarter"],
        "lab_hours_per_quarter": model["lab_hours_per_quarter"],
        "support_hours_per_quarter": model["support_hours_per_quarter"],
        "support_hours_per_1k_devices": round(model["support_hours_per_1k_devices"], 3),
        "open_defects": model["open_defects"],
        "blocked_feature_count": model["blocked_feature_count"],
        "blocked_features": blocked,
        "regression": regression,
        "commitment": commitment,
        "guardrails": guards,
        "factors": _round_map(factors, 3),
        "factors_raw": _round_map(factors_raw, 3),
        "facts": facts,
    }


def score_fleet(tables: dict, cfg: Config = DEFAULT_CONFIG, scenarios: tuple = SCENARIOS,
                seed: int | None = None) -> dict:
    """Score every model under every scenario and assemble the full result."""
    fleet = dict(tables["fleet_kpis"][0])
    summary = {row["model_id"]: row for row in tables["model_summary"]}

    factors = {mid: compute_factors(m, fleet, cfg, structural=True) for mid, m in summary.items()}
    factors_raw = {mid: compute_factors(m, fleet, cfg, structural=False) for mid, m in summary.items()}
    guards = {mid: guardrail_state(m, cfg) for mid, m in summary.items()}

    scenario_results = []
    recommended_in = {mid: [] for mid in summary}
    for scenario in scenarios:
        weights = scenario.weight_map()
        rows = []
        for mid, model in summary.items():
            score = weighted_score(factors[mid], weights)
            score_raw = weighted_score(factors_raw[mid], weights)
            score_tier = tier_for(score, cfg)
            tier, flags = apply_guardrails(score_tier, guards[mid])
            naive_tier = tier_for(score_raw, cfg)
            row = {
                "model_id": mid,
                "score": score,
                "score_raw": score_raw,
                "score_tier": score_tier,
                # What a score with no guardrails and no regression check would say.
                "naive_tier": naive_tier,
                "tier": tier,
                "flags": flags,
                "changed_by_guardrail": naive_tier == TIER_RECOMMEND and tier != TIER_RECOMMEND,
                "contributions": {name: round(100.0 * weights[name] * factors[mid][name], 1)
                                  for name in FACTORS},
            }
            row["reason"] = build_reason(model, fleet, cfg, row)
            rows.append(row)
            if tier == TIER_RECOMMEND:
                recommended_in[mid].append(scenario.id)
        rows.sort(key=lambda r: (-r["score"], r["model_id"]))
        recommended = [r["model_id"] for r in rows if r["tier"] == TIER_RECOMMEND]
        scenario_results.append({
            "id": scenario.id,
            "name": scenario.name,
            "intent": scenario.intent,
            "weights": weights,
            "rows": rows,
            "recommended": recommended,
            "tier_counts": {
                TIER_RECOMMEND: len(recommended),
                TIER_WATCH: sum(1 for r in rows if r["tier"] == TIER_WATCH),
                TIER_KEEP: sum(1 for r in rows if r["tier"] == TIER_KEEP),
            },
            "impact": fleet_impact(recommended, summary, fleet, cfg),
        })

    scenario_count = len(scenarios)
    robust = sorted(mid for mid, ids in recommended_in.items() if len(ids) == scenario_count)
    sensitive = sorted(mid for mid, ids in recommended_in.items() if 0 < len(ids) < scenario_count)

    # Support hours are the least certain input. Which recommendations in the
    # default scenario would not survive the recorded hours being double the
    # real figure?
    default = next((s for s in scenario_results if s["id"] == DEFAULT_SCENARIO), scenario_results[0])
    cost_halved_drops = []
    for mid in default["recommended"]:
        adjusted = dict(factors[mid])
        adjusted["support_cost"] = cost_factor(summary[mid]["support_hours_per_1k_devices"] / 2.0, cfg)
        adjusted_score = weighted_score(adjusted, default["weights"])
        if tier_for(adjusted_score, cfg) != TIER_RECOMMEND:
            cost_halved_drops.append({"model_id": mid, "score": adjusted_score})

    models = [_public_model(summary[mid], factors[mid], factors_raw[mid], guards[mid],
                            model_facts(summary[mid], fleet, cfg))
              for mid in sorted(summary)]

    regression_ids = [m["model_id"] for m in models if m["regression"]]
    weekly = {mid: [
        {"week_index": row["week_index"], "sampled_sessions": row["sampled_sessions"],
         "crash_rate": round(row["crash_rate"], 5),
         "regression_firmware_share": round(row["regression_firmware_share"], 4)}
        for row in tables["weekly_health"] if row["model_id"] == mid
    ] for mid in regression_ids}
    firmware = {}
    for row in tables["firmware_health"]:
        firmware.setdefault(row["model_id"], []).append({
            "firmware_version": row["firmware_version"],
            "first_seen": row["first_seen"],
            "sampled_sessions": row["sampled_sessions"],
            "session_share": round(row["session_share"], 4),
            "crash_rate": round(row["crash_rate"], 5),
            "playback_failure_rate": round(row["playback_failure_rate"], 5),
            "startup_p95_ms": round(row["startup_p95_ms"], 1),
        })

    groups = {}
    for row in tables["group_health"]:
        groups.setdefault(row["dimension"], []).append({
            "group_name": row["group_name"],
            "models": row["models"],
            "sampled_sessions": row["sampled_sessions"],
            "crash_free_rate": round(row["crash_free_rate"], 5),
            "playback_failure_rate": round(row["playback_failure_rate"], 5),
            "startup_p50_ms": row["startup_p50_ms"],
            "startup_p95_ms": row["startup_p95_ms"],
        })

    return {
        "meta": {
            "synthetic": True,
            "seed": seed,
            "window_start": cfg.window_start.isoformat(),
            "window_end": cfg.window_end.isoformat(),
            "as_of": cfg.as_of.isoformat(),
            "weeks": cfg.weeks,
            "default_scenario": default["id"],
            "factors": [{"id": name, "label": FACTOR_LABELS[name], "short": FACTOR_SHORT_LABELS[name]}
                        for name in FACTORS],
            "config": cfg.as_public_dict(),
        },
        "fleet": {
            "models": fleet["models"],
            "active_devices": fleet["active_devices"],
            "viewing_hours_week": fleet["viewing_hours_week"],
            "viewing_hours_4w": fleet["viewing_hours_4w"],
            "sampled_sessions": fleet["sampled_sessions"],
            "sessions_weighted": fleet["sessions_weighted"],
            "crashes_weighted": fleet["crashes_weighted"],
            "playback_errors_weighted": fleet["playback_errors_weighted"],
            "crash_free_rate": round(fleet["crash_free_rate"], 5),
            "playback_failure_rate": round(fleet["playback_failure_rate"], 5),
            "startup_p50_ms": fleet["startup_p50_ms"],
            "startup_p95_ms": fleet["startup_p95_ms"],
            "rebuffer_ratio": round(fleet["rebuffer_ratio"], 5),
            "platform_feature_count": fleet["platform_feature_count"],
        },
        "models": models,
        "groups": groups,
        "firmware": firmware,
        "weekly": weekly,
        "scenarios": scenario_results,
        "sensitivity": {
            "recommended_in": {mid: ids for mid, ids in sorted(recommended_in.items()) if ids},
            "robust": robust,
            "sensitive": sensitive,
            "cost_halved": {"scenario": default["id"], "drops": cost_halved_drops},
        },
    }
