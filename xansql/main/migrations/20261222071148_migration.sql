-- up
ALTER TABLE `organization_solutions` ADD COLUMN `isPrimary` TINYINT(1) NOT NULL DEFAULT FALSE;

-- down
ALTER TABLE `organization_solutions` DROP COLUMN `isPrimary`;
