"""Command line entry point: python -m fleet_eos <step>."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from . import fmt, pipeline
from .config import TIER_KEEP, TIER_RECOMMEND, TIER_WATCH


def _summary(results: dict) -> str:
    meta, fleet = results["meta"], results["fleet"]
    names = {m["model_id"]: m["model_name"] for m in results["models"]}
    lines = [
        f"Fleet EOS engine (synthetic data, seed {meta['seed']})",
        f"  window    {meta['window_start']} to {meta['window_end']}, {fleet['models']} models, "
        f"{fleet['sampled_sessions']:,} sampled sessions",
        f"  fleet     {fmt.compact(fleet['active_devices'])} active devices, crash-free "
        f"{fmt.pct(fleet['crash_free_rate'], 2)}, startup p95 {fmt.seconds(fleet['startup_p95_ms'])}, "
        f"playback failure {fmt.pct(fleet['playback_failure_rate'], 2)}",
    ]
    for scenario in results["scenarios"]:
        counts, impact = scenario["tier_counts"], scenario["impact"]
        lines.append(
            f"  {scenario['name']:<15}{counts[TIER_RECOMMEND]:>2} recommend, {counts[TIER_WATCH]:>2} watch, "
            f"{counts[TIER_KEEP]:>2} keep | {fmt.compact(impact['active_devices'])} devices "
            f"({fmt.share_pct(impact['active_share'])}), {impact['support_hours_per_quarter']:,} support hours "
            "per quarter"
        )
    sensitivity = results["sensitivity"]
    lines.append(f"  robust    {len(sensitivity['robust'])} models recommended under every weighting")
    lines.append(f"  sensitive {len(sensitivity['sensitive'])} models recommended under some weightings only")
    default = next(s for s in results["scenarios"] if s["id"] == meta["default_scenario"])
    changed = [f"{names[r['model_id']]} ({', '.join(r['flags'])})" for r in default["rows"]
               if r["changed_by_guardrail"]]
    lines.append(f"  guardrails changed the outcome for: {'; '.join(changed) if changed else 'none'}")
    return "\n".join(lines)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="fleet_eos",
        description="Fleet health and end-of-support engine. All bundled data is synthetic.",
    )
    sub = parser.add_subparsers(dest="command", required=True)

    def common(p, seed=False, docs=False):
        p.add_argument("--out", default="out", help="working folder for generated tables (default: out)")
        if seed:
            p.add_argument("--seed", type=int, default=7, help="seed for the synthetic data (default: 7)")
        if docs:
            p.add_argument("--docs", default="docs", help="folder for the dashboard and memo (default: docs)")

    common(sub.add_parser("generate", help="write synthetic tables to OUT/data"), seed=True)
    common(sub.add_parser("analyze", help="run sql/*.sql and write OUT/metrics"))
    common(sub.add_parser("score", help="score every model and write OUT/results.json"))
    common(sub.add_parser("report", help="write the dashboard and the decision memo"), docs=True)
    common(sub.add_parser("run", help="run every step in order"), seed=True, docs=True)
    return parser


def main(argv: list | None = None) -> int:
    args = build_parser().parse_args(argv)
    out = Path(args.out)
    try:
        if args.command == "generate":
            summary = pipeline.step_generate(out, seed=args.seed)
            rows = ", ".join(f"{name} {count:,}" for name, count in summary["rows"].items())
            print(f"Generated synthetic tables in {out / 'data'} (seed {args.seed}): {rows}")
        elif args.command == "analyze":
            tables = pipeline.step_analyze(out)
            print(f"Wrote {len(tables)} metric tables to {out / 'metrics'}")
        elif args.command == "score":
            print(_summary(pipeline.step_score(out)))
        elif args.command == "report":
            pipeline.step_report(out, Path(args.docs))
            print(f"Wrote {Path(args.docs) / 'index.html'} and {Path(args.docs) / 'decision-memo.md'}")
        elif args.command == "run":
            results = pipeline.run(out, Path(args.docs), seed=args.seed)
            print(_summary(results))
            print(f"  wrote     {Path(args.docs) / 'index.html'}, {Path(args.docs) / 'decision-memo.md'}, "
                  f"{out / 'results.json'}")
    except FileNotFoundError as error:
        print(f"error: {error}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
