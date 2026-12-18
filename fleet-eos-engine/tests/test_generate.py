"""The synthetic data generator: reproducible, well-formed and fictional."""

from __future__ import annotations

import csv
import hashlib
import time
from datetime import date

from conftest import REAL_NAME_PATTERN

from fleet_eos.config import DEFAULT_CONFIG
from fleet_eos.generate import (
    CATALOG,
    DEVICE_COLUMNS,
    FEATURES,
    SESSION_COLUMNS,
    blocked_features,
    generate,
)

TABLES = ("devices", "fleet_weekly", "sessions", "support_costs", "commitments", "platform_features")


def _digests(folder) -> dict:
    return {name: hashlib.sha256((folder / "data" / f"{name}.csv").read_bytes()).hexdigest() for name in TABLES}


def _read(folder, name) -> list:
    with (folder / "data" / f"{name}.csv").open(newline="", encoding="utf-8") as handle:
        return list(csv.DictReader(handle))


def test_same_seed_gives_identical_files(tmp_path):
    generate(tmp_path / "a", seed=3)
    generate(tmp_path / "b", seed=3)
    assert _digests(tmp_path / "a") == _digests(tmp_path / "b")


def test_different_seed_changes_the_telemetry(tmp_path):
    generate(tmp_path / "a", seed=3)
    generate(tmp_path / "b", seed=4)
    first, second = _digests(tmp_path / "a"), _digests(tmp_path / "b")
    assert first["sessions"] != second["sessions"]
    assert first["fleet_weekly"] != second["fleet_weekly"]


def test_default_seed_matches_the_shared_run(pipeline_run, tmp_path):
    generate(tmp_path / "again", seed=7)
    assert _digests(tmp_path / "again") == _digests(pipeline_run["out"])


def test_tables_have_the_documented_shape(pipeline_run):
    out = pipeline_run["out"]
    devices = _read(out, "devices")
    sessions = _read(out, "sessions")
    fleet = _read(out, "fleet_weekly")
    assert len(devices) == len(CATALOG) == 50
    assert tuple(devices[0].keys()) == DEVICE_COLUMNS
    assert tuple(sessions[0].keys()) == SESSION_COLUMNS
    assert 190_000 <= len(sessions) <= 250_000
    assert len(fleet) == 50 * DEFAULT_CONFIG.weeks
    assert {d["device_type"] for d in devices} == {"smart TV", "set-top box", "streaming stick", "console"}
    assert min(int(d["launch_year"]) for d in devices) == 2014
    assert max(int(d["launch_year"]) for d in devices) == 2025
    assert len(_read(out, "platform_features")) == len(FEATURES)


def test_sessions_stay_inside_the_window_and_in_range(pipeline_run):
    start, end = DEFAULT_CONFIG.window_start, DEFAULT_CONFIG.window_end
    model_ids = {row[0] for row in CATALOG}
    for row in _read(pipeline_run["out"], "sessions"):
        assert start <= date.fromisoformat(row["date"]) <= end
        assert row["model_id"] in model_ids
        assert 300 <= int(row["startup_ms"]) <= 60_000
        assert 0.0 <= float(row["rebuffer_ratio"]) <= 0.4
        assert 0.5 <= float(row["watch_minutes"]) <= 600.0
        assert int(row["weight"]) >= 1
        assert row["crashed"] in ("true", "false")


def test_every_model_gets_enough_sampled_sessions(pipeline_run):
    counts = {}
    for row in _read(pipeline_run["out"], "sessions"):
        counts[row["model_id"]] = counts.get(row["model_id"], 0) + 1
    assert len(counts) == 50
    assert min(counts.values()) >= 3000


def test_blocked_features_follow_the_device_attributes():
    old = {"max_sdk_version": "3.4", "ram_mb": 512, "supports_av1": False, "supports_hdr": False,
           "supports_hevc": False, "drm_level": "software"}
    new = {"max_sdk_version": "6.5", "ram_mb": 4096, "supports_av1": True, "supports_hdr": True,
           "supports_hevc": True, "drm_level": "hardware"}
    assert len(blocked_features(old)) == len(FEATURES)
    assert blocked_features(new) == []
    mid = dict(new, max_sdk_version="5.2", ram_mb=1536, supports_av1=False)
    assert blocked_features(mid) == ["Spatial audio", "Cloud games", "AV1 streaming"]


def test_generated_names_are_fictional(pipeline_run):
    for name in TABLES:
        text = (pipeline_run["out"] / "data" / f"{name}.csv").read_text(encoding="utf-8")
        match = REAL_NAME_PATTERN.search(text)
        assert match is None, f"real name {match.group(0)!r} found in {name}.csv"


def test_generation_is_fast(tmp_path):
    started = time.perf_counter()
    generate(tmp_path, seed=11)
    assert time.perf_counter() - started < 30  # about one second in practice
