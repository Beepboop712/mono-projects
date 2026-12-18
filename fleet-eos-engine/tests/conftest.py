"""Shared fixtures and helpers.

Most tests reuse one full pipeline run with the default seed.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

import pytest

from fleet_eos import pipeline

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_SEED = 7

# Names that must never appear in the repo: the project is vendor-neutral and
# every device, maker, OS and chipset name in it is fictional. This file is the
# only place they are spelled out.
REAL_NAMES = (
    "samsung", "lg", "sony", "roku", "tizen", "webos", "android", "mediatek", "realtek", "amlogic",
    "novatek", "broadcom", "qualcomm", "hisilicon", "netflix", "amazon", "fire tv", "apple", "tvos",
    "google", "chromecast", "hisense", "tcl", "vizio", "philips", "panasonic", "xiaomi", "comcast",
    "nvidia", "playstation", "xbox", "nintendo", "disney", "hulu", "youtube", "vidaa",
)
REAL_NAME_PATTERN = re.compile(r"\b(" + "|".join(re.escape(name) for name in REAL_NAMES) + r")\b", re.IGNORECASE)

# U+2014 and U+2013, built from code points so this file passes its own check.
DASHES = (chr(0x2014), chr(0x2013))


@pytest.fixture(scope="session")
def pipeline_run(tmp_path_factory):
    """Run generate, analyze, score and report once with the default seed."""
    out = tmp_path_factory.mktemp("out")
    docs = tmp_path_factory.mktemp("docs")
    results = pipeline.run(out, docs, seed=DEFAULT_SEED)
    planted = json.loads((out / "data" / "planted_patterns.json").read_text(encoding="utf-8"))
    return {"out": out, "docs": docs, "results": results, "planted": planted}


def default_scenario(results: dict) -> dict:
    return next(s for s in results["scenarios"] if s["id"] == results["meta"]["default_scenario"])


def rows_by_id(scenario: dict) -> dict:
    return {row["model_id"]: row for row in scenario["rows"]}
