-- Health per device model, from sampled sessions.
-- Every sampled session of one model carries the same weight, so plain counts
-- give the right rates here. Fleet and group rollups (07, 08) use the weights.

CREATE OR REPLACE TABLE model_health AS
SELECT
    model_id,
    count(*)                                                AS sampled_sessions,
    count(*) FILTER (WHERE crashed)                         AS crashes,
    count(*) FILTER (WHERE playback_error)                  AS playback_errors,
    sum(weight)                                             AS sessions_weighted,
    coalesce(sum(weight) FILTER (WHERE crashed), 0)         AS crashes_weighted,
    coalesce(sum(weight) FILTER (WHERE playback_error), 0)  AS playback_errors_weighted,
    1 - count(*) FILTER (WHERE crashed) / count(*)          AS crash_free_rate,
    count(*) FILTER (WHERE playback_error) / count(*)       AS playback_failure_rate,
    quantile_cont(startup_ms, 0.50)                         AS startup_p50_ms,
    quantile_cont(startup_ms, 0.95)                         AS startup_p95_ms,
    -- Watch-time-weighted mean of the per-session rebuffer ratio.
    CAST(sum(rebuffer_ratio * watch_minutes) AS DOUBLE)
        / CAST(sum(watch_minutes) AS DOUBLE)                AS rebuffer_ratio
FROM sessions
GROUP BY model_id;
