"""Thresholds, scales and scenario weights.

Every number in this file is a product decision, not a law of nature. Each one
is explained in docs/methodology.md. Change them here and re-run the pipeline;
nothing else in the code hard-codes a threshold.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass
from datetime import date, timedelta

# Order matters: it is the column order in the dashboard and the memo.
FACTORS = (
    "low_reach",
    "decline",
    "reliability_gap",
    "support_cost",
    "security_exposure",
    "capability_drag",
)

FACTOR_LABELS = {
    "low_reach": "Low reach",
    "decline": "Declining use",
    "reliability_gap": "Reliability gap",
    "support_cost": "Support cost",
    "security_exposure": "Security exposure",
    "capability_drag": "Capability drag",
}

# One-word column headers for the ranking table.
FACTOR_SHORT_LABELS = {
    "low_reach": "Reach",
    "decline": "Decline",
    "reliability_gap": "Reliability",
    "support_cost": "Cost",
    "security_exposure": "Security",
    "capability_drag": "Capability",
}

TIER_RECOMMEND = "Recommend end of support"
TIER_WATCH = "Watch"
TIER_KEEP = "Keep"
TIERS = (TIER_RECOMMEND, TIER_WATCH, TIER_KEEP)

FLAG_FIX_FIRST = "Fix first"
FLAG_COMMITMENT = "Blocked by commitment"
FLAG_REACH = "Protected by reach"


@dataclass(frozen=True)
class Scenario:
    """A named set of factor weights. Weights follow the order of FACTORS and sum to 1."""

    id: str
    name: str
    intent: str
    weights: tuple

    def weight_map(self) -> dict:
        return dict(zip(FACTORS, self.weights))


SCENARIOS = (
    Scenario(
        "balanced",
        "Balanced",
        "Default weighting. Used for the decision memo.",
        (0.25, 0.10, 0.20, 0.20, 0.15, 0.10),
    ),
    Scenario(
        "member_first",
        "Member-first",
        "Reach and day-to-day experience count most. Cost counts least.",
        (0.40, 0.10, 0.25, 0.05, 0.10, 0.10),
    ),
    Scenario(
        "cost_first",
        "Cost-first",
        "Support cost per device counts most.",
        (0.15, 0.10, 0.10, 0.45, 0.10, 0.10),
    ),
    Scenario(
        "security_first",
        "Security-first",
        "Stale firmware and software-only DRM count most.",
        (0.15, 0.05, 0.10, 0.10, 0.45, 0.15),
    ),
)

DEFAULT_SCENARIO = "balanced"


@dataclass(frozen=True)
class Config:
    # Data window. Fixed dates keep the committed outputs reproducible.
    weeks: int = 26
    window_end: date = date(2026, 12, 13)  # Sunday, last day of the last week
    as_of: date = date(2026, 12, 14)  # the day the review is run

    # Factor scales. Each maps a metric onto 0..1, where 1 is the strongest
    # case for ending support.
    reach_floor_share: float = 0.0005  # at or below 0.05% of active devices -> 1.0
    reach_ceiling_share: float = 0.03  # at or above 3% of active devices -> 0.0
    decline_full: float = -0.40  # 26-week change at or below -40% -> 1.0
    crash_gap_full: float = 0.03  # crash rate 3 points above fleet -> 1.0
    startup_gap_full_ms: float = 8000.0  # startup p95 8 s above fleet -> 1.0
    playback_gap_full: float = 0.02  # playback failure 2 points above fleet -> 1.0
    reliability_mix: tuple = (0.5, 0.3, 0.2)  # crash, startup, playback
    cost_floor: float = 0.1  # support hours per 1,000 devices per quarter -> 0.0
    cost_ceiling: float = 10.0  # support hours per 1,000 devices per quarter -> 1.0
    stale_firmware_full_years: float = 5.0  # years since last OEM firmware -> 1.0
    security_mix: tuple = (0.7, 0.3)  # stale firmware, software-only DRM

    # Tier thresholds on the 0..100 score.
    recommend_threshold: float = 60.0
    watch_threshold: float = 40.0

    # Guardrails. These override the score.
    reach_guardrail_share: float = 0.01  # 1% of active devices or of viewing hours

    # Fixable-regression detection (one firmware version against the rest).
    regression_min_sessions: int = 300
    regression_min_gap: float = 0.02  # crash rate at least 2 points higher
    regression_min_ratio: float = 3.0  # and at least 3 times the rest
    regression_min_z: float = 4.0  # and unlikely to be sampling noise

    # Cost model.
    releases_per_quarter: int = 2
    freeze_retained_eng_share: float = 0.25  # assumption used in the memo only

    # Generic notice timeline used in the memo (days after the decision).
    notice_partner_days: int = 30
    notice_member_days: int = 90
    freeze_days: int = 180
    review_days: int = 270

    @property
    def window_start(self) -> date:
        return self.window_end - timedelta(days=self.weeks * 7 - 1)

    def week_start(self, week_index: int) -> date:
        """Monday of week 1..weeks."""
        return self.window_start + timedelta(days=(week_index - 1) * 7)

    def as_public_dict(self) -> dict:
        data = asdict(self)
        data["window_start"] = self.window_start.isoformat()
        data["window_end"] = self.window_end.isoformat()
        data["as_of"] = self.as_of.isoformat()
        data["reliability_mix"] = list(self.reliability_mix)
        data["security_mix"] = list(self.security_mix)
        return data


DEFAULT_CONFIG = Config()
