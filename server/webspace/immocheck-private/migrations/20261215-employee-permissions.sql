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
