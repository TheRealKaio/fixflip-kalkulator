CREATE TABLE IF NOT EXISTS nic_product_usage (
 user_id CHAR(32) NOT NULL,
 product VARCHAR(40) NOT NULL,
 fulfillment_key CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 fulfilled_at DATETIME NOT NULL,
 PRIMARY KEY(user_id,product,fulfillment_key),
 FOREIGN KEY(user_id) REFERENCES nic_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
