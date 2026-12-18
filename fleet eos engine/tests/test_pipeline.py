"""End to end: the engine must rediscover the planted patterns from telemetry alone."""

from __future__ import annotations

import json

import pytest
from conftest import default_scenario, rows_by_id

from fleet_eos import pipeline
from fleet_eos.cli import main
from fleet_eos.config import (
    FLAG_COMMITMENT,
    FLAG_FIX_FIRST,
    FLAG_REACH,
    TIER_KEEP,
    TIER_RECOMMEND,
    TIER_WATCH,
)


def _check_planted_patterns(results: dict, planted: dict) -> None:
    models = {m["model_id"]: m for m in results["models"]}
    fix_id = planted["fix_first"]["model_id"]

    # 5. exactly one fixable regression, on the planted model and firmware
    regressions = {mid: m["regression"] for mid, m in models.items() if m["regression"]}
    assert list(regressions) == [fix_id]
    assert regressions[fix_id]["firmware_version"] == planted["fix_first"]["firmware_version"]
    assert models[fix_id]["structural_crash_free_rate"] > models[fix_id]["crash_free_rate"] + 0.015

    for scenario in results["scenarios"]:
        rows = rows_by_id(scenario)
        recommended = set(scenario["recommended"])
        # 2. clear candidates are recommended under every weighting
        assert set(planted["clear_candidates"]) <= recommended, scenario["id"]
        # 3. high-reach models are never recommended
        assert not recommended & set(planted["reach_protected"]), scenario["id"]
        # 4. the contract model is never recommended
        assert not recommended & set(planted["commitment_blocked"]), scenario["id"]
        # 5. the fix-first model is flagged and never recommended
        assert FLAG_FIX_FIRST in rows[fix_id]["flags"], scenario["id"]
        assert rows[fix_id]["tier"] != TIER_RECOMMEND, scenario["id"]
        for row in scenario["rows"]:
            assert row["tier"] in (TIER_RECOMMEND, TIER_WATCH, TIER_KEEP)
            assert row["reason"]

    rows = rows_by_id(default_scenario(results))
    for mid in planted["commitment_blocked"]:
        assert rows[mid]["flags"] == [FLAG_COMMITMENT]
        assert rows[mid]["changed_by_guardrail"]
    # 3. a reach guardrail binds for at least one protected model in at least one weighting
    bound = {row["model_id"] for s in results["scenarios"] for row in s["rows"] if FLAG_REACH in row["flags"]}
    assert bound and bound <= set(planted["reach_protected"])
    # 5. without the regression check the default weighting would have recommended it
    assert rows[fix_id]["naive_tier"] == TIER_RECOMMEND
    assert rows[fix_id]["score_raw"] > rows[fix_id]["score"]

    # 1. old low-memory models on the oldest SDK are slower and crash more than the fleet
    legacy = [m for m in models.values() if m["ram_mb"] <= 768 and m["max_sdk_version"].startswith("3.")]
    assert len(legacy) >= 8
    for model in legacy:
        assert model["crash_free_rate"] < results["fleet"]["crash_free_rate"] - 0.015
        assert model["startup_p95_ms"] > results["fleet"]["startup_p95_ms"] + 3000

    # 6. the weak chipset family has the worst playback failure rate
    families = {g["group_name"]: g["playback_failure_rate"] for g in results["groups"]["chipset_family"]}
    assert max(families, key=families.get) == planted["weak_chipset_family"]

    # robust and sensitive recommendations both exist
    assert set(planted["clear_candidates"]) <= set(results["sensitivity"]["robust"])
    assert results["sensitivity"]["sensitive"]


def test_planted_patterns_are_found(pipeline_run):
    _check_planted_patterns(pipeline_run["results"], pipeline_run["planted"])


@pytest.mark.parametrize("seed", [1, 2])
def test_planted_patterns_are_found_with_other_seeds(seed, tmp_path):
    results = pipeline.run(tmp_path / "out", tmp_path / "docs", seed=seed)
    planted = json.loads((tmp_path / "out" / "data" / "planted_patterns.json").read_text(encoding="utf-8"))
    _check_planted_patterns(results, planted)


def test_engine_never_reads_the_planted_labels():
    """The planted labels are for tests. Only the generator may touch the label file or the label table."""
    from conftest import ROOT

    for path in sorted((ROOT / "src" / "fleet_eos").glob("*.py")) + sorted((ROOT / "sql").glob("*.sql")):
        if path.name == "generate.py":
            continue
        text = path.read_text(encoding="utf-8")
        assert "planted_patterns" not in text, path.name
        assert "PLANTED" not in text, path.name


def test_default_scenario_has_one_example_of_each_guardrail(pipeline_run):
    changed = [r for r in default_scenario(pipeline_run["results"])["rows"] if r["changed_by_guardrail"]]
    flags = sorted(flag for r in changed for flag in r["flags"])
    assert flags == sorted([FLAG_COMMITMENT, FLAG_FIX_FIRST, FLAG_REACH])


def test_impact_matches_the_recommended_list(pipeline_run):
    results = pipeline_run["results"]
    models = {m["model_id"]: m for m in results["models"]}
    for scenario in results["scenarios"]:
        impact = scenario["impact"]
        chosen = [models[mid] for mid in scenario["recommended"]]
        assert impact["models"] == len(chosen) == scenario["tier_counts"][TIER_RECOMMEND]
        assert impact["active_devices"] == sum(m["active_devices"] for m in chosen)
        assert impact["support_hours_per_quarter"] == sum(m["support_hours_per_quarter"] for m in chosen)
        assert 0 < impact["active_share"] < 0.05
        assert impact["crash_free_after"] > impact["crash_free_before"]
        assert sum(scenario["tier_counts"].values()) == len(models)


def test_results_file_is_labeled_synthetic(pipeline_run):
    results = json.loads((pipeline_run["out"] / "results.json").read_text(encoding="utf-8"))
    assert results["meta"]["synthetic"] is True
    assert results["meta"]["seed"] == 7
    assert len(results["models"]) == 50
    assert [s["id"] for s in results["scenarios"]] == ["balanced", "member_first", "cost_first", "security_first"]


def test_cli_steps_run_one_by_one(tmp_path, capsys):
    out, docs = str(tmp_path / "out"), str(tmp_path / "docs")
    assert main(["generate", "--out", out, "--seed", "5"]) == 0
    assert main(["analyze", "--out", out]) == 0
    assert main(["score", "--out", out]) == 0
    assert main(["report", "--out", out, "--docs", docs]) == 0
    printed = capsys.readouterr().out
    assert "synthetic data, seed 5" in printed
    assert (tmp_path / "docs" / "index.html").exists()
    assert (tmp_path / "docs" / "decision-memo.md").exists()


def test_cli_reports_a_missing_step(tmp_path, capsys):
    assert main(["score", "--out", str(tmp_path / "empty")]) == 2
    assert "Run the analyze step first" in capsys.readouterr().err
