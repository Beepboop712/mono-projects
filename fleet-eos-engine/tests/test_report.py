"""The dashboard and the memo: self-contained, labeled, and consistent with the results."""

from __future__ import annotations

import json
import re

from conftest import DASHES, REAL_NAME_PATTERN, ROOT, default_scenario

from fleet_eos import fmt
from fleet_eos.memo import render_memo
from fleet_eos.report import render_dashboard


def _payload(page: str) -> dict:
    match = re.search(r'<script type="application/json" id="payload">(.*?)</script>', page, re.DOTALL)
    assert match, "payload script not found"
    return json.loads(match.group(1))


def test_dashboard_is_self_contained(pipeline_run):
    page = (pipeline_run["docs"] / "index.html").read_text(encoding="utf-8")
    assert not re.search(r"https?://", page), "external URL in the dashboard"
    assert not re.search(r'(src|href)\s*=\s*["\'](//|[a-z]+:)', page, re.IGNORECASE)
    assert "<link" not in page.lower()
    assert "@import" not in page
    assert "url(" not in page
    assert "{{" not in page, "unfilled template token"
    assert set(re.findall(r'href="([^"]+)"', page)) == {"methodology.md", "decision-memo.md"}
    assert page.count("<script") == 2  # the data and the page script, both inline


def test_outputs_are_labeled_synthetic(pipeline_run):
    page = (pipeline_run["docs"] / "index.html").read_text(encoding="utf-8")
    memo = (pipeline_run["docs"] / "decision-memo.md").read_text(encoding="utf-8")
    header = page[page.index("<header"):page.index("</header>")]
    assert "Synthetic data" in header
    assert "seed 7" in header
    assert "fictional" in header
    assert "synthetic data" in page[page.index("<title>"):page.index("</title>")]
    memo_header = memo[:memo.index("## Recommendation")]
    assert "**Synthetic data.**" in memo_header
    assert "seed 7" in memo_header and "fictional" in memo_header


def test_outputs_use_no_long_dashes_or_real_names(pipeline_run):
    for name in ("index.html", "decision-memo.md"):
        text = (pipeline_run["docs"] / name).read_text(encoding="utf-8")
        for dash in DASHES:
            assert dash not in text, f"long dash in {name}"
        match = REAL_NAME_PATTERN.search(text)
        assert match is None, f"real name {match.group(0)!r} in {name}"


def test_dashboard_payload_matches_the_results(pipeline_run):
    results = pipeline_run["results"]
    payload = _payload((pipeline_run["docs"] / "index.html").read_text(encoding="utf-8"))
    assert len(payload["models"]) == 50
    assert [s["id"] for s in payload["scenarios"]] == [s["id"] for s in results["scenarios"]]
    assert payload["defaultScenario"] == "balanced"
    for shown, scored in zip(payload["scenarios"], results["scenarios"]):
        assert [r["id"] for r in shown["rows"]] == [r["model_id"] for r in scored["rows"]]
        assert [r["score"] for r in shown["rows"]] == [r["score"] for r in scored["rows"]]
        assert shown["impact"]["models"] == str(scored["impact"]["models"])
        assert shown["counts"]["recommend"] == len(scored["recommended"])
        assert len(shown["guards"]) == sum(1 for r in scored["rows"] if r["changed_by_guardrail"])
    assert len(payload["fixFirst"]) == 1
    assert payload["fixFirst"][0]["version"] == pipeline_run["planted"]["fix_first"]["firmware_version"]
    assert len(payload["fixFirst"][0]["weekly"]) == 26
    assert payload["groups"]["family"]["rows"][0]["name"] == pipeline_run["planted"]["weak_chipset_family"]


def test_dashboard_has_no_scoring_logic(pipeline_run):
    """The page switches between precomputed scenarios. It must not recompute a score."""
    template = (ROOT / "src" / "fleet_eos" / "templates" / "dashboard.html").read_text(encoding="utf-8")
    script = template[template.rindex("<script>"):]
    for word in ("weight *", "weights[", "threshold_", "Math.log10"):
        assert word not in script.replace("current.weights[i]", ""), word


def test_memo_has_every_section_and_the_right_numbers(pipeline_run):
    results = pipeline_run["results"]
    memo = (pipeline_run["docs"] / "decision-memo.md").read_text(encoding="utf-8")
    for heading in (
        "## Recommendation", "## The list", "## What it changes", "## Guardrails and exclusions",
        "## Options considered", "## Sensitivity", "## What would change this recommendation",
        "## Notice timeline (template)", "## Caveats: what this analysis cannot know",
    ):
        assert heading in memo, heading
    default = default_scenario(results)
    names = {m["model_id"]: m["model_name"] for m in results["models"]}
    assert memo.startswith(f"# Decision memo: end of support for {len(default['recommended'])} device models")
    list_section = memo[memo.index("## The list"):memo.index("## What it changes")]
    for mid in default["recommended"]:
        assert f"| {names[mid]} |" in list_section
    impact = default["impact"]
    assert f"{impact['support_hours_per_quarter']:,} support hours per quarter" in memo
    assert fmt.compact(impact["active_devices"]) in memo
    guard_section = memo[memo.index("## Guardrails and exclusions"):memo.index("## Options considered")]
    for row in default["rows"]:
        if row["changed_by_guardrail"]:
            assert names[row["model_id"]] in guard_section


def test_memo_handles_an_empty_list(pipeline_run):
    results = json.loads(json.dumps(pipeline_run["results"]))
    default = default_scenario(results)
    default["recommended"] = []
    memo = render_memo(results)
    assert memo.startswith("# Decision memo: no end-of-support recommendation")
    assert "## Sensitivity" in memo and "## Caveats" in memo


def test_rendering_is_deterministic(pipeline_run):
    results = pipeline_run["results"]
    assert render_dashboard(results) == render_dashboard(results)
    assert render_memo(results) == render_memo(results)
    assert render_dashboard(results) == (pipeline_run["docs"] / "index.html").read_text(encoding="utf-8")
