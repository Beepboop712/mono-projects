-- Health per model and firmware version. Feeds regression detection (03).

CREATE OR REPLACE TABLE firmware_health AS
SELECT
    model_id,
    firmware_version,
    min(date)                                           AS first_seen,
    count(*)                                            AS sampled_sessions,
    count(*) FILTER (WHERE crashed)                     AS crashes,
    count(*) / sum(count(*)) OVER (PARTITION BY model_id) AS session_share,
    count(*) FILTER (WHERE crashed) / count(*)          AS crash_rate,
    count(*) FILTER (WHERE playback_error) / count(*)   AS playback_failure_rate,
    quantile_cont(startup_ms, 0.95)                     AS startup_p95_ms
FROM sessions
GROUP BY model_id, firmware_version;
