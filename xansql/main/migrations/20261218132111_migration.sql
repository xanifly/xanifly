-- up
DROP INDEX `idx_organization_integrations_category` ON `organization_integrations`;

ALTER TABLE `organization_integrations` DROP COLUMN `category`;

-- down
ALTER TABLE `organization_integrations` ADD COLUMN `category` ENUM('channel', 'payment-gateway', 'courier') NOT NULL;

CREATE INDEX `idx_organization_integrations_category` ON `organization_integrations` (`category`);
