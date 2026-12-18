"""Number formatting shared by the memo, the dashboard and the reason strings.

The dashboard never formats a metric itself. It shows the strings produced
here, so the memo and the dashboard always agree.
"""

from __future__ import annotations


def pct(value: float, digits: int = 1) -> str:
    """0.9913 -> '99.1%'."""
    return f"{value * 100:.{digits}f}%"


def share_pct(value: float) -> str:
    """Shares below 1% keep two decimals so small models do not read as zero."""
    percent = value * 100
    if percent < 0.995:
        return f"{percent:.2f}%"
    return f"{percent:.1f}%"


def signed_pct(value: float, digits: int = 1) -> str:
    """-0.359 -> '-35.9%', 0.02 -> '+2.0%'."""
    return f"{value * 100:+.{digits}f}%"


def points(value: float, digits: int = 2) -> str:
    """A difference between two rates, in percentage points."""
    return f"{value * 100:+.{digits}f} pts"


def compact(value: float) -> str:
    """1284 -> '1,284', 18330 -> '18.3K', 933491 -> '933K', 2106912 -> '2.1M'."""
    number = float(value)
    magnitude = abs(number)
    if magnitude >= 1e9:
        return f"{number / 1e9:.1f}B"
    if magnitude >= 1e6:
        return f"{number / 1e6:.1f}M"
    if magnitude >= 1e5:
        return f"{number / 1e3:.0f}K"
    if magnitude >= 1e4:
        return f"{number / 1e3:.1f}K"
    return f"{number:,.0f}"


def whole(value: float) -> str:
    return f"{value:,.0f}"


def seconds(milliseconds: float) -> str:
    return f"{milliseconds / 1000:.1f} s"


def hours_per_1k(value: float) -> str:
    if value < 1:
        return f"{value:.2f}"
    return f"{value:.1f}"


def long_date(iso: str) -> str:
    """'2027-12-31' -> '31 Dec 2027'."""
    months = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")
    year, month, day = iso.split("-")
    return f"{int(day)} {months[int(month) - 1]} {year}"


def short_date(iso: str) -> str:
    """'2026-06-15' -> '15 Jun'."""
    return " ".join(long_date(iso).split(" ")[:2])
