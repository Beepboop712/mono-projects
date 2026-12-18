"""Scoring, guardrails and sensitivity, on small hand-built inputs."""

from __future__ import annotations

import pytest

from fleet_eos.config import (
    DEFAULT_CONFIG,
    FACTORS,
    FLAG_COMMITMENT,
    FLAG_FIX_FIRST,
    FLAG_REACH,
    SCENARIOS,
    TIER_KEEP,
    TIER_RECOMMEND,
    TIER_WATCH,
    Scenario,
)
from fleet_eos.scoring import (
    apply_guardrails,
    capability_factor,
    cost_factor,
    decline_factor,
    fleet_impact,
    reach_factor,
    reliability_factor,
    score_fleet,
    security_factor,
    tier_for,
    weighted_score,
)

CFG = DEFAULT_CONFIG

FLEET = {
    "models": 3, "active_devices": 1_000_000, "viewing_hours_week": 10_000_000, "viewing_hours_4w": 40_000_000,
    "sampled_sessions": 9000, "sessions_weighted": 1_000_000, "crashes_weighted": 10_000,
    "playback_errors_weighted": 9_000, "crash_free_rate": 0.99, "playback_failure_rate": 0.009,
    "startup_p50_ms": 2000, "startup_p95_ms": 5000, "rebuffer_ratio": 0.007, "platform_feature_count": 8,
}


def make_model(model_id: str, **overrides) -> dict:
    """A healthy mid-size model_summary row. Tests override what they need."""
    row = {
        "model_id": model_id, "oem": "Maker", "model_name": f"Maker {model_id}", "device_type": "smart TV",
        "launch_year": 2021, "chipset_vendor": "Vendor", "chipset_family": "Vendor F1", "chipset_model": "F1-1",
        "chipset_tier": "mid", "ram_mb": 2048, "os_family": "OS-A", "os_version": "1.0",
        "max_sdk_version": "6.2", "supports_hevc": True, "supports_av1": True, "supports_hdr": True,
        "drm_level": "hardware", "last_firmware_update": "2026-06-14", "oem_support_status": "active",
        "years_since_firmware": 0.5,
        "active_devices": 9_000, "active_share": 0.009, "viewing_hours_4w": 360_000, "viewing_share": 0.009,
        "trend_26w": 0.0,
        "sampled_sessions": 3000, "sessions_weighted": 300_000, "crashes_weighted": 3_000,
        "playback_errors_weighted": 2_700,
        "crash_free_rate": 0.99, "playback_failure_rate": 0.009, "startup_p50_ms": 2000.0,
        "startup_p95_ms": 5000.0, "rebuffer_ratio": 0.007,
        "structural_crash_free_rate": 0.99, "structural_playback_failure_rate": 0.009,
        "structural_startup_p95_ms": 5000.0,
        "regression_firmware": None, "regression_first_seen": None, "regression_crash_rate": None,
        "regression_crash_rate_rest": None, "regression_z_score": None,
        "eng_hours_per_quarter": 1, "cert_lab_hours_per_release": 0, "lab_hours_per_quarter": 0,
        "support_hours_per_quarter": 1, "support_hours_per_1k_devices": 0.05,
        "open_defects": 1, "blocked_feature_count": 0, "blocked_features": "",
        "commitment_through": None, "commitment_partner": None,
    }
    row.update(overrides)
    return row


# A model with every factor at its maximum.
CANDIDATE = dict(
    active_devices=400, active_share=0.0004, viewing_share=0.0004, viewing_hours_4w=16_000, trend_26w=-0.45,
    crash_free_rate=0.95, structural_crash_free_rate=0.95, startup_p95_ms=14_000.0,
    structural_startup_p95_ms=14_000.0, playback_failure_rate=0.03, structural_playback_failure_rate=0.03,
    support_hours_per_1k_devices=20.0, eng_hours_per_quarter=8, support_hours_per_quarter=8,
    years_since_firmware=7.0, last_firmware_update="2019-12-14", drm_level="software",
    blocked_feature_count=8, max_sdk_version="3.4",
)


def tables_for(*models) -> dict:
    return {"model_summary": list(models), "fleet_kpis": [dict(FLEET)], "weekly_health": [],
            "firmware_health": [], "group_health": []}


