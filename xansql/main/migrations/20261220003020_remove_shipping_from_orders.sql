-- up
ALTER TABLE `orders` DROP COLUMN `shippingAddress`;

ALTER TABLE `orders` DROP COLUMN `shippingCity`;

ALTER TABLE `orders` DROP COLUMN `courierName`;

DROP INDEX `idx_orders_trackingCode` ON `orders`;

ALTER TABLE `orders` DROP COLUMN `trackingCode`;

-- down
ALTER TABLE `orders` ADD COLUMN `shippingAddress` VARCHAR(400) NULL;

ALTER TABLE `orders` ADD COLUMN `shippingCity` VARCHAR(100) NULL;

ALTER TABLE `orders` ADD COLUMN `courierName` VARCHAR(100) NULL;

ALTER TABLE `orders` ADD COLUMN `trackingCode` VARCHAR(100) NULL;

CREATE INDEX `idx_orders_trackingCode` ON `orders` (`trackingCode`);
