"""Synthetic fleet telemetry.

Everything this module writes is made up. OEMs, device models, OS families and
chipset vendors are fictional. The catalog skeleton is fixed; the seed controls
fleet sizes, costs and all session-level noise.

Six patterns are planted on purpose so the analysis has something to find
(see PLANTED and docs/methodology.md). The engine never reads the planted
labels. They are written to planted_patterns.json for the tests only.

Reproducibility: only random.Random(seed).random() is used as a source of
randomness, because that sequence is guaranteed stable across Python versions.
All distributions are derived from it here.
"""

from __future__ import annotations

import csv
import json
import math
import random
import zlib
from datetime import date, timedelta
from pathlib import Path

from .config import Config, DEFAULT_CONFIG

# Platform SDK releases (version, year). A model's max_sdk_version is the
# newest release it can run.
SDK_LADDER = (
    ("3.0", 2014), ("3.4", 2015), ("3.8", 2016),
    ("4.0", 2017), ("4.3", 2018), ("4.6", 2019),
    ("5.0", 2020), ("5.2", 2021), ("5.5", 2022),
    ("6.0", 2023), ("6.2", 2024), ("6.4", 2025), ("6.5", 2026),
)

# Platform features and what a device needs to run them. A feature a model
# cannot run counts toward its capability drag.
FEATURES = (
    {"name": "Profile UI refresh", "min_sdk": "4.6", "min_ram_mb": 1024},
    {"name": "Ads SDK v2", "min_sdk": "5.0"},
    {"name": "Low-latency live", "min_sdk": "5.2"},
    {"name": "Spatial audio", "min_sdk": "5.5"},
    {"name": "Cloud games", "min_sdk": "6.0", "min_ram_mb": 2048},
    {"name": "AV1 streaming", "needs": ("supports_av1",)},
    {"name": "HDR playback", "needs": ("supports_hdr", "supports_hevc")},
    {"name": "Premium resolution tier", "needs_hardware_drm": True},
)

OS_BY_OEM = {
    "Halden": "Larch OS",
    "Zephra": "Rowan OS",
    "Lumenor": "Sorrel OS",
    "Arvello": "Sorrel OS",
    "Corvane": "Tamarack TV",
    "Telvia": "Osier Linux",
    "Brightwell": "Osier Linux",
    "Solvane": "Solvane Play OS",
}

