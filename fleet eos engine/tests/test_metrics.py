"""Metric SQL checked against a tiny handcrafted dataset with known answers."""

from __future__ import annotations

import csv
from datetime import date

import pytest

from fleet_eos.analyze import analyze
from fleet_eos.config import Config
from fleet_eos.generate import (
    COMMITMENT_COLUMNS,
    COST_COLUMNS,
    DEVICE_COLUMNS,
    FEATURE_COLUMNS,
    FLEET_COLUMNS,
    SESSION_COLUMNS,
)

CFG = Config(weeks=8)  # window 2026-10-19 to 2026-12-13, review date 2026-12-14


def _device(model_id: str, os_family: str = "OS-A", last_fw: str = "2021-12-14") -> dict:
    return {
        "model_id": model_id, "oem": "Maker", "model_name": f"Maker {model_id}", "device_type": "smart TV",
        "launch_year": 2018, "chipset_vendor": "Vendor", "chipset_family": "F1", "chipset_model": "F1-1",
        "chipset_tier": "mid", "ram_mb": 1024, "os_family": os_family, "os_version": "1.0",
        "max_sdk_version": "5.0", "supports_hevc": "true", "supports_av1": "false", "supports_hdr": "false",
        "drm_level": "hardware", "last_firmware_update": last_fw, "oem_support_status": "ended",
    }


def _session(model_id, startup, crashed=False, playback_error=False, rebuffer="0.0000", watch="10.0",
             weight=10, firmware="1.0", day="2026-11-02"):
    return {
        "date": day, "model_id": model_id, "firmware_version": firmware, "sdk_version": "5.0",
        "startup_ms": startup, "crashed": "true" if crashed else "false",
        "playback_error": "true" if playback_error else "false", "rebuffer_ratio": rebuffer,
        "watch_minutes": watch, "weight": weight,
    }


def _write(path, columns, rows):
    with path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=columns, lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def _write_dataset(out, devices, fleet, sessions, costs, commitments=()):
    data = out / "data"
    data.mkdir(parents=True)
    _write(data / "devices.csv", DEVICE_COLUMNS, devices)
    _write(data / "fleet_weekly.csv", FLEET_COLUMNS, fleet)
    _write(data / "sessions.csv", SESSION_COLUMNS, sessions)
    _write(data / "support_costs.csv", COST_COLUMNS, costs)
    _write(data / "commitments.csv", COMMITMENT_COLUMNS, list(commitments))
    _write(data / "platform_features.csv", FEATURE_COLUMNS, [
        {"feature": "One", "min_sdk_version": "5.0", "min_ram_mb": "", "requires": ""},
        {"feature": "Two", "min_sdk_version": "6.0", "min_ram_mb": 2048, "requires": ""},
    ])


def _weeks(model_id, actives, hours):
    return [{"model_id": model_id, "week_index": i + 1, "week_start": CFG.week_start(i + 1).isoformat(),
             "active_devices": active, "viewing_hours": hour}
            for i, (active, hour) in enumerate(zip(actives, hours))]


def _cost(model_id, eng, lab):
    return {"model_id": model_id, "eng_hours_per_quarter": eng, "cert_lab_hours_per_release": lab,
            "open_defects": 1, "blocked_feature_count": 1, "blocked_features": "Two"}


@pytest.fixture(scope="module")
def tables(tmp_path_factory):
    out = tmp_path_factory.mktemp("handmade")
    sessions = [
        _session("A", 1000, crashed=True, rebuffer="0.1000"),
        _session("A", 2000),
        _session("A", 3000, playback_error=True),
        _session("A", 4000, playback_error=True),
        _session("B", 500, rebuffer="0.0200", watch="30.0", weight=30),
        _session("B", 700, weight=30),
    ]
    _write_dataset(
        out,
        devices=[_device("A"), _device("B", os_family="OS-B", last_fw="2026-06-14")],
        fleet=_weeks("A", [100] * 4 + [50] * 4, [1000] * 4 + [500] * 4) + _weeks("B", [300] * 8, [3000] * 8),
        sessions=sessions,
        costs=[_cost("A", 40, 5), _cost("B", 30, 0)],
        commitments=[
            {"model_id": "A", "partner": "Partner X", "support_through": "2030-01-01", "note": "active"},
            {"model_id": "B", "partner": "Partner Y", "support_through": "2020-01-01", "note": "expired"},
        ],
    )
    return analyze(out, cfg=CFG)


def _row(rows, **match):
    return next(r for r in rows if all(r[k] == v for k, v in match.items()))


def test_model_health(tables):
    a = _row(tables["model_summary"], model_id="A")
    assert a["sampled_sessions"] == 4
    assert a["crash_free_rate"] == pytest.approx(0.75)
    assert a["playback_failure_rate"] == pytest.approx(0.5)
    assert a["startup_p50_ms"] == pytest.approx(2500)
    assert a["startup_p95_ms"] == pytest.approx(3850)
    assert a["rebuffer_ratio"] == pytest.approx(0.025)  # watch-time weighted: (0.1 * 10) / 40
    b = _row(tables["model_summary"], model_id="B")
    assert b["crash_free_rate"] == pytest.approx(1.0)
    assert b["rebuffer_ratio"] == pytest.approx(0.015)  # (0.02 * 30) / 40


