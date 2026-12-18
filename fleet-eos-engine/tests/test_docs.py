"""The written docs must agree with the code they describe."""

from __future__ import annotations

from conftest import ROOT

from fleet_eos import fmt
from fleet_eos.config import DEFAULT_CONFIG, SCENARIOS
from fleet_eos.generate import FEATURES, PLANTED, SAMPLE_FLOOR_PER_MODEL, SAMPLE_PROPORTIONAL_POOL


def test_methodology_quotes_the_config():
    text = (ROOT / "docs" / "methodology.md").read_text(encoding="utf-8")
    cfg = DEFAULT_CONFIG
    mix, security = cfg.reliability_mix, cfg.security_mix
    expected = [
        # regression detection
        f"at least {cfg.regression_min_sessions} sampled sessions",
        f"at least {cfg.regression_min_gap * 100:.0f} percentage points above the rest",
        f"at least {cfg.regression_min_ratio:.0f} times the rest",
        f"z statistic of at least {cfg.regression_min_z:.0f}",
        # factor scales
        f"| {cfg.reach_ceiling_share * 100:.0f}% or more | {fmt.share_pct(cfg.reach_floor_share)} or less |",
        f"{cfg.decline_full * 100:.0f}% or worse",
        f"| {cfg.cost_floor:g} or less | {cfg.cost_ceiling:g} or more |",
        f"{mix[0]:g} times the crash gap, plus {mix[1]:g} times the startup gap, plus {mix[2]:g} times the playback gap",
        f"{cfg.crash_gap_full * 100:.0f} percentage points of crash rate",
        f"{cfg.startup_gap_full_ms / 1000:.0f} seconds of startup p95",
        f"{cfg.playback_gap_full * 100:.0f} percentage points of playback",
        f"{security[0]:g} times the firmware staleness (years since firmware divided by "
        f"{cfg.stale_firmware_full_years:g}, capped at 1), plus {security[1]:g}",
        # tiers and guardrails
        f"| Recommend end of support | {cfg.recommend_threshold:.0f} or above |",
        f"| Watch | {cfg.watch_threshold:.0f} or above |",
        f"| Keep | below {cfg.watch_threshold:.0f} |",
        f"{fmt.share_pct(cfg.reach_guardrail_share)} or more of active devices",
        # cost model and data
        f"times {cfg.releases_per_quarter} releases per quarter",
        f"assumes {cfg.freeze_retained_eng_share * 100:.0f}% of engineering hours",
        f"{cfg.weeks} weeks ending {fmt.long_date(cfg.window_end.isoformat())}",
        f"{SAMPLE_FLOOR_PER_MODEL:,} sampled sessions",
        f"{SAMPLE_PROPORTIONAL_POOL:,} more",
        f"platform feature ({len(FEATURES)})",
    ]
    for scenario in SCENARIOS:
        expected.append(f"| {scenario.name} | " + " | ".join(f"{round(w * 100)}%" for w in scenario.weights) + " |")
    for snippet in expected:
        assert snippet in text, f"methodology.md does not say {snippet!r}"


def test_methodology_lists_every_planted_pattern():
    text = (ROOT / "docs" / "methodology.md").read_text(encoding="utf-8")
    section = text[text.index("### Planted patterns"):text.index("## 2. Metrics")]
    numbered = [line for line in section.splitlines() if line[:1].isdigit() and line[1:2] == "."]
    assert len(numbered) == 6
    number_words = {1: "One", 2: "Two", 8: "Eight"}
    assert f"{number_words[len(PLANTED['clear_candidates'])]} low-reach" in section
    assert f"{number_words[len(PLANTED['reach_protected'])]} old models" in section
    assert f"{number_words[len(PLANTED['commitment_blocked'])]} old set-top box" in section


def test_every_doc_carries_the_synthetic_notice():
    for name in ("README.md", "docs/methodology.md", "docs/PRD.md", "docs/decision-memo.md"):
        text = (ROOT / name).read_text(encoding="utf-8")
        assert "synthetic" in text[:900].lower(), f"{name} does not say the data is synthetic near the top"


def test_readme_sections_are_in_the_agreed_order():
    readme = (ROOT / "README.md").read_text(encoding="utf-8")
    headings = [
        "# Fleet Health and End-of-Support Engine", "Portfolio project. All data is synthetic",
        "## Who it is for and the problem", "## Success metrics", "## Sample results", "## Quick start",
        "## How it works", "```mermaid", "## Decisions and trade-offs", "## What was cut and why", "## Roadmap",
        "## How this was built", "## License",
    ]
    positions = [readme.index(heading) for heading in headings]
    assert positions == sorted(positions)
    built = readme[readme.index("## How this was built"):readme.index("## License")]
    assert ("Built with AI assistance (Claude Code). The code, tests and docs were produced in a pairing session "
            "and run end to end before publishing. The decisions in `docs/decision-log.md` are the ones made "
            "during that build.") in built
    assert "has not been run on GitHub yet" in readme
