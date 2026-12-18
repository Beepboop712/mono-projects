-- Support cost per model and per 1,000 active devices.
-- Variable: releases_per_quarter.

CREATE OR REPLACE TABLE support_cost AS
SELECT
    c.model_id,
    c.eng_hours_per_quarter,
    c.cert_lab_hours_per_release,
    c.cert_lab_hours_per_release * getvariable('releases_per_quarter')   AS lab_hours_per_quarter,
    c.eng_hours_per_quarter
        + c.cert_lab_hours_per_release * getvariable('releases_per_quarter') AS support_hours_per_quarter,
    (c.eng_hours_per_quarter
        + c.cert_lab_hours_per_release * getvariable('releases_per_quarter'))
        / (r.active_devices / 1000.0)                                    AS support_hours_per_1k_devices,
    c.open_defects,
    c.blocked_feature_count,
    c.blocked_features
FROM support_costs c
JOIN fleet_reach r USING (model_id);
