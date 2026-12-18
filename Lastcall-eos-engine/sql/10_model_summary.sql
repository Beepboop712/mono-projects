-- One row per model with everything the scoring step needs.
-- Variable: as_of.

CREATE OR REPLACE TABLE model_summary AS
WITH active_commitments AS (
    SELECT model_id, max(support_through) AS support_through, arg_max(partner, support_through) AS partner
    FROM commitments
    WHERE support_through >= getvariable('as_of')
    GROUP BY model_id
)
SELECT
    d.model_id, d.oem, d.model_name, d.device_type, d.launch_year,
    d.chipset_vendor, d.chipset_vendor || ' ' || d.chipset_family AS chipset_family,
    d.chipset_model, d.chipset_tier, d.ram_mb, d.os_family, d.os_version, d.max_sdk_version,
    d.supports_hevc, d.supports_av1, d.supports_hdr, d.drm_level,
    d.last_firmware_update, d.oem_support_status,
    date_diff('day', d.last_firmware_update, getvariable('as_of')) / 365.25 AS years_since_firmware,

    r.active_devices, r.active_share, r.viewing_hours_4w, r.viewing_share, r.trend_26w,

    h.sampled_sessions, h.sessions_weighted, h.crashes_weighted, h.playback_errors_weighted,
    h.crash_free_rate, h.playback_failure_rate, h.startup_p50_ms, h.startup_p95_ms, h.rebuffer_ratio,

    st.crash_free_rate        AS structural_crash_free_rate,
    st.playback_failure_rate  AS structural_playback_failure_rate,
    st.startup_p95_ms         AS structural_startup_p95_ms,

    g.firmware_version        AS regression_firmware,
    g.first_seen              AS regression_first_seen,
    g.crash_rate              AS regression_crash_rate,
    g.crash_rate_rest         AS regression_crash_rate_rest,
    g.z_score                 AS regression_z_score,

    c.eng_hours_per_quarter, c.cert_lab_hours_per_release, c.lab_hours_per_quarter,
    c.support_hours_per_quarter, c.support_hours_per_1k_devices,
    c.open_defects, c.blocked_feature_count, c.blocked_features,

    a.support_through         AS commitment_through,
    a.partner                 AS commitment_partner
FROM devices d
JOIN fleet_reach r USING (model_id)
JOIN model_health h USING (model_id)
JOIN model_health_structural st USING (model_id)
JOIN support_cost c USING (model_id)
LEFT JOIN regressions g USING (model_id)
LEFT JOIN active_commitments a USING (model_id)
ORDER BY d.model_id;
