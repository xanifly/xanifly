-- up
CREATE TABLE IF NOT EXISTS `inventory_audits` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_inventory_audits_organization` (`organization`),
  `branch` INT NOT NULL,
  INDEX `idx_inventory_audits_branch` (`branch`),
  `auditNumber` VARCHAR(60) NOT NULL,
  INDEX `idx_inventory_audits_auditNumber` (`auditNumber`),
  `scopeLabel` VARCHAR(120) NOT NULL DEFAULT 'All Items',
  `status` ENUM('in_progress', 'completed', 'cancelled') NOT NULL DEFAULT 'in_progress',
  INDEX `idx_inventory_audits_status` (`status`),
  `note` VARCHAR(500) NULL,
  `completedAt` DATETIME NULL,
  `createdBy` INT NULL,
  INDEX `idx_inventory_audits_createdBy` (`createdBy`),
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_inventory_audits_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_inventory_audits_branch` FOREIGN KEY (`branch`) REFERENCES `branches` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_inventory_audits_createdBy` FOREIGN KEY (`createdBy`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `inventory_audit_items` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_inventory_audit_items_organization` (`organization`),
  `audit` INT NOT NULL,
  INDEX `idx_inventory_audit_items_audit` (`audit`),
  `product` INT NOT NULL,
  INDEX `idx_inventory_audit_items_product` (`product`),
  `variant` INT NOT NULL,
  INDEX `idx_inventory_audit_items_variant` (`variant`),
  `expectedQty` DECIMAL(14, 3) NOT NULL DEFAULT 0,
  `countedQty` DECIMAL(14, 3) NULL,
  `unitCost` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_inventory_audit_items_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_inventory_audit_items_audit` FOREIGN KEY (`audit`) REFERENCES `inventory_audits` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_inventory_audit_items_product` FOREIGN KEY (`product`) REFERENCES `products` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_inventory_audit_items_variant` FOREIGN KEY (`variant`) REFERENCES `product_variants` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

-- down
DROP TABLE IF EXISTS `inventory_audit_items`;

DROP TABLE IF EXISTS `inventory_audits`;
