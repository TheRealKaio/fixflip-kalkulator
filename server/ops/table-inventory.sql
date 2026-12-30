-- Operator-only READ-ONLY inventory. Run on the explicitly verified ImmoCheck
-- database with a SELECT-only account. Do not copy production records to CI.
-- Every statement below is SELECT; no setup, ALTER, DELETE, UPDATE or DROP.
-- TABLE_ROWS is an InnoDB estimate, not the exact count shown separately below.
SELECT DATABASE() AS selected_database, @@version AS database_version;
SELECT TABLE_NAME, ENGINE, TABLE_ROWS AS estimated_rows,
       DATA_LENGTH, INDEX_LENGTH, UPDATE_TIME AS advisory_update_time
FROM information_schema.TABLES
WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME;

-- Exact counts: skip this section if the metadata shows a missing table.
-- COUNT(*) can be expensive on large installations; run off-peak if needed.
SELECT 'nic_users' AS table_name, COUNT(*) AS exact_rows FROM nic_users
UNION ALL SELECT 'nic_challenges', COUNT(*) FROM nic_challenges
UNION ALL SELECT 'nic_sessions', COUNT(*) FROM nic_sessions
UNION ALL SELECT 'nic_settings', COUNT(*) FROM nic_settings
UNION ALL SELECT 'nic_rate_limits', COUNT(*) FROM nic_rate_limits
UNION ALL SELECT 'nic_audit', COUNT(*) FROM nic_audit
UNION ALL SELECT 'nic_statistics_daily', COUNT(*) FROM nic_statistics_daily
UNION ALL SELECT 'nic_budget_statistics', COUNT(*) FROM nic_budget_statistics
UNION ALL SELECT 'nic_budget_statistics_windows', COUNT(*) FROM nic_budget_statistics_windows
UNION ALL SELECT 'nic_media', COUNT(*) FROM nic_media
UNION ALL SELECT 'nic_user_data', COUNT(*) FROM nic_user_data
UNION ALL SELECT 'nic_user_documents', COUNT(*) FROM nic_user_documents
UNION ALL SELECT 'nic_totp', COUNT(*) FROM nic_totp
UNION ALL SELECT 'nic_totp_reset_required', COUNT(*) FROM nic_totp_reset_required
UNION ALL SELECT 'nic_employee_defaults', COUNT(*) FROM nic_employee_defaults
UNION ALL SELECT 'nic_employee_permissions', COUNT(*) FROM nic_employee_permissions
UNION ALL SELECT 'nic_coupons', COUNT(*) FROM nic_coupons
UNION ALL SELECT 'nic_product_grants', COUNT(*) FROM nic_product_grants
UNION ALL SELECT 'nic_product_usage', COUNT(*) FROM nic_product_usage
UNION ALL SELECT 'nic_email_changes', COUNT(*) FROM nic_email_changes;

-- Identify obsolete or unexpected columns and relationship dependencies.
SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT
FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE()
ORDER BY TABLE_NAME, ORDINAL_POSITION;
SELECT TABLE_NAME, COLUMN_NAME, REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME
FROM information_schema.KEY_COLUMN_USAGE
WHERE TABLE_SCHEMA=DATABASE() AND REFERENCED_TABLE_NAME IS NOT NULL
ORDER BY TABLE_NAME, COLUMN_NAME;

-- Aggregate only: count owner-state rows with retired ACTIVE draft fields.
-- Report invalid/missing draft separately. No names, IDs, documents, values
-- or archive snapshots are returned; neither deleted records nor tombstones
-- nor public demo template nor encrypted historical backups are touched.
SELECT COUNT(*) AS settlement_state_rows,
       SUM(CASE WHEN JSON_VALID(draft)=1 THEN 1 ELSE 0 END) AS valid_draft_rows,
       SUM(CASE WHEN JSON_VALID(draft)=1
                THEN JSON_CONTAINS_PATH(draft,'one','$.objects[*].wealthBasis','$.units[*].wealthBasis')
                ELSE 0 END) AS rows_with_retired_property_value,
       SUM(CASE WHEN JSON_VALID(draft)=1
                THEN JSON_CONTAINS_PATH(draft,'one','$.objects[*].heating','$.objects[*].heatingPeriods',
                                        '$.units[*].heating','$.units[*].heatingPeriods')
                ELSE 0 END) AS rows_with_retired_heating,
       SUM(CASE WHEN JSON_VALID(draft)=1 THEN JSON_CONTAINS_PATH(draft,'one','$.units[*].tenant')
                ELSE 0 END) AS rows_with_old_unit_tenant
FROM (
    SELECT JSON_UNQUOTE(JSON_EXTRACT(payload,'$.values."nic-settlement-draft-v1"')) AS draft
    FROM nic_user_data WHERE namespace='settlement-state'
) AS active_drafts;

-- OPTIONAL: run separately if the host enables Performance Schema and grants
-- the read-only account access. Do not enable/reset instrumentation on live
-- without a separate DBA approval. Zero or missing evidence means unknown.
-- SELECT OBJECT_NAME AS table_name, COUNT_READ, COUNT_WRITE
-- FROM performance_schema.table_io_waits_summary_by_table
-- WHERE OBJECT_SCHEMA=DATABASE() ORDER BY OBJECT_NAME;
