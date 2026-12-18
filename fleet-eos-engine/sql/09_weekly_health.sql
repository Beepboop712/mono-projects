-- Weekly crash rate per model, with the share of sessions on a flagged
-- regression firmware. Used for the "fix first" drill-down.
-- Variable: window_start.

CREATE OR REPLACE TABLE weekly_health AS
SELECT
    s.model_id,
    1 + CAST(floor(date_diff('day', getvariable('window_start'), s.date) / 7) AS INTEGER) AS week_index,
    count(*)                                              AS sampled_sessions,
    count(*) FILTER (WHERE s.crashed)                     AS crashes,
    count(*) FILTER (WHERE s.crashed) / count(*)          AS crash_rate,
    count(*) FILTER (WHERE r.model_id IS NOT NULL) / count(*) AS regression_firmware_share
FROM sessions s
LEFT JOIN regressions r
       ON r.model_id = s.model_id AND r.firmware_version = s.firmware_version
GROUP BY ALL;
