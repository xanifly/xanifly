-- up
ALTER TABLE `organization_integrations` ADD COLUMN `logo` VARCHAR(512) NULL;

ALTER TABLE `organization_integrations` DROP COLUMN `aiEnabled`;

ALTER TABLE `organization_integrations` DROP COLUMN `connectedAt`;

-- down
ALTER TABLE `organization_integrations` DROP COLUMN `logo`;

ALTER TABLE `organization_integrations` ADD COLUMN `aiEnabled` TINYINT(1) NOT NULL DEFAULT FALSE;

ALTER TABLE `organization_integrations` ADD COLUMN `connectedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP;
