-- Structural health: the same metrics as 01, leaving out sessions on a
-- firmware version flagged as a fixable regression (03). For models with no
-- regression this equals model_health.
--
-- This is what the reliability factor of the score uses. A bug that a firmware
-- fix can remove is not a reason to end support for the hardware.

CREATE OR REPLACE TABLE model_health_structural AS
SELECT
    s.model_id,
    count(*)                                                AS sampled_sessions,
    sum(s.weight)                                           AS sessions_weighted,
    coalesce(sum(s.weight) FILTER (WHERE s.crashed), 0)     AS crashes_weighted,
    1 - count(*) FILTER (WHERE s.crashed) / count(*)        AS crash_free_rate,
    count(*) FILTER (WHERE s.playback_error) / count(*)     AS playback_failure_rate,
    quantile_cont(s.startup_ms, 0.95)                       AS startup_p95_ms
FROM sessions s
LEFT JOIN regressions r
       ON r.model_id = s.model_id AND r.firmware_version = s.firmware_version
WHERE r.model_id IS NULL
GROUP BY s.model_id;