def only(*factor_weights) -> tuple:
    """Weights for a test scenario, in FACTORS order."""
    assert len(factor_weights) == len(FACTORS)
    return tuple(factor_weights)


def test_factor_scales_hit_their_anchors():
    assert reach_factor(CFG.reach_floor_share, CFG) == 1.0
    assert reach_factor(CFG.reach_ceiling_share, CFG) == 0.0
    assert 0.0 < reach_factor(0.01, CFG) < reach_factor(0.001, CFG) < 1.0
    assert decline_factor(0.05, CFG) == 0.0
    assert decline_factor(-0.20, CFG) == pytest.approx(0.5)
    assert decline_factor(-0.80, CFG) == 1.0
    assert cost_factor(CFG.cost_floor, CFG) == 0.0
    assert cost_factor(1.0, CFG) == pytest.approx(0.5)  # geometric midpoint of 0.1 and 10
    assert cost_factor(50.0, CFG) == 1.0
    assert security_factor(0.0, "hardware", CFG) == 0.0
    assert security_factor(10.0, "software", CFG) == pytest.approx(1.0)
    assert security_factor(2.5, "hardware", CFG) == pytest.approx(0.35)
    assert capability_factor(4, 8) == 0.5
    assert capability_factor(3, 0) == 0.0


def test_reliability_factor_is_a_gap_to_the_fleet():
    assert reliability_factor(0.01, 5000, 0.009, FLEET, CFG) == 0.0  # equal to the fleet
    assert reliability_factor(0.005, 3000, 0.001, FLEET, CFG) == 0.0  # better than the fleet is not a bonus
    assert reliability_factor(0.04, 13_000, 0.029, FLEET, CFG) == pytest.approx(1.0)
    assert reliability_factor(0.025, 5000, 0.009, FLEET, CFG) == pytest.approx(0.25)  # half the crash gap


def test_tier_thresholds():
    assert tier_for(CFG.recommend_threshold, CFG) == TIER_RECOMMEND
    assert tier_for(CFG.recommend_threshold - 0.1, CFG) == TIER_WATCH
    assert tier_for(CFG.watch_threshold, CFG) == TIER_WATCH
    assert tier_for(CFG.watch_threshold - 0.1, CFG) == TIER_KEEP


def test_score_is_the_weighted_sum_of_factors():
    factors = dict(zip(FACTORS, (1.0, 0.5, 0.0, 0.25, 1.0, 0.0)))
    weights = dict(zip(FACTORS, (0.25, 0.10, 0.20, 0.20, 0.15, 0.10)))
    assert weighted_score(factors, weights) == pytest.approx(25 + 5 + 0 + 5 + 15 + 0)


def test_every_shipped_scenario_sums_to_one():
    for scenario in SCENARIOS:
        assert sum(scenario.weights) == pytest.approx(1.0)
        assert len(scenario.weights) == len(FACTORS)


def test_guardrails_only_ever_lower_recommend_to_watch():
    clear = {"reach": False, "commitment": False, "fix_first": False}
    assert apply_guardrails(TIER_RECOMMEND, clear) == (TIER_RECOMMEND, [])
    assert apply_guardrails(TIER_RECOMMEND, dict(clear, reach=True)) == (TIER_WATCH, [FLAG_REACH])
    assert apply_guardrails(TIER_RECOMMEND, dict(clear, commitment=True)) == (TIER_WATCH, [FLAG_COMMITMENT])
    assert apply_guardrails(TIER_RECOMMEND, dict(clear, fix_first=True)) == (TIER_WATCH, [FLAG_FIX_FIRST])
    everything = {"reach": True, "commitment": True, "fix_first": True}
    assert apply_guardrails(TIER_KEEP, everything) == (TIER_KEEP, [FLAG_FIX_FIRST])
    assert apply_guardrails(TIER_WATCH, everything) == (TIER_WATCH, [FLAG_FIX_FIRST])


