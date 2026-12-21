-- up
ALTER TABLE `finance_categories` ADD COLUMN `icon` VARCHAR(40) NULL;

-- down
ALTER TABLE `finance_categories` DROP COLUMN `icon`;