# model_id, OEM, model name, device type, launch year, chipset tier, RAM MB,
# chipset vendor, chipset family, chipset model, max SDK, active devices in the
# latest week, weekly change in active devices, year of last OEM firmware.
CATALOG = (
    ("HAL-V3", "Halden", "Vista 3", "smart TV", 2014, "low", 512, "Vantacore", "V3", "V3-310", "3.4", 21_000, -0.019, 2017),
    ("HAL-V4", "Halden", "Vista 4", "smart TV", 2015, "low", 768, "Vantacore", "V3", "V3-330", "3.8", 930_000, -0.0055, 2019),
    ("HAL-V5", "Halden", "Vista 5", "smart TV", 2016, "mid", 1024, "Vantacore", "V5", "V5-410", "4.3", 240_000, -0.009, 2020),
    ("HAL-P6", "Halden", "Prime 6", "smart TV", 2017, "mid", 1536, "Vantacore", "V5", "V5-430", "4.6", 520_000, -0.006, 2022),
    ("HAL-P7", "Halden", "Prime 7", "smart TV", 2018, "high", 2048, "Vantacore", "V5", "V5-460", "5.2", 780_000, -0.004, 2024),
    ("HAL-P8", "Halden", "Prime 8", "smart TV", 2019, "mid", 1536, "Vantacore", "V5", "V5-450", "5.2", 1_150_000, -0.003, 2024),
    ("HAL-A9", "Halden", "Arc 9", "smart TV", 2020, "high", 3072, "Vantacore", "V7", "V7-510", "6.0", 1_600_000, -0.002, 2026),
    ("HAL-A10", "Halden", "Arc 10", "smart TV", 2021, "mid", 2048, "Vantacore", "V7", "V7-505", "6.2", 2_100_000, -0.001, 2026),
    ("HAL-A11", "Halden", "Arc 11", "smart TV", 2022, "high", 3072, "Vantacore", "V7", "V7-530", "6.5", 2_600_000, 0.0, 2026),
    ("HAL-A12", "Halden", "Arc 12", "smart TV", 2023, "high", 4096, "Vantacore", "V7", "V7-550", "6.5", 2_300_000, 0.001, 2026),
    ("HAL-A14", "Halden", "Arc 14", "smart TV", 2025, "high", 4096, "Vantacore", "V7", "V7-580", "6.5", 1_500_000, 0.014, 2026),
    ("ZEP-Z1", "Zephra", "Z1", "smart TV", 2014, "low", 512, "Helixar", "H2", "H210", "3.0", 14_000, -0.021, 2016),
    ("ZEP-Z2", "Zephra", "Z2", "smart TV", 2015, "low", 512, "Helixar", "H2", "H220", "3.4", 26_000, -0.017, 2017),
    ("ZEP-Z3", "Zephra", "Z3", "smart TV", 2016, "low", 512, "Helixar", "H2", "H240", "3.8", 520_000, -0.007, 2019),
    ("ZEP-Z4", "Zephra", "Z4", "smart TV", 2017, "mid", 1024, "Helixar", "H4", "H410", "4.6", 310_000, -0.007, 2021),
    ("ZEP-Z5", "Zephra", "Z5", "smart TV", 2018, "mid", 1536, "Helixar", "H4", "H420", "5.0", 640_000, -0.0045, 2023),
    ("ZEP-Z6", "Zephra", "Z6", "smart TV", 2019, "mid", 1536, "Helixar", "H4", "H430", "5.2", 18_000, -0.020, 2026),
    ("ZEP-Z7", "Zephra", "Z7", "smart TV", 2020, "mid", 2048, "Helixar", "H4", "H440", "5.5", 1_350_000, -0.002, 2025),
    ("ZEP-Z8", "Zephra", "Z8", "smart TV", 2021, "high", 3072, "Helixar", "H6", "H610", "6.2", 1_900_000, -0.001, 2026),
    ("ZEP-Z9", "Zephra", "Z9", "smart TV", 2022, "high", 3072, "Helixar", "H6", "H620", "6.5", 2_400_000, 0.0, 2026),
    ("ZEP-Z10", "Zephra", "Z10", "smart TV", 2023, "high", 4096, "Helixar", "H6", "H630", "6.5", 2_200_000, 0.0015, 2026),
    ("ZEP-Z11", "Zephra", "Z11", "smart TV", 2024, "high", 4096, "Helixar", "H6", "H650", "6.5", 1_900_000, 0.006, 2026),
    ("LUM-L40", "Lumenor", "L40", "smart TV", 2015, "low", 512, "Corvid Silicon", "CS2", "CS2-10", "3.4", 18_000, -0.018, 2017),
    ("LUM-L50", "Lumenor", "L50", "smart TV", 2016, "low", 768, "Corvid Silicon", "CS2", "CS2-20", "3.8", 60_000, -0.011, 2019),
    ("LUM-L60", "Lumenor", "L60", "smart TV", 2018, "mid", 1536, "Corvid Silicon", "CS3", "CS3-40", "5.0", 420_000, -0.005, 2023),
    ("LUM-L70", "Lumenor", "L70", "smart TV", 2019, "mid", 1536, "Corvid Silicon", "CS3", "CS3-45", "5.2", 610_000, -0.0035, 2024),
    ("LUM-L80", "Lumenor", "L80", "smart TV", 2020, "mid", 2048, "Corvid Silicon", "CS3", "CS3-50", "5.5", 880_000, -0.002, 2025),
    ("LUM-L90", "Lumenor", "L90", "smart TV", 2021, "high", 3072, "Corvid Silicon", "CS3", "CS3-60", "6.0", 1_050_000, -0.001, 2026),
    ("LUM-L100", "Lumenor", "L100", "smart TV", 2022, "high", 3072, "Corvid Silicon", "CS5", "CS5-70", "6.5", 1_300_000, 0.0, 2026),
    ("LUM-L110", "Lumenor", "L110", "smart TV", 2024, "high", 4096, "Corvid Silicon", "CS5", "CS5-80", "6.5", 1_100_000, 0.007, 2026),
    ("ARV-A1", "Arvello", "A1", "smart TV", 2016, "low", 512, "Quillon Micro", "QA", "QA-100", "3.8", 16_000, -0.020, 2018),
    ("ARV-A2", "Arvello", "A2", "smart TV", 2017, "low", 1024, "Quillon Micro", "QA", "QA-120", "4.3", 140_000, -0.010, 2020),
    ("ARV-A3", "Arvello", "A3", "smart TV", 2019, "low", 1024, "Corvid Silicon", "CS3", "CS3-30", "4.6", 330_000, -0.005, 2022),
    ("ARV-A4", "Arvello", "A4", "smart TV", 2021, "mid", 1536, "Quillon Micro", "QB", "QB-210", "5.5", 700_000, -0.0015, 2025),
    ("ARV-A5", "Arvello", "A5", "smart TV", 2023, "mid", 2048, "Quillon Micro", "QB", "QB-230", "6.4", 900_000, 0.001, 2026),
    ("ARV-A6", "Arvello", "A6", "smart TV", 2025, "mid", 2048, "Quillon Micro", "QC", "QC-310", "6.5", 650_000, 0.016, 2026),
    ("COR-S1", "Corvane", "Stick 1", "streaming stick", 2015, "low", 512, "Quillon Micro", "QA", "QA-090", "3.4", 30_000, -0.016, 2018),
    ("COR-S2", "Corvane", "Stick 2", "streaming stick", 2017, "low", 1024, "Quillon Micro", "QA", "QA-130", "4.3", 150_000, -0.009, 2022),
    ("COR-S3", "Corvane", "Stick 3", "streaming stick", 2019, "mid", 1536, "Quillon Micro", "QB", "QB-200", "5.2", 540_000, -0.004, 2024),
    ("COR-S4", "Corvane", "Stick 4K", "streaming stick", 2021, "mid", 2048, "Quillon Micro", "QB", "QB-220", "6.0", 1_250_000, -0.001, 2026),
    ("COR-S5", "Corvane", "Stick 4K Max", "streaming stick", 2023, "high", 2048, "Quillon Micro", "QC", "QC-300", "6.5", 1_400_000, 0.002, 2026),
    ("COR-C1", "Corvane", "Cube", "set-top box", 2024, "high", 4096, "Quillon Micro", "QC", "QC-320", "6.5", 480_000, 0.008, 2026),
    ("TEL-B1", "Telvia", "Box 1", "set-top box", 2014, "low", 512, "Helixar", "H2", "H205", "3.0", 12_000, -0.022, 2016),
    ("TEL-B2", "Telvia", "Box 2", "set-top box", 2016, "low", 768, "Helixar", "H2", "H230", "3.8", 85_000, -0.008, 2019),
    ("TEL-B3", "Telvia", "Box 3", "set-top box", 2019, "mid", 1536, "Vantacore", "V5", "V5-440", "5.0", 360_000, -0.003, 2024),
    ("TEL-B4", "Telvia", "Box 4K", "set-top box", 2022, "high", 3072, "Vantacore", "V7", "V7-520", "6.4", 720_000, 0.0, 2026),
    ("BRW-H1", "Brightwell", "Hub HD", "set-top box", 2017, "low", 1024, "Vantacore", "V3", "V3-350", "3.8", 230_000, -0.008, 2020),
    ("BRW-H2", "Brightwell", "Hub 4K", "set-top box", 2021, "mid", 2048, "Vantacore", "V5", "V5-470", "6.0", 410_000, -0.001, 2026),
    ("SOL-P1", "Solvane", "Play One", "console", 2017, "high", 8192, "Ardent Semi", "AX", "AX-1", "5.5", 380_000, -0.005, 2025),
    ("SOL-P2", "Solvane", "Play Two", "console", 2022, "high", 16384, "Ardent Semi", "AX", "AX-2", "6.5", 950_000, 0.001, 2026),
)

