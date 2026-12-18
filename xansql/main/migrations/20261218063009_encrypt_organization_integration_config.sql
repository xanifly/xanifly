-- up
ALTER TABLE `organization_integrations` MODIFY COLUMN `config` TEXT NOT NULL;

-- down
ALTER TABLE `organization_integrations` MODIFY COLUMN `config` JSON NOT NULL;
