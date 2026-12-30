-- Short-lived, consented deduplication state. Not part of data backups.
CREATE TABLE IF NOT EXISTS nic_budget_statistics_windows (
 window_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
 budget_id BIGINT UNSIGNED NULL,
 expires_at DATETIME NOT NULL,
 last_sequence BIGINT UNSIGNED NOT NULL DEFAULT 0,
 FOREIGN KEY (budget_id) REFERENCES nic_budget_statistics(id) ON DELETE CASCADE,
 INDEX(expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
