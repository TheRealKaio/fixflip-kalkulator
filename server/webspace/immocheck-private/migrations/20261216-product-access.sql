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
 created_at DATETIME NOT NULL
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
