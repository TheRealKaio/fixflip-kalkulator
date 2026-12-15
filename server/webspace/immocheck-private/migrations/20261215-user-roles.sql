ALTER TABLE nic_users MODIFY COLUMN role ENUM('user','admin','employee') NOT NULL DEFAULT 'user';