def test_clear_candidate_is_recommended_with_a_reason():
    results = score_fleet(tables_for(make_model("X", **CANDIDATE), make_model("OK")))
    for scenario in results["scenarios"]:
        rows = {r["model_id"]: r for r in scenario["rows"]}
        assert rows["X"]["score"] == 100.0
        assert rows["X"]["tier"] == TIER_RECOMMEND
        assert rows["X"]["flags"] == []
        assert rows["X"]["reason"].startswith("Recommend end of support.")
        assert rows["OK"]["tier"] == TIER_KEEP
        assert rows["OK"]["reason"].startswith("Keep.")
    assert results["sensitivity"]["robust"] == ["X"]
    assert results["sensitivity"]["sensitive"] == []


def test_reach_guardrail_blocks_a_high_score():
    no_reach = Scenario("s", "No reach weight", "", only(0, 0.2, 0.2, 0.2, 0.2, 0.2))
    big = make_model("BIG", **dict(CANDIDATE, active_share=0.02, viewing_share=0.02, active_devices=20_000))
    row = score_fleet(tables_for(big), scenarios=(no_reach,))["scenarios"][0]["rows"][0]
    assert row["score_tier"] == TIER_RECOMMEND
    assert row["tier"] == TIER_WATCH
    assert row["flags"] == [FLAG_REACH]
    assert row["changed_by_guardrail"] is True
    assert "2.0% of active devices is above the 1.0% guardrail" in row["reason"]


def test_reach_guardrail_also_counts_viewing_hours():
    no_reach = Scenario("s", "No reach weight", "", only(0, 0.2, 0.2, 0.2, 0.2, 0.2))
    watched = make_model("HRS", **dict(CANDIDATE, active_share=0.005, viewing_share=0.02))
    row = score_fleet(tables_for(watched), scenarios=(no_reach,))["scenarios"][0]["rows"][0]
    assert row["tier"] == TIER_WATCH
    assert row["flags"] == [FLAG_REACH]
    assert "2.0% of viewing hours" in row["reason"]


def test_commitment_blocks_until_it_ends():
    held = make_model("HELD", **dict(CANDIDATE, commitment_through="2027-12-31", commitment_partner="Partner X"))
    results = score_fleet(tables_for(held))
    for scenario in results["scenarios"]:
        row = scenario["rows"][0]
        assert row["score_tier"] == TIER_RECOMMEND
        assert row["tier"] == TIER_WATCH
        assert row["flags"] == [FLAG_COMMITMENT]
    reason = results["scenarios"][0]["rows"][0]["reason"]
    assert "Partner X" in reason and "31 Dec 2027" in reason and "1 Jan 2028" in reason
    assert results["sensitivity"]["robust"] == []


def test_fix_first_scores_without_the_bad_firmware_and_is_never_recommended():
    regression = dict(
        regression_firmware="9.9", regression_first_seen="2026-09-01", regression_crash_rate=0.12,
        regression_crash_rate_rest=0.008, regression_z_score=12.0,
        crash_free_rate=0.93, structural_crash_free_rate=0.992,
    )
    # Tiny, shrinking and expensive, but the hardware itself is healthy.
    model = make_model("FIX", **dict(regression, active_share=0.0004, viewing_share=0.0004,
                                     trend_26w=-0.45, support_hours_per_1k_devices=20.0))
    cost_heavy = Scenario("s", "Cost and reach", "", only(0.4, 0.1, 0.1, 0.4, 0, 0))
    row = score_fleet(tables_for(model), scenarios=(cost_heavy,))["scenarios"][0]["rows"][0]
    assert row["score"] == 90.0  # reach 40 + decline 10 + cost 40, reliability gap 0 without firmware 9.9
    assert row["score_raw"] > row["score"]  # counting every session adds a reliability gap
    assert row["score_tier"] == TIER_RECOMMEND
    assert row["tier"] == TIER_WATCH
    assert row["flags"] == [FLAG_FIX_FIRST]
    assert row["reason"].startswith("Fix first. Firmware 9.9 crashes in 12.0% of sessions against 0.8%")

    healthy = make_model("FINE", **regression)
    row = score_fleet(tables_for(healthy))["scenarios"][0]["rows"][0]
    assert row["tier"] == TIER_KEEP
    assert row["flags"] == [FLAG_FIX_FIRST]


