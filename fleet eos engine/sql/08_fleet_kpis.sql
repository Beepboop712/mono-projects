-- Fleet-wide headline figures, weighted the same way as 07.

CREATE OR REPLACE TABLE fleet_kpis AS
WITH ranked AS (
    SELECT
        startup_ms, crashed, playback_error, weight, rebuffer_ratio, watch_minutes,
        sum(weight) OVER (ORDER BY startup_ms) AS cumulative_weight,
        sum(weight) OVER ()                    AS total_weight
    FROM sessions
),
session_kpis AS (
    SELECT
        count(*)                                                              AS sampled_sessions,
        sum(weight)                                                           AS sessions_weighted,
        coalesce(sum(weight) FILTER (WHERE crashed), 0)                       AS crashes_weighted,
        coalesce(sum(weight) FILTER (WHERE playback_error), 0)                AS playback_errors_weighted,
        1 - coalesce(sum(weight) FILTER (WHERE crashed), 0) / sum(weight)     AS crash_free_rate,
        coalesce(sum(weight) FILTER (WHERE playback_error), 0) / sum(weight)  AS playback_failure_rate,
        min(startup_ms) FILTER (WHERE cumulative_weight >= 0.50 * total_weight) AS startup_p50_ms,
        min(startup_ms) FILTER (WHERE cumulative_weight >= 0.95 * total_weight) AS startup_p95_ms,
        CAST(sum(weight * rebuffer_ratio * watch_minutes) AS DOUBLE)
            / CAST(sum(weight * watch_minutes) AS DOUBLE)                     AS rebuffer_ratio
    FROM ranked
),
reach AS (
    SELECT
        count(*)                 AS models,
        sum(active_devices)      AS active_devices,
        sum(viewing_hours_week)  AS viewing_hours_week,
        sum(viewing_hours_4w)    AS viewing_hours_4w
    FROM fleet_reach
)
SELECT *, (SELECT count(*) FROM platform_features) AS platform_feature_count
FROM session_kpis, reach;