# Planted patterns. Keys are model ids. The engine must rediscover these from
# the telemetry tables alone.
PLANTED = {
    "clear_candidates": ["HAL-V3", "ZEP-Z1", "ZEP-Z2", "LUM-L40", "LUM-L50", "ARV-A1", "COR-S1", "TEL-B1"],
    "reach_protected": ["HAL-V4", "ZEP-Z3"],
    "commitment_blocked": ["TEL-B2"],
    "fix_first": {"model_id": "ZEP-Z6", "firmware_version": "26.2"},
    "weak_chipset_family": "Corvid Silicon CS3",
}

# The regression firmware reaches devices from this week of the window.
REGRESSION_FIRST_WEEK = 12
REGRESSION_CRASH_PROBABILITY = 0.10
WEAK_CHIPSET = ("Corvid Silicon", "CS3")
WEAK_CHIPSET_PLAYBACK_MULTIPLIER = 2.8

# Engineering hours per quarter that differ from the per-generation default.
ENG_HOURS_OVERRIDE = {
    "HAL-V4": 420,
    "ZEP-Z3": 950,
    "ZEP-Z6": 260,
    "TEL-B2": 240,
    "BRW-H1": 760,
    "COR-S2": 330,
}
OPEN_DEFECTS_OVERRIDE = {"ZEP-Z6": 31}

