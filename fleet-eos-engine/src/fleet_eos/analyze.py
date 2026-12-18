"""Run the SQL in sql/ against the generated tables and collect the results.

All metric logic lives in the SQL files so it can be read and reviewed on its
own. This module only sets variables, runs the files in name order, and turns
the result tables into plain Python rows.
"""

from __future__ import annotations

import csv
import os
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path

import duckdb

from .config import Config, DEFAULT_CONFIG

REPO_ROOT = Path(__file__).resolve().parents[2]

# Result tables and the order their rows are returned in.
RESULT_TABLES = {
    "model_summary": "model_id",
    "firmware_health": "model_id, firmware_version",
    "regressions": "model_id",
    "group_health": "dimension, group_name",
    "fleet_kpis": "1",
    "weekly_health": "model_id, week_index",
}


def sql_dir() -> Path:
    """Folder holding the numbered SQL files (override with FLEET_EOS_SQL_DIR)."""
    path = Path(os.environ.get("FLEET_EOS_SQL_DIR", REPO_ROOT / "sql"))
    if not path.is_dir():
        raise FileNotFoundError(
            f"SQL folder not found at {path}. Run from a checkout of the repo "
            "(pip install -e .) or set FLEET_EOS_SQL_DIR."
        )
    return path


def _plain(value):
    """Convert DuckDB values to JSON-friendly Python values."""
    if isinstance(value, Decimal):
        return int(value) if value == value.to_integral_value() else float(value)
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    return value


def _set_variables(con: duckdb.DuckDBPyConnection, data_dir: Path, cfg: Config) -> None:
    escaped = str(data_dir).replace("'", "''")
    statements = [
        f"SET VARIABLE data_dir = '{escaped}'",
        f"SET VARIABLE window_start = DATE '{cfg.window_start.isoformat()}'",
        f"SET VARIABLE as_of = DATE '{cfg.as_of.isoformat()}'",
        f"SET VARIABLE releases_per_quarter = {int(cfg.releases_per_quarter)}",
        f"SET VARIABLE reg_min_sessions = {int(cfg.regression_min_sessions)}",
        f"SET VARIABLE reg_min_gap = CAST({cfg.regression_min_gap!r} AS DOUBLE)",
        f"SET VARIABLE reg_min_ratio = CAST({cfg.regression_min_ratio!r} AS DOUBLE)",
        f"SET VARIABLE reg_min_z = CAST({cfg.regression_min_z!r} AS DOUBLE)",
    ]
    for statement in statements:
        con.execute(statement)


def _fetch(con: duckdb.DuckDBPyConnection, table: str, order_by: str) -> list:
    cursor = con.execute(f"SELECT * FROM {table} ORDER BY {order_by}")
    columns = [column[0] for column in cursor.description]
    return [dict(zip(columns, (_plain(v) for v in row))) for row in cursor.fetchall()]


def analyze(out_dir: Path, cfg: Config = DEFAULT_CONFIG) -> dict:
    """Compute every metric table. Returns {table name: list of row dicts}."""
    out_dir = Path(out_dir)
    data_dir = out_dir / "data"
    if not (data_dir / "sessions.csv").exists():
        raise FileNotFoundError(f"No generated data in {data_dir}. Run the generate step first.")

    con = duckdb.connect(":memory:")
    try:
        con.execute("SET threads = 1")  # stable row order and float sums
        _set_variables(con, data_dir.resolve(), cfg)
        for path in sorted(sql_dir().glob("*.sql")):
            con.execute(path.read_text(encoding="utf-8"))
        tables = {name: _fetch(con, name, order) for name, order in RESULT_TABLES.items()}
    finally:
        con.close()

    metrics_dir = out_dir / "metrics"
    metrics_dir.mkdir(parents=True, exist_ok=True)
    for name, rows in tables.items():
        with (metrics_dir / f"{name}.csv").open("w", newline="", encoding="utf-8") as handle:
            writer = csv.writer(handle, lineterminator="\n")
            if rows:
                writer.writerow(rows[0].keys())
                writer.writerows([list(row.values()) for row in rows])
    return tables