def test_naive_tier_shows_what_the_regression_check_changed():
    regression = dict(
        regression_firmware="9.9", regression_first_seen="2026-09-01", regression_crash_rate=0.12,
        regression_crash_rate_rest=0.008, regression_z_score=12.0,
        crash_free_rate=0.93, structural_crash_free_rate=0.992,
    )
    reliability_only = Scenario("s", "Reliability only", "", only(0, 0, 1, 0, 0, 0))
    row = score_fleet(tables_for(make_model("FIX", **regression)),
                      scenarios=(reliability_only,))["scenarios"][0]["rows"][0]
    assert row["score"] == 0.0
    assert row["score_raw"] == 50.0  # crash gap of 6 points saturates the crash half of the factor
    assert row["naive_tier"] == TIER_WATCH
    assert row["changed_by_guardrail"] is False  # the naive score did not recommend it either


def test_robust_and_sensitive_classification():
    reach_only = Scenario("reach", "Reach only", "", only(1, 0, 0, 0, 0, 0))
    cost_only = Scenario("cost", "Cost only", "", only(0, 0, 0, 1, 0, 0))
    both = make_model("BOTH", active_share=0.0004, viewing_share=0.0004, support_hours_per_1k_devices=20.0)
    reach = make_model("REACH", active_share=0.0004, viewing_share=0.0004)
    neither = make_model("NEITHER")
    results = score_fleet(tables_for(both, reach, neither), scenarios=(reach_only, cost_only))
    assert results["sensitivity"]["robust"] == ["BOTH"]
    assert results["sensitivity"]["sensitive"] == ["REACH"]
    assert results["sensitivity"]["recommended_in"] == {"BOTH": ["reach", "cost"], "REACH": ["reach"]}
    assert [s["recommended"] for s in results["scenarios"]] == [["BOTH", "REACH"], ["BOTH"]]


def test_cost_halving_check_names_recommendations_that_depend_on_cost():
    cost_driven = Scenario("balanced", "Balanced", "", only(0, 0, 0, 1, 0, 0))
    # 1.6 hours per 1,000 devices scores 60.2. At half the hours it scores 45.2.
    fragile = make_model("FRAGILE", support_hours_per_1k_devices=1.6)
    solid = make_model("SOLID", support_hours_per_1k_devices=40.0)
    results = score_fleet(tables_for(fragile, solid), scenarios=(cost_driven,))
    assert results["scenarios"][0]["recommended"] == ["SOLID", "FRAGILE"]
    drops = results["sensitivity"]["cost_halved"]["drops"]
    assert [d["model_id"] for d in drops] == ["FRAGILE"]
    assert drops[0]["score"] < CFG.recommend_threshold


def test_fleet_impact_arithmetic():
    old = make_model("OLD", max_sdk_version="3.4", active_devices=10_000, viewing_hours_4w=400_000,
                     sessions_weighted=100_000, crashes_weighted=5_000, playback_errors_weighted=2_000,
                     eng_hours_per_quarter=200, lab_hours_per_quarter=40)
    new = make_model("NEW", max_sdk_version="6.2", active_devices=990_000)
    models = {"OLD": old, "NEW": new}
    impact = fleet_impact(["OLD"], models, FLEET, CFG)
    assert impact["models"] == 1
    assert impact["active_share"] == pytest.approx(0.01)
    assert impact["viewing_share"] == pytest.approx(0.01)
    assert impact["support_hours_per_quarter"] == 240
    assert impact["freeze_hours_saved_per_quarter"] == 150 + 40  # keeps 25% of engineering hours
    assert impact["crash_free_after"] == pytest.approx(1 - (10_000 - 5_000) / (1_000_000 - 100_000))
    assert impact["sdk_generations_retired"] == [3]
    assert impact["oldest_sdk_generation_after"] == 6
    everything = fleet_impact(["OLD", "NEW"], models, dict(FLEET, sessions_weighted=400_000), CFG)
    assert everything["crash_free_after"] == FLEET["crash_free_rate"]  # nothing left to measure
    assert everything["oldest_sdk_generation_after"] is None
    nothing = fleet_impact([], models, FLEET, CFG)
    assert nothing["crash_free_after"] == pytest.approx(FLEET["crash_free_rate"])
    assert nothing["sdk_generations_retired"] == []
    assert nothing["oldest_sdk_holders"] == ["OLD"]
