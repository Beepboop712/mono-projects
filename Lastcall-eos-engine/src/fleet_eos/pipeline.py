"""The four pipeline steps and the files they hand to each other.

  generate  ->  out/data/*.csv
  analyze   ->  out/metrics/*.csv, out/metrics.json
  score     ->  out/results.json
  report    ->  docs/index.html, docs/decision-memo.md
"""

from __future__ import annotations

import json
from pathlib import Path

from .analyze import analyze
from .config import Config, DEFAULT_CONFIG
from .generate import generate
from .memo import render_memo
from .report import render_dashboard
from .scoring import score_fleet


def _write_json(path: Path, payload) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")


def _read_json(path: Path, step: str):
    if not path.exists():
        raise FileNotFoundError(f"{path} not found. Run the {step} step first.")
    return json.loads(path.read_text(encoding="utf-8"))


def step_generate(out_dir: Path, seed: int = 7, cfg: Config = DEFAULT_CONFIG) -> dict:
    return generate(Path(out_dir), seed=seed, cfg=cfg)


def step_analyze(out_dir: Path, cfg: Config = DEFAULT_CONFIG) -> dict:
    tables = analyze(Path(out_dir), cfg=cfg)
    _write_json(Path(out_dir) / "metrics.json", tables)
    return tables


def step_score(out_dir: Path, cfg: Config = DEFAULT_CONFIG) -> dict:
    out_dir = Path(out_dir)
    tables = _read_json(out_dir / "metrics.json", "analyze")
    manifest = _read_json(out_dir / "data" / "manifest.json", "generate")
    results = score_fleet(tables, cfg=cfg, seed=manifest.get("seed"))
    _write_json(out_dir / "results.json", results)
    return results


def step_report(out_dir: Path, docs_dir: Path) -> dict:
    results = _read_json(Path(out_dir) / "results.json", "score")
    docs_dir = Path(docs_dir)
    docs_dir.mkdir(parents=True, exist_ok=True)
    (docs_dir / "index.html").write_text(render_dashboard(results), encoding="utf-8")
    (docs_dir / "decision-memo.md").write_text(render_memo(results), encoding="utf-8")
    return results


def run(out_dir: Path, docs_dir: Path, seed: int = 7, cfg: Config = DEFAULT_CONFIG) -> dict:
    """Run every step in order and return the results."""
    step_generate(out_dir, seed=seed, cfg=cfg)
    step_analyze(out_dir, cfg=cfg)
    step_score(out_dir, cfg=cfg)
    return step_report(out_dir, docs_dir)
