"""Repo-level checks: committed outputs are fresh, and the writing rules hold everywhere."""

from __future__ import annotations

from conftest import DASHES, REAL_NAME_PATTERN, ROOT, default_scenario

from fleet_eos import fmt

SKIP_DIRS = {".venv", "out", ".git", "__pycache__", ".pytest_cache", "build", "dist"}
TEXT_SUFFIXES = {".py", ".sql", ".md", ".html", ".toml", ".yml", ".yaml", ".txt", ".cfg", ""}


def _text_files():
    for path in sorted(ROOT.rglob("*")):
        if not path.is_file() or SKIP_DIRS & set(path.relative_to(ROOT).parts):
            continue
        if any(part.endswith(".egg-info") for part in path.parts):
            continue
        if path.suffix in TEXT_SUFFIXES or path.name in ("Makefile", "LICENSE", ".gitignore"):
            yield path


def test_committed_dashboard_and_memo_are_fresh(pipeline_run):
    """docs/ is committed so a reviewer can read it without running anything. It must match a fresh run."""
    for name in ("index.html", "decision-memo.md"):
        committed = (ROOT / "docs" / name).read_text(encoding="utf-8")
        fresh = (pipeline_run["docs"] / name).read_text(encoding="utf-8")
        assert committed == fresh, f"docs/{name} is stale. Run `make run` and commit the result."


def test_no_long_dashes_anywhere():
    for path in _text_files():
        text = path.read_text(encoding="utf-8")
        for dash in DASHES:
            assert dash not in text, f"long dash in {path.relative_to(ROOT)}"


def test_repo_is_vendor_neutral():
    for path in _text_files():
        if path.name == "conftest.py":  # the list of names to avoid lives there
            continue
        match = REAL_NAME_PATTERN.search(path.read_text(encoding="utf-8"))
        assert match is None, f"real name {match.group(0)!r} in {path.relative_to(ROOT)}"


def test_readme_is_labeled_and_quotes_the_real_run(pipeline_run):
    readme = (ROOT / "README.md").read_text(encoding="utf-8")
    assert "All data is synthetic" in readme
    assert "Not affiliated with any streaming service or device maker." in readme
    assert "## How This Was Built" in readme
    results = pipeline_run["results"]
    default, fleet = default_scenario(results), results["fleet"]
    impact = default["impact"]
    expected = [
        f"{fleet['sampled_sessions']:,} sampled sessions",
        fmt.compact(fleet["active_devices"]),
        fmt.pct(fleet["crash_free_rate"], 2),
        f"{impact['models']} of {fleet['models']} models",
        fmt.compact(impact["active_devices"]),
        fmt.share_pct(impact["active_share"]),
        f"{impact['support_hours_per_quarter']:,}",
        f"{len(results['sensitivity']['robust'])} hold under all",
    ]
    for snippet in expected:
        assert snippet in readme, f"README does not quote {snippet!r} from the seed 7 run"
