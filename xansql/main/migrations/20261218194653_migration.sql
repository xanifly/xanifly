-- up
CREATE TABLE IF NOT EXISTS `inventory_stocks` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_inventory_stocks_organization` (`organization`),
  `branch` INT NOT NULL,
  INDEX `idx_inventory_stocks_branch` (`branch`),
  `product` INT NOT NULL,
  INDEX `idx_inventory_stocks_product` (`product`),
  `variant` INT NOT NULL,
  INDEX `idx_inventory_stocks_variant` (`variant`),
  `quantity` DECIMAL(14, 3) NOT NULL DEFAULT 0,
  `reserved` DECIMAL(14, 3) NOT NULL DEFAULT 0,
  `reorderPoint` DECIMAL(14, 3) NOT NULL DEFAULT 5,
  `binLocation` VARCHAR(80) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_inventory_stocks_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_inventory_stocks_branch` FOREIGN KEY (`branch`) REFERENCES `branches` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_inventory_stocks_product` FOREIGN KEY (`product`) REFERENCES `products` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_inventory_stocks_variant` FOREIGN KEY (`variant`) REFERENCES `product_variants` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `inventory_movements` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_inventory_movements_organization` (`organization`),
  `branch` INT NOT NULL,
  INDEX `idx_inventory_movements_branch` (`branch`),
  `product` INT NOT NULL,
  INDEX `idx_inventory_movements_product` (`product`),
  `variant` INT NOT NULL,
  INDEX `idx_inventory_movements_variant` (`variant`),
  `type` ENUM('opening', 'stock_in', 'adjustment', 'damage', 'transfer_out', 'transfer_in', 'sale', 'return') NOT NULL DEFAULT 'adjustment',
  INDEX `idx_inventory_movements_type` (`type`),
  `quantityChange` DECIMAL(14, 3) NOT NULL,
  `quantityBefore` DECIMAL(14, 3) NOT NULL DEFAULT 0,
  `quantityAfter` DECIMAL(14, 3) NOT NULL DEFAULT 0,
  `unitCost` DECIMAL(14, 2) NULL,
  `reason` VARCHAR(300) NULL,
  `referenceType` ENUM('manual', 'transfer', 'pos', 'order', 'purchase') NOT NULL DEFAULT 'manual',
  INDEX `idx_inventory_movements_referenceType` (`referenceType`),
  `referenceId` INT NULL,
  INDEX `idx_inventory_movements_referenceId` (`referenceId`),
  `createdBy` INT NULL,
  INDEX `idx_inventory_movements_createdBy` (`createdBy`),
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_inventory_movements_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_inventory_movements_branch` FOREIGN KEY (`branch`) REFERENCES `branches` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_inventory_movements_product` FOREIGN KEY (`product`) REFERENCES `products` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_inventory_movements_variant` FOREIGN KEY (`variant`) REFERENCES `product_variants` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_inventory_movements_createdBy` FOREIGN KEY (`createdBy`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `inventory_transfers` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_inventory_transfers_organization` (`organization`),
  `fromBranch` INT NOT NULL,
  INDEX `idx_inventory_transfers_fromBranch` (`fromBranch`),
  `toBranch` INT NOT NULL,
  INDEX `idx_inventory_transfers_toBranch` (`toBranch`),
  `transferNumber` VARCHAR(60) NOT NULL,
  INDEX `idx_inventory_transfers_transferNumber` (`transferNumber`),
  `status` ENUM('draft', 'in_transit', 'received', 'cancelled') NOT NULL DEFAULT 'draft',
  INDEX `idx_inventory_transfers_status` (`status`),
  `note` VARCHAR(500) NULL,
  `dispatchedAt` DATETIME NULL,
  `receivedAt` DATETIME NULL,
  `createdBy` INT NULL,
  INDEX `idx_inventory_transfers_createdBy` (`createdBy`),
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_inventory_transfers_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_inventory_transfers_fromBranch` FOREIGN KEY (`fromBranch`) REFERENCES `branches` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_inventory_transfers_toBranch` FOREIGN KEY (`toBranch`) REFERENCES `branches` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_inventory_transfers_createdBy` FOREIGN KEY (`createdBy`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `inventory_transfer_items` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_inventory_transfer_items_organization` (`organization`),
  `transfer` INT NOT NULL,
  INDEX `idx_inventory_transfer_items_transfer` (`transfer`),
  `product` INT NOT NULL,
  INDEX `idx_inventory_transfer_items_product` (`product`),
  `variant` INT NOT NULL,
  INDEX `idx_inventory_transfer_items_variant` (`variant`),
  `quantity` DECIMAL(14, 3) NOT NULL DEFAULT 1,
  `receivedQuantity` DECIMAL(14, 3) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_inventory_transfer_items_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_inventory_transfer_items_transfer` FOREIGN KEY (`transfer`) REFERENCES `inventory_transfers` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_inventory_transfer_items_product` FOREIGN KEY (`product`) REFERENCES `products` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_inventory_transfer_items_variant` FOREIGN KEY (`variant`) REFERENCES `product_variants` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

-- down
DROP TABLE IF EXISTS `inventory_transfer_items`;

DROP TABLE IF EXISTS `inventory_transfers`;

DROP TABLE IF EXISTS `inventory_movements`;

DROP TABLE IF EXISTS `inventory_stocks`;