COMMITMENTS = (
    ("TEL-B1", "Telvia", date(2025, 6, 30), "Carriage agreement for Box 1. Expired."),
    ("TEL-B2", "Telvia", date(2027, 12, 31), "Carriage agreement covers Box 2 through the end of 2027."),
    ("BRW-H2", "Brightwell", date(2028, 6, 30), "Current distribution agreement."),
)

SESSIONS_PER_DEVICE_WEEK = {"smart TV": 11.0, "streaming stick": 9.0, "set-top box": 13.0, "console": 5.0}
HOURS_PER_DEVICE_WEEK = {"smart TV": 10.5, "streaming stick": 8.0, "set-top box": 14.0, "console": 4.0}

SAMPLE_FLOOR_PER_MODEL = 3000
SAMPLE_PROPORTIONAL_POOL = 70_000


class Rng:
    """Small sampler built on random.Random.random() only."""

    def __init__(self, seed: int):
        self._random = random.Random(seed)

    def u(self) -> float:
        return self._random.random()

    def uniform(self, low: float, high: float) -> float:
        return low + (high - low) * self.u()

    def integer(self, low: int, high: int) -> int:
        """Inclusive on both ends."""
        return low + int(self.u() * (high - low + 1))

    def normal(self) -> float:
        u1 = 1.0 - self.u()
        u2 = self.u()
        return math.sqrt(-2.0 * math.log(u1)) * math.cos(2.0 * math.pi * u2)

    def lognormal(self, median: float, sigma: float) -> float:
        return median * math.exp(sigma * self.normal())

    def exponential(self, mean: float) -> float:
        return -mean * math.log(1.0 - self.u())

    def chance(self, probability: float) -> bool:
        return self.u() < probability

    def pick(self, cumulative: list) -> int:
        """Index into a cumulative weight list that ends at its total."""
        target = self.u() * cumulative[-1]
        low, high = 0, len(cumulative) - 1
        while low < high:
            mid = (low + high) // 2
            if cumulative[mid] > target:
                high = mid
            else:
                low = mid + 1
        return low


def _stream(seed: int, label: str) -> Rng:
    """Independent, stable random stream per table and model."""
    return Rng(seed * 1_000_003 + zlib.crc32(label.encode("utf-8")))


def sdk_tuple(version: str) -> tuple:
    major, minor = version.split(".")
    return int(major), int(minor)


def _previous_sdk(version: str) -> str:
    versions = [v for v, _ in SDK_LADDER]
    index = versions.index(version)
    if index > 0 and versions[index - 1].split(".")[0] == version.split(".")[0]:
        return versions[index - 1]
    return version


def blocked_features(device: dict) -> list:
    """Names of platform features this device cannot run."""
    blocked = []
    for feature in FEATURES:
        ok = True
        if "min_sdk" in feature and sdk_tuple(device["max_sdk_version"]) < sdk_tuple(feature["min_sdk"]):
            ok = False
        if device["ram_mb"] < feature.get("min_ram_mb", 0):
            ok = False
        for flag in feature.get("needs", ()):
            if not device[flag]:
                ok = False
        if feature.get("needs_hardware_drm") and device["drm_level"] != "hardware":
            ok = False
        if not ok:
            blocked.append(feature["name"])
    return blocked


