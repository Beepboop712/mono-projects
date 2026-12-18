-- Health by OS family, chipset vendor, chipset family and device type.
-- These rollups mix models with different sampling rates, so every figure is
-- weighted by the number of real sessions each sampled row stands for.
-- Weighted percentile: the smallest startup time at which the cumulative
-- weight reaches the percentile.

CREATE OR REPLACE TABLE group_health AS
WITH tagged AS (
    SELECT
        s.model_id, s.startup_ms, s.crashed, s.playback_error, s.weight,
        d.os_family, d.chipset_vendor, d.device_type,
        d.chipset_vendor || ' ' || d.chipset_family AS chipset_family
    FROM sessions s
    JOIN devices d USING (model_id)
),
long AS (
    SELECT 'os_family' AS dimension, os_family AS group_name, model_id, startup_ms, crashed, playback_error, weight FROM tagged
    UNION ALL
    SELECT 'chipset_vendor', chipset_vendor, model_id, startup_ms, crashed, playback_error, weight FROM tagged
    UNION ALL
    SELECT 'chipset_family', chipset_family, model_id, startup_ms, crashed, playback_error, weight FROM tagged
    UNION ALL
    SELECT 'device_type', device_type, model_id, startup_ms, crashed, playback_error, weight FROM tagged
),
ranked AS (
    SELECT
        *,
        sum(weight) OVER (PARTITION BY dimension, group_name ORDER BY startup_ms) AS cumulative_weight,
        sum(weight) OVER (PARTITION BY dimension, group_name)                   AS total_weight
    FROM long
)
SELECT
    dimension,
    group_name,
    count(DISTINCT model_id)                                              AS models,
    count(*)                                                              AS sampled_sessions,
    sum(weight)                                                           AS sessions_weighted,
    1 - coalesce(sum(weight) FILTER (WHERE crashed), 0) / sum(weight)     AS crash_free_rate,
    coalesce(sum(weight) FILTER (WHERE playback_error), 0) / sum(weight)  AS playback_failure_rate,
    min(startup_ms) FILTER (WHERE cumulative_weight >= 0.50 * total_weight) AS startup_p50_ms,
    min(startup_ms) FILTER (WHERE cumulative_weight >= 0.95 * total_weight) AS startup_p95_ms
FROM ranked
GROUP BY dimension, group_name;
