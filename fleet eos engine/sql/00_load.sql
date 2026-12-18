-- Load the input tables with explicit types.
-- Money-like and ratio columns are DECIMAL so sums are exact and the pipeline
-- gives the same answer on every machine.
-- Variables (set by fleet_eos.analyze): data_dir.

CREATE OR REPLACE TABLE devices AS
SELECT * FROM read_csv(getvariable('data_dir') || '/devices.csv', header = true, columns = {
    'model_id': 'VARCHAR', 'oem': 'VARCHAR', 'model_name': 'VARCHAR', 'device_type': 'VARCHAR',
    'launch_year': 'INTEGER', 'chipset_vendor': 'VARCHAR', 'chipset_family': 'VARCHAR',
    'chipset_model': 'VARCHAR', 'chipset_tier': 'VARCHAR', 'ram_mb': 'INTEGER',
    'os_family': 'VARCHAR', 'os_version': 'VARCHAR', 'max_sdk_version': 'VARCHAR',
    'supports_hevc': 'BOOLEAN', 'supports_av1': 'BOOLEAN', 'supports_hdr': 'BOOLEAN',
    'drm_level': 'VARCHAR', 'last_firmware_update': 'DATE', 'oem_support_status': 'VARCHAR'
});

CREATE OR REPLACE TABLE fleet_weekly AS
SELECT * FROM read_csv(getvariable('data_dir') || '/fleet_weekly.csv', header = true, columns = {
    'model_id': 'VARCHAR', 'week_index': 'INTEGER', 'week_start': 'DATE',
    'active_devices': 'BIGINT', 'viewing_hours': 'BIGINT'
});

CREATE OR REPLACE TABLE sessions AS
SELECT * FROM read_csv(getvariable('data_dir') || '/sessions.csv', header = true, columns = {
    'date': 'DATE', 'model_id': 'VARCHAR', 'firmware_version': 'VARCHAR', 'sdk_version': 'VARCHAR',
    'startup_ms': 'INTEGER', 'crashed': 'BOOLEAN', 'playback_error': 'BOOLEAN',
    'rebuffer_ratio': 'DECIMAL(6,4)', 'watch_minutes': 'DECIMAL(8,1)', 'weight': 'INTEGER'
});

CREATE OR REPLACE TABLE support_costs AS
SELECT * FROM read_csv(getvariable('data_dir') || '/support_costs.csv', header = true, columns = {
    'model_id': 'VARCHAR', 'eng_hours_per_quarter': 'INTEGER', 'cert_lab_hours_per_release': 'INTEGER',
    'open_defects': 'INTEGER', 'blocked_feature_count': 'INTEGER', 'blocked_features': 'VARCHAR'
});

CREATE OR REPLACE TABLE commitments AS
SELECT * FROM read_csv(getvariable('data_dir') || '/commitments.csv', header = true, columns = {
    'model_id': 'VARCHAR', 'partner': 'VARCHAR', 'support_through': 'DATE', 'note': 'VARCHAR'
});

CREATE OR REPLACE TABLE platform_features AS
SELECT * FROM read_csv(getvariable('data_dir') || '/platform_features.csv', header = true, columns = {
    'feature': 'VARCHAR', 'min_sdk_version': 'VARCHAR', 'min_ram_mb': 'INTEGER', 'requires': 'VARCHAR'
});
