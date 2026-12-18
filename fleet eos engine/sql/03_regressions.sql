-- Fixable regressions: one firmware version whose crash rate is far above the
-- rest of the same model.
--
-- A version is flagged only when all four conditions hold, so sampling noise
-- on a small firmware slice does not trigger it:
--   1. both sides have at least reg_min_sessions sampled sessions
--   2. its crash rate is at least reg_min_gap higher than the rest (absolute)
--   3. its crash rate is at least reg_min_ratio times the rest
--   4. a two-proportion z statistic of at least reg_min_z
-- Variables: reg_min_sessions, reg_min_gap, reg_min_ratio, reg_min_z.

CREATE OR REPLACE TABLE regressions AS
WITH totals AS (
    SELECT model_id, sum(sampled_sessions) AS n_all, sum(crashes) AS x_all, count(*) AS versions
    FROM firmware_health
    GROUP BY model_id
),
compared AS (
    SELECT
        f.model_id,
        f.firmware_version,
        f.first_seen,
        f.sampled_sessions                 AS n_fw,
        f.crashes                          AS x_fw,
        t.n_all - f.sampled_sessions       AS n_rest,
        t.x_all - f.crashes                AS x_rest
    FROM firmware_health f
    JOIN totals t USING (model_id)
    WHERE t.versions >= 2
),
rated AS (
    SELECT
        *,
        x_fw / n_fw                        AS crash_rate,
        x_rest / n_rest                    AS crash_rate_rest,
        (x_fw + x_rest) / (n_fw + n_rest)  AS pooled
    FROM compared
    WHERE n_fw >= getvariable('reg_min_sessions')
      AND n_rest >= getvariable('reg_min_sessions')
),
tested AS (
    SELECT
        *,
        (crash_rate - crash_rate_rest)
            / sqrt(pooled * (1 - pooled) * (1.0 / n_fw + 1.0 / n_rest)) AS z_score
    FROM rated
    WHERE pooled > 0 AND pooled < 1
)
SELECT
    model_id,
    firmware_version,
    first_seen,
    n_fw             AS sampled_sessions,
    crash_rate,
    n_rest           AS sampled_sessions_rest,
    crash_rate_rest,
    z_score
FROM tested
WHERE crash_rate - crash_rate_rest >= getvariable('reg_min_gap')
  AND crash_rate >= getvariable('reg_min_ratio') * crash_rate_rest
  AND z_score >= getvariable('reg_min_z')
QUALIFY row_number() OVER (PARTITION BY model_id ORDER BY z_score DESC, firmware_version) = 1;