def _build_devices(seed: int, cfg: Config) -> list:
    devices = []
    for (model_id, oem, name, device_type, year, tier, ram, chip_vendor, chip_family, chip_model,
         max_sdk, active, growth, fw_year) in CATALOG:
        rng = _stream(seed, f"device:{model_id}")
        console = device_type == "console"
        if model_id == PLANTED["fix_first"]["model_id"]:
            last_fw = cfg.week_start(REGRESSION_FIRST_WEEK)
        else:
            last_fw = date(fw_year, rng.integer(3, 10), 15)
        devices.append({
            "model_id": model_id,
            "oem": oem,
            "model_name": f"{oem} {name}",
            "device_type": device_type,
            "launch_year": year,
            "chipset_vendor": chip_vendor,
            "chipset_family": chip_family,
            "chipset_model": chip_model,
            "chipset_tier": tier,
            "ram_mb": ram,
            "os_family": OS_BY_OEM[oem],
            "os_version": f"{fw_year - 2013}.{rng.integer(0, 3)}",
            "max_sdk_version": max_sdk,
            "supports_hevc": (year >= 2016 and tier != "low") or year >= 2019,
            "supports_av1": (year >= 2021 and tier != "low" and not console) or year >= 2023 or model_id == "SOL-P2",
            "supports_hdr": (tier == "high" and year >= 2017) or (tier == "mid" and year >= 2019) or year >= 2023,
            "drm_level": "software" if tier == "low" and year <= 2019 else "hardware",
            "last_firmware_update": last_fw,
            "oem_support_status": "active" if fw_year >= 2025 else "ended",
            # Generator-only fields, not written to devices.csv.
            "_active_latest": active,
            "_weekly_growth": growth,
            "_fw_year": fw_year,
        })
    return devices


def _build_fleet_weekly(seed: int, cfg: Config, devices: list) -> list:
    rows = []
    planted_ids = set(PLANTED["reach_protected"]) | {PLANTED["fix_first"]["model_id"]}
    for device in devices:
        rng = _stream(seed, f"fleet:{device['model_id']}")
        spread = 0.03 if device["model_id"] in planted_ids else 0.07
        latest = device["_active_latest"] * rng.uniform(1.0 - spread, 1.0 + spread)
        hours_rate = HOURS_PER_DEVICE_WEEK[device["device_type"]] * rng.uniform(0.9, 1.1)
        if sdk_tuple(device["max_sdk_version"])[0] == 3:
            hours_rate *= 0.75  # older sets are more often a second screen
        device["_weekly_active"] = []
        for week in range(1, cfg.weeks + 1):
            level = latest * (1.0 + device["_weekly_growth"]) ** (week - cfg.weeks)
            active = max(1, round(level * (1.0 + 0.006 * rng.normal())))
            hours = round(active * hours_rate * (1.0 + 0.02 * rng.normal()))
            device["_weekly_active"].append(active)
            rows.append({
                "model_id": device["model_id"],
                "week_index": week,
                "week_start": cfg.week_start(week),
                "active_devices": active,
                "viewing_hours": hours,
            })
    return rows


def _build_support_costs(seed: int, devices: list) -> list:
    rows = []
    for device in devices:
        rng = _stream(seed, f"cost:{device['model_id']}")
        generation = sdk_tuple(device["max_sdk_version"])[0]
        eng_range, lab_range, defect_range = {
            3: ((150, 260), (16, 30), (9, 24)),
            4: ((70, 140), (10, 18), (5, 12)),
            5: ((40, 80), (6, 12), (2, 7)),
            6: ((25, 60), (4, 10), (1, 5)),
        }[generation]
        eng = rng.integer(*eng_range)
        lab = rng.integer(*lab_range)
        defects = rng.integer(*defect_range)
        eng = ENG_HOURS_OVERRIDE.get(device["model_id"], eng)
        defects = OPEN_DEFECTS_OVERRIDE.get(device["model_id"], defects)
        blocked = blocked_features(device)
        rows.append({
            "model_id": device["model_id"],
            "eng_hours_per_quarter": eng,
            "cert_lab_hours_per_release": lab,
            "open_defects": defects,
            "blocked_feature_count": len(blocked),
            "blocked_features": "; ".join(blocked),
        })
    return rows


def _firmware_plan(device: dict) -> dict:
    """Firmware versions for a model and their share of sessions by week."""
    yy = device["_fw_year"] % 100
    versions = [f"{yy - 1}.3", f"{yy}.1", f"{yy}.2"]
    sdk = device["max_sdk_version"]
    sdk_by_version = {versions[0]: _previous_sdk(sdk), versions[1]: sdk, versions[2]: sdk}
    return {"versions": versions, "sdk": sdk_by_version}


