CREATE TABLE IF NOT EXISTS nic_users (
 id CHAR(32) PRIMARY KEY,
 email VARCHAR(254) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL UNIQUE,
 first_name VARCHAR(100) NOT NULL, last_name VARCHAR(100) NOT NULL,
 role ENUM('user','admin','employee') NOT NULL DEFAULT 'user',
 status ENUM('active','blocked') NOT NULL DEFAULT 'active',
 verified_at DATETIME NULL, created_at DATETIME NOT NULL,
 INDEX(status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS nic_challenges (
 id CHAR(64) PRIMARY KEY, user_id CHAR(32) NOT NULL,
 code_hash CHAR(64) NOT NULL, attempts INT NOT NULL DEFAULT 0,
 expires_at DATETIME NOT NULL, created_at DATETIME NOT NULL,
 FOREIGN KEY (user_id) REFERENCES nic_users(id) ON DELETE CASCADE,
 INDEX(user_id), INDEX(expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS nic_sessions (
 token_hash CHAR(64) PRIMARY KEY, user_id CHAR(32) NOT NULL,
 csrf_hash CHAR(64) NOT NULL, expires_at DATETIME NOT NULL, created_at DATETIME NOT NULL,
 FOREIGN KEY (user_id) REFERENCES nic_users(id) ON DELETE CASCADE,
 INDEX(user_id), INDEX(expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS nic_settings (
 id TINYINT PRIMARY KEY, payload LONGTEXT NOT NULL, revision BIGINT UNSIGNED NOT NULL DEFAULT 1,
 updated_by CHAR(32) NULL, updated_at DATETIME NOT NULL,
 CONSTRAINT nic_settings_json CHECK (JSON_VALID(payload))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS nic_rate_limits (
 bucket CHAR(64) PRIMARY KEY, hits INT NOT NULL, window_start DATETIME NOT NULL,
 INDEX(window_start)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS nic_audit (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 actor_id CHAR(32) NULL, action VARCHAR(50) NOT NULL, target_id CHAR(32) NULL,
 created_at DATETIME NOT NULL, INDEX(created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS nic_statistics_daily (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 stat_date DATE NOT NULL,
 event_name VARCHAR(24) NOT NULL,
 dimension_hash CHAR(64) NOT NULL,
 section_name VARCHAR(16) NOT NULL DEFAULT '',
 calculator VARCHAR(16) NOT NULL DEFAULT '',
 device VARCHAR(32) NOT NULL DEFAULT '',
 operating_system VARCHAR(40) NOT NULL DEFAULT '',
 source VARCHAR(120) NOT NULL DEFAULT '',
 hits BIGINT UNSIGNED NOT NULL DEFAULT 0,
 UNIQUE KEY nic_statistics_event_bucket (stat_date,event_name,dimension_hash),
 INDEX(stat_date), INDEX(event_name,stat_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS nic_budget_statistics (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 stat_date DATE NOT NULL,
 monthly_income INT UNSIGNED NOT NULL,
 monthly_expenses INT UNSIGNED NOT NULL,
 loan_amount INT UNSIGNED NOT NULL,
 adults TINYINT UNSIGNED NOT NULL,
 children TINYINT UNSIGNED NOT NULL,
 INDEX(stat_date,id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Short-lived, consented deduplication state. Not part of data backups.
CREATE TABLE IF NOT EXISTS nic_budget_statistics_windows (
 window_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
 budget_id BIGINT UNSIGNED NULL,
 expires_at DATETIME NOT NULL,
 last_sequence BIGINT UNSIGNED NOT NULL DEFAULT 0,
 FOREIGN KEY (budget_id) REFERENCES nic_budget_statistics(id) ON DELETE CASCADE,
 INDEX(expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS nic_media (
 id CHAR(36) PRIMARY KEY,name VARCHAR(255) NOT NULL,mime_type VARCHAR(64) NOT NULL,
 file_data MEDIUMBLOB NOT NULL,size_bytes INT UNSIGNED NOT NULL,uploaded_by CHAR(32) NULL,
 created_at DATETIME NOT NULL,INDEX(created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Private application state: exclusively owned by authenticated accounts.
CREATE TABLE IF NOT EXISTS nic_user_data (
 user_id CHAR(32) NOT NULL,
 namespace VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 payload LONGTEXT NOT NULL,
 revision BIGINT UNSIGNED NOT NULL DEFAULT 1,
 updated_at DATETIME NOT NULL,
 PRIMARY KEY (user_id, namespace),
 FOREIGN KEY (user_id) REFERENCES nic_users(id) ON DELETE CASCADE,
 CONSTRAINT nic_user_data_json CHECK (JSON_VALID(payload))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- Private settlement documents; account deletion cascades to binary data.
CREATE TABLE IF NOT EXISTS nic_user_documents (user_id CHAR(32) NOT NULL, kind VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, document_key VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, metadata LONGTEXT NOT NULL, binary_data MEDIUMBLOB NULL, binary_field VARCHAR(8) NULL, mime_type VARCHAR(80) NULL, updated_at DATETIME NOT NULL, PRIMARY KEY(user_id,kind,document_key), FOREIGN KEY(user_id) REFERENCES nic_users(id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS nic_totp (user_id CHAR(32) PRIMARY KEY, secret_cipher VARBINARY(256) NOT NULL, enabled TINYINT NOT NULL DEFAULT 0, last_step BIGINT NOT NULL DEFAULT -1, recovery_hashes TEXT NOT NULL, expires_at DATETIME NULL, FOREIGN KEY(user_id) REFERENCES nic_users(id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS nic_totp_reset_required (user_id CHAR(32) PRIMARY KEY, created_at DATETIME NOT NULL, FOREIGN KEY(user_id) REFERENCES nic_users(id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS nic_employee_defaults (
 id TINYINT PRIMARY KEY,
 policy LONGTEXT NOT NULL,
 CONSTRAINT nic_employee_defaults_json CHECK(JSON_VALID(policy))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS nic_employee_permissions (
 user_id CHAR(32) PRIMARY KEY,
 policy LONGTEXT NOT NULL,
 FOREIGN KEY(user_id) REFERENCES nic_users(id) ON DELETE CASCADE,
 CONSTRAINT nic_employee_permissions_json CHECK(JSON_VALID(policy))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS nic_coupons (
 id CHAR(32) PRIMARY KEY,
 code VARCHAR(48) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
 label VARCHAR(100) NOT NULL,
 product VARCHAR(40) NOT NULL,
 kind ENUM('access','percent','fixed') NOT NULL,
 value INT UNSIGNED NULL,
 days INT UNSIGNED NULL,
 quantity INT UNSIGNED NULL,
 starts_at DATETIME NOT NULL,
 ends_at DATETIME NULL,
 max_uses INT UNSIGNED NOT NULL,
 used INT UNSIGNED NOT NULL DEFAULT 0,
 enabled TINYINT NOT NULL DEFAULT 0,
 created_at DATETIME NOT NULL,
 settlement_limit INT UNSIGNED NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS nic_product_grants (
 id CHAR(32) PRIMARY KEY,
 user_id CHAR(32) NOT NULL,
 coupon_id CHAR(32) NULL,
 product VARCHAR(40) NOT NULL,
 starts_at DATETIME NOT NULL,
 ends_at DATETIME NULL,
 remaining INT UNSIGNED NULL,
 reason VARCHAR(100) NOT NULL,
 created_at DATETIME NOT NULL,
 revoked_at DATETIME NULL,
 UNIQUE KEY nic_coupon_owner(coupon_id,user_id),
 INDEX nic_product_owner(user_id,product),
 FOREIGN KEY(user_id) REFERENCES nic_users(id) ON DELETE CASCADE,
 FOREIGN KEY(coupon_id) REFERENCES nic_coupons(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS nic_product_usage (
 user_id CHAR(32) NOT NULL,
 product VARCHAR(40) NOT NULL,
 fulfillment_key CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 fulfilled_at DATETIME NOT NULL,
 PRIMARY KEY(user_id,product,fulfillment_key),
 FOREIGN KEY(user_id) REFERENCES nic_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Temporary email-change challenge; included in canonical schema on fresh setup.
CREATE TABLE IF NOT EXISTS nic_email_changes (user_id CHAR(32) PRIMARY KEY, old_email VARCHAR(254) NOT NULL, new_email VARCHAR(254) NOT NULL, token_hash CHAR(64) UNIQUE NULL, code_hash CHAR(64) NOT NULL, stage VARCHAR(16) NOT NULL, attempts INT NOT NULL DEFAULT 0, expires_at DATETIME NOT NULL, FOREIGN KEY (user_id) REFERENCES nic_users(id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
