-- up
ALTER TABLE `orders` MODIFY COLUMN `source` VARCHAR(60) NOT NULL DEFAULT 'manual';

-- down
ALTER TABLE `orders` MODIFY COLUMN `source` ENUM('manual', 'online', 'phone', 'facebook', 'instagram', 'pos') NOT NULL DEFAULT 'manual';
