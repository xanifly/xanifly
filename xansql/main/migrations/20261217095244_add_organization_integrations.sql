-- up
CREATE TABLE IF NOT EXISTS `organization_integrations` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_organization_integrations_organization` (`organization`),
  `branch` INT NULL,
  INDEX `idx_organization_integrations_branch` (`branch`),
  `integration` VARCHAR(60) NOT NULL,
  INDEX `idx_organization_integrations_integration` (`integration`),
  `category` ENUM('channel', 'payment-gateway', 'courier') NOT NULL,
  INDEX `idx_organization_integrations_category` (`category`),
  `label` VARCHAR(150) NULL,
  `identifier` VARCHAR(255) NULL,
  INDEX `idx_organization_integrations_identifier` (`identifier`),
  `config` JSON NOT NULL,
  `sandbox` TINYINT(1) NOT NULL DEFAULT FALSE,
  `aiEnabled` TINYINT(1) NOT NULL DEFAULT FALSE,
  `status` ENUM('active', 'inactive', 'error') NOT NULL DEFAULT 'active',
  INDEX `idx_organization_integrations_status` (`status`),
  `connectedBy` INT NULL,
  INDEX `idx_organization_integrations_connectedBy` (`connectedBy`),
  `connectedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_organization_integrations_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_organization_integrations_branch` FOREIGN KEY (`branch`) REFERENCES `branches` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_organization_integrations_connectedBy` FOREIGN KEY (`connectedBy`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
);

-- down
DROP TABLE IF EXISTS `organization_integrations`;
