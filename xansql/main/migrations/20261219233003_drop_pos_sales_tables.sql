-- up
DROP TABLE IF EXISTS `pos_sale_items`;

DROP TABLE IF EXISTS `pos_sales`;

DROP INDEX `idx_orders_posSaleId` ON `orders`;

ALTER TABLE `orders` DROP COLUMN `posSaleId`;

-- down
ALTER TABLE `orders` ADD COLUMN `posSaleId` INT NULL;

CREATE INDEX `idx_orders_posSaleId` ON `orders` (`posSaleId`);

CREATE TABLE IF NOT EXISTS `pos_sale_items` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_pos_sale_items_organization` (`organization`),
  `sale` INT NOT NULL,
  INDEX `idx_pos_sale_items_sale` (`sale`),
  `product` INT NULL,
  INDEX `idx_pos_sale_items_product` (`product`),
  `variant` INT NULL,
  INDEX `idx_pos_sale_items_variant` (`variant`),
  `productName` VARCHAR(200) NOT NULL,
  `variantTitle` VARCHAR(180) NOT NULL DEFAULT 'Default',
  `sku` VARCHAR(100) NULL,
  `unitShortName` VARCHAR(30) NOT NULL DEFAULT 'pcs',
  `quantity` DECIMAL(14, 3) NOT NULL DEFAULT 1,
  `unitPrice` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `unitCost` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `taxRate` DECIMAL(5, 2) NOT NULL DEFAULT 0,
  `lineTotal` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_pos_sale_items_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_pos_sale_items_sale` FOREIGN KEY (`sale`) REFERENCES `pos_sales` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_pos_sale_items_product` FOREIGN KEY (`product`) REFERENCES `products` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_pos_sale_items_variant` FOREIGN KEY (`variant`) REFERENCES `product_variants` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `pos_sales` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_pos_sales_organization` (`organization`),
  `branch` INT NOT NULL,
  INDEX `idx_pos_sales_branch` (`branch`),
  `shift` INT NULL,
  INDEX `idx_pos_sales_shift` (`shift`),
  `customer` INT NULL,
  INDEX `idx_pos_sales_customer` (`customer`),
  `receiptNumber` VARCHAR(60) NOT NULL,
  INDEX `idx_pos_sales_receiptNumber` (`receiptNumber`),
  `customerName` VARCHAR(180) NOT NULL DEFAULT 'Walk-in Customer',
  `customerPhone` VARCHAR(40) NULL,
  `subtotal` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `discountType` ENUM('flat', 'percent') NOT NULL DEFAULT 'flat',
  `discountValue` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `discountAmount` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `taxAmount` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `grandTotal` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `paidAmount` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `dueAmount` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `changeAmount` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `paymentMethod` ENUM('cash', 'card', 'mobile_banking', 'split', 'due') NOT NULL DEFAULT 'cash',
  INDEX `idx_pos_sales_paymentMethod` (`paymentMethod`),
  `payments` JSON NOT NULL,
  `itemsCount` INT NOT NULL DEFAULT 0,
  `status` ENUM('completed', 'refunded') NOT NULL DEFAULT 'completed',
  INDEX `idx_pos_sales_status` (`status`),
  `note` VARCHAR(400) NULL,
  `cashier` INT NULL,
  INDEX `idx_pos_sales_cashier` (`cashier`),
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_pos_sales_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_pos_sales_branch` FOREIGN KEY (`branch`) REFERENCES `branches` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_pos_sales_shift` FOREIGN KEY (`shift`) REFERENCES `pos_shifts` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_pos_sales_customer` FOREIGN KEY (`customer`) REFERENCES `customers` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_pos_sales_cashier` FOREIGN KEY (`cashier`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
);
