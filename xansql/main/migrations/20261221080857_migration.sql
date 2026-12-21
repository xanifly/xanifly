-- up
ALTER TABLE `hrm_employees` ADD COLUMN `user` INT NULL;

ALTER TABLE `hrm_employees` ADD CONSTRAINT `fk_hrm_employees_user` FOREIGN KEY (`user`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX `idx_hrm_employees_user` ON `hrm_employees` (`user`);

-- down
DROP INDEX `idx_hrm_employees_user` ON `hrm_employees`;

ALTER TABLE `hrm_employees` DROP FOREIGN KEY `fk_hrm_employees_user`;

ALTER TABLE `hrm_employees` DROP COLUMN `user`;