def _firmware_shares(device: dict, week: int, base_shares: list) -> list:
    if device["model_id"] != PLANTED["fix_first"]["model_id"]:
        return base_shares
    if week < REGRESSION_FIRST_WEEK:
        return [0.35, 0.65, 0.0]
    rollout = min(0.70, 0.12 * (week - REGRESSION_FIRST_WEEK + 1))
    return [0.35 * (1.0 - rollout), 0.65 * (1.0 - rollout), rollout]


def _session_parameters(device: dict, rng: Rng) -> dict:
    ram = device["ram_mb"]
    generation = sdk_tuple(device["max_sdk_version"])[0]
    tier = device["chipset_tier"]

    if ram <= 512:
        startup, crash_ram = 5200.0, 0.030
    elif ram <= 768:
        startup, crash_ram = 4600.0, 0.022
    elif ram <= 1024:
        startup, crash_ram = 3900.0, 0.014
    elif ram <= 1536:
        startup, crash_ram = 3000.0, 0.006
    elif ram <= 2048:
        startup, crash_ram = 2400.0, 0.003
    elif ram <= 3072:
        startup, crash_ram = 1900.0, 0.0
    elif ram <= 4096:
        startup, crash_ram = 1600.0, 0.0
    else:
        startup, crash_ram = 1300.0, 0.0

    startup *= {3: 1.15, 4: 1.05}.get(generation, 1.0) * rng.uniform(0.92, 1.08)
    crash = (0.005 + crash_ram + {3: 0.008, 4: 0.003}.get(generation, 0.0)) * rng.uniform(0.85, 1.15)
    playback = 0.007 + {3: 0.006, 4: 0.003}.get(generation, 0.0)
    if device["drm_level"] == "software":
        playback += 0.002
    if (device["chipset_vendor"], device["chipset_family"]) == WEAK_CHIPSET:
        playback *= WEAK_CHIPSET_PLAYBACK_MULTIPLIER
    playback *= rng.uniform(0.9, 1.1)
    rebuffer = 0.006 + (0.006 if tier == "low" else 0.0) + (0.003 if generation <= 4 else 0.0)

    return {
        "startup_median": startup,
        "startup_sigma": {"low": 0.45, "mid": 0.38, "high": 0.32}[tier],
        "crash": crash,
        "playback": playback,
        "rebuffer_mean": rebuffer * rng.uniform(0.9, 1.1),
    }


def _build_sessions(seed: int, cfg: Config, devices: list) -> list:
    total_latest = sum(d["_weekly_active"][-1] for d in devices)
    rows = []
    for device in devices:
        model_id = device["model_id"]
        rng = _stream(seed, f"sessions:{model_id}")
        params = _session_parameters(device, rng)
        plan = _firmware_plan(device)
        base_shares = [0.15 * rng.uniform(0.8, 1.2), 0.30 * rng.uniform(0.9, 1.1)]
        base_shares.append(1.0 - sum(base_shares))

        share = device["_weekly_active"][-1] / total_latest
        sample_size = SAMPLE_FLOOR_PER_MODEL + round(SAMPLE_PROPORTIONAL_POOL * share)
        rate = SESSIONS_PER_DEVICE_WEEK[device["device_type"]]
        total_sessions = sum(device["_weekly_active"]) * rate
        weight = max(1, round(total_sessions / sample_size))

        week_cumulative = []
        running = 0.0
        for active in device["_weekly_active"]:
            running += active
            week_cumulative.append(running)

        regression_fw = None
        if model_id == PLANTED["fix_first"]["model_id"]:
            regression_fw = PLANTED["fix_first"]["firmware_version"]

        for sequence in range(sample_size):
            week = rng.pick(week_cumulative) + 1
            day = cfg.week_start(week) + timedelta(days=rng.integer(0, 6))
            shares = _firmware_shares(device, week, base_shares)
            cumulative = [shares[0], shares[0] + shares[1], shares[0] + shares[1] + shares[2]]
            firmware = plan["versions"][rng.pick(cumulative)]

            startup = rng.lognormal(params["startup_median"], params["startup_sigma"])
            crash_probability = params["crash"]
            if firmware == regression_fw:
                crash_probability = REGRESSION_CRASH_PROBABILITY
            crashed = rng.chance(crash_probability)
            playback_error = rng.chance(params["playback"])
            rebuffer = min(0.4, rng.exponential(params["rebuffer_mean"]))
            watch = rng.lognormal(34.0, 0.85)
            if crashed:
                watch *= rng.uniform(0.05, 0.9)
            watch = min(600.0, max(0.5, watch))

            rows.append((
                day.isoformat(),
                model_id,
                sequence,
                firmware,
                plan["sdk"][firmware],
                int(min(60_000, max(300, round(startup)))),
                "true" if crashed else "false",
                "true" if playback_error else "false",
                f"{rebuffer:.4f}",
                f"{watch:.1f}",
                weight,
            ))
    rows.sort(key=lambda r: (r[0], r[1], r[2]))
    return rows