def test_reach_trend_and_cost(tables):
    a = _row(tables["model_summary"], model_id="A")
    assert a["active_devices"] == 50
    assert a["active_share"] == pytest.approx(50 / 350)
    assert a["viewing_share"] == pytest.approx(2000 / 14000)
    assert a["trend_26w"] == pytest.approx(-0.5)  # last four weeks against first four
    assert a["lab_hours_per_quarter"] == 10  # 5 lab hours per release, 2 releases per quarter
    assert a["support_hours_per_quarter"] == 50
    assert a["support_hours_per_1k_devices"] == pytest.approx(1000.0)
    b = _row(tables["model_summary"], model_id="B")
    assert b["trend_26w"] == pytest.approx(0.0)
    assert b["support_hours_per_1k_devices"] == pytest.approx(100.0)


def test_commitments_and_firmware_age(tables):
    a = _row(tables["model_summary"], model_id="A")
    b = _row(tables["model_summary"], model_id="B")
    assert a["commitment_through"] == "2030-01-01"
    assert a["commitment_partner"] == "Partner X"
    assert b["commitment_through"] is None  # expired commitments are ignored
    assert a["years_since_firmware"] == pytest.approx((date(2026, 12, 14) - date(2021, 12, 14)).days / 365.25)
    assert b["years_since_firmware"] == pytest.approx(0.5, abs=0.01)


def test_fleet_figures_use_session_weights(tables):
    fleet = tables["fleet_kpis"][0]
    assert fleet["models"] == 2
    assert fleet["active_devices"] == 350
    assert fleet["sessions_weighted"] == 100
    assert fleet["crash_free_rate"] == pytest.approx(0.9)  # 10 weighted crashes in 100 weighted sessions
    assert fleet["playback_failure_rate"] == pytest.approx(0.2)
    assert fleet["startup_p50_ms"] == 700  # cumulative weight reaches 50 at the 700 ms session
    assert fleet["startup_p95_ms"] == 4000
    assert fleet["rebuffer_ratio"] == pytest.approx(28 / 1600)
    assert fleet["platform_feature_count"] == 2


def test_group_rollups(tables):
    os_a = _row(tables["group_health"], dimension="os_family", group_name="OS-A")
    os_b = _row(tables["group_health"], dimension="os_family", group_name="OS-B")
    assert os_a["crash_free_rate"] == pytest.approx(0.75)
    assert os_a["startup_p95_ms"] == 4000
    assert os_b["models"] == 1
    vendor = _row(tables["group_health"], dimension="chipset_vendor", group_name="Vendor")
    assert vendor["models"] == 2
    assert vendor["crash_free_rate"] == pytest.approx(0.9)
    family = _row(tables["group_health"], dimension="chipset_family", group_name="Vendor F1")
    assert family["sampled_sessions"] == 6


def test_no_regression_without_enough_sessions(tables):
    assert tables["regressions"] == []
    a = _row(tables["model_summary"], model_id="A")
    assert a["regression_firmware"] is None
    assert a["structural_crash_free_rate"] == pytest.approx(a["crash_free_rate"])


@pytest.fixture(scope="module")
def regression_tables(tmp_path_factory):
    """C has a real firmware regression. D differs a little. E has too small a slice to judge."""
    out = tmp_path_factory.mktemp("regression")

    def batch(model_id, firmware, total, crashes):
        return [_session(model_id, 2000, crashed=i < crashes, firmware=firmware,
                         day=CFG.week_start(1 + i % 8).isoformat()) for i in range(total)]

    sessions = (
        batch("C", "1.0", 400, 4) + batch("C", "1.1", 400, 60)
        + batch("D", "1.0", 400, 4) + batch("D", "1.1", 400, 8)
        + batch("E", "1.0", 700, 7) + batch("E", "1.1", 100, 20)
    )
    _write_dataset(
        out,
        devices=[_device(m) for m in "CDE"],
        fleet=[row for m in "CDE" for row in _weeks(m, [100] * 8, [1000] * 8)],
        sessions=sessions,
        costs=[_cost(m, 10, 1) for m in "CDE"],
    )
    return analyze(out, cfg=CFG)


def test_regression_is_detected_only_where_it_is_real(regression_tables):
    assert [r["model_id"] for r in regression_tables["regressions"]] == ["C"]
    found = regression_tables["regressions"][0]
    assert found["firmware_version"] == "1.1"
    assert found["crash_rate"] == pytest.approx(0.15)
    assert found["crash_rate_rest"] == pytest.approx(0.01)
    assert found["z_score"] > 4


def test_structural_health_leaves_out_the_regression_firmware(regression_tables):
    c = _row(regression_tables["model_summary"], model_id="C")
    assert c["crash_free_rate"] == pytest.approx(1 - 64 / 800)
    assert c["structural_crash_free_rate"] == pytest.approx(0.99)
    assert c["regression_firmware"] == "1.1"
    d = _row(regression_tables["model_summary"], model_id="D")
    assert d["structural_crash_free_rate"] == pytest.approx(d["crash_free_rate"])


def test_weekly_health_tracks_the_regression_share(regression_tables):
    weeks = [w for w in regression_tables["weekly_health"] if w["model_id"] == "C"]
    assert [w["week_index"] for w in weeks] == list(range(1, 9))
    assert sum(w["sampled_sessions"] for w in weeks) == 800
    assert all(w["regression_firmware_share"] == pytest.approx(0.5) for w in weeks)
    other = [w for w in regression_tables["weekly_health"] if w["model_id"] == "D"]
    assert all(w["regression_firmware_share"] == 0 for w in other)
