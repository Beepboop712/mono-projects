-- Reach and trend per model, from the weekly fleet table.
--   active_share   share of active devices in the latest week
--   viewing_share  share of viewing hours over the latest four weeks
--   trend_26w      average active devices in the last four weeks against the
--                  first four weeks, minus 1

CREATE OR REPLACE TABLE fleet_reach AS
WITH latest AS (
    SELECT max(week_index) AS last_week FROM fleet_weekly
),
current_week AS (
    SELECT f.model_id, f.active_devices, f.viewing_hours
    FROM fleet_weekly f, latest
    WHERE f.week_index = latest.last_week
),
recent AS (
    SELECT f.model_id, sum(f.viewing_hours) AS viewing_hours_4w, avg(f.active_devices) AS active_last4
    FROM fleet_weekly f, latest
    WHERE f.week_index > latest.last_week - 4
    GROUP BY f.model_id
),
early AS (
    SELECT model_id, avg(active_devices) AS active_first4
    FROM fleet_weekly
    WHERE week_index <= 4
    GROUP BY model_id
)
SELECT
    c.model_id,
    c.active_devices,
    c.viewing_hours                                        AS viewing_hours_week,
    c.active_devices / sum(c.active_devices) OVER ()       AS active_share,
    r.viewing_hours_4w,
    r.viewing_hours_4w / sum(r.viewing_hours_4w) OVER ()   AS viewing_share,
    r.active_last4 / e.active_first4 - 1                   AS trend_26w
FROM current_week c
JOIN recent r USING (model_id)
JOIN early e USING (model_id);
