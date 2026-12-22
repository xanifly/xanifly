-- up
CREATE TABLE IF NOT EXISTS `organization_solutions` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_organization_solutions_organization` (`organization`),
  `solution` VARCHAR(64) NOT NULL,
  INDEX `idx_organization_solutions_solution` (`solution`),
  `installedBy` INT NULL,
  INDEX `idx_organization_solutions_installedBy` (`installedBy`),
  `installedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_organization_solutions_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_organization_solutions_installedBy` FOREIGN KEY (`installedBy`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
);

-- down
DROP TABLE IF EXISTS `organization_solutions`;