DEVICE_COLUMNS = (
    "model_id", "oem", "model_name", "device_type", "launch_year", "chipset_vendor",
    "chipset_family", "chipset_model", "chipset_tier", "ram_mb", "os_family", "os_version",
    "max_sdk_version", "supports_hevc", "supports_av1", "supports_hdr", "drm_level",
    "last_firmware_update", "oem_support_status",
)
FLEET_COLUMNS = ("model_id", "week_index", "week_start", "active_devices", "viewing_hours")
SESSION_COLUMNS = (
    "date", "model_id", "firmware_version", "sdk_version", "startup_ms", "crashed",
    "playback_error", "rebuffer_ratio", "watch_minutes", "weight",
)
COST_COLUMNS = (
    "model_id", "eng_hours_per_quarter", "cert_lab_hours_per_release", "open_defects",
    "blocked_feature_count", "blocked_features",
)
COMMITMENT_COLUMNS = ("model_id", "partner", "support_through", "note")
FEATURE_COLUMNS = ("feature", "min_sdk_version", "min_ram_mb", "requires")


def _cell(value):
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, date):
        return value.isoformat()
    return value


def _write_csv(path: Path, columns: tuple, rows: list) -> None:
    with path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.writer(handle, lineterminator="\n")
        writer.writerow(columns)
        writer.writerows(rows)


def generate(out_dir: Path, seed: int = 7, cfg: Config = DEFAULT_CONFIG) -> dict:
    """Write the synthetic tables to out_dir/data and return a summary."""
    data_dir = Path(out_dir) / "data"
    data_dir.mkdir(parents=True, exist_ok=True)

    devices = _build_devices(seed, cfg)
    fleet = _build_fleet_weekly(seed, cfg, devices)
    costs = _build_support_costs(seed, devices)
    sessions = _build_sessions(seed, cfg, devices)

    _write_csv(data_dir / "devices.csv", DEVICE_COLUMNS,
               [[_cell(d[c]) for c in DEVICE_COLUMNS] for d in devices])
    _write_csv(data_dir / "fleet_weekly.csv", FLEET_COLUMNS,
               [[_cell(r[c]) for c in FLEET_COLUMNS] for r in fleet])
    _write_csv(data_dir / "support_costs.csv", COST_COLUMNS,
               [[_cell(r[c]) for c in COST_COLUMNS] for r in costs])
    _write_csv(data_dir / "commitments.csv", COMMITMENT_COLUMNS,
               [[_cell(v) for v in row] for row in COMMITMENTS])
    _write_csv(data_dir / "platform_features.csv", FEATURE_COLUMNS, [
        [
            f["name"],
            f.get("min_sdk", ""),
            f.get("min_ram_mb", ""),
            "; ".join(list(f.get("needs", ())) + (["hardware_drm"] if f.get("needs_hardware_drm") else [])),
        ]
        for f in FEATURES
    ])
    # The per-model sequence number is only a sort key; it is not a column.
    _write_csv(data_dir / "sessions.csv", SESSION_COLUMNS,
               [row[:2] + row[3:] for row in sessions])

    (data_dir / "planted_patterns.json").write_text(
        json.dumps(PLANTED, indent=2) + "\n", encoding="utf-8")

    summary = {
        "seed": seed,
        "synthetic": True,
        "window_start": cfg.window_start.isoformat(),
        "window_end": cfg.window_end.isoformat(),
        "weeks": cfg.weeks,
        "rows": {
            "devices": len(devices),
            "fleet_weekly": len(fleet),
            "sessions": len(sessions),
            "support_costs": len(costs),
            "commitments": len(COMMITMENTS),
            "platform_features": len(FEATURES),
        },
    }
    (data_dir / "manifest.json").write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")
    return summary
