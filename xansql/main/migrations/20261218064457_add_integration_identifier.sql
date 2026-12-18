-- up
ALTER TABLE `organization_integrations` ADD COLUMN `identifier` VARCHAR(255) NULL;

CREATE INDEX `idx_organization_integrations_identifier` ON `organization_integrations` (`identifier`);

-- down
DROP INDEX `idx_organization_integrations_identifier` ON `organization_integrations`;

ALTER TABLE `organization_integrations` DROP COLUMN `identifier`;
