-- up
CREATE TABLE IF NOT EXISTS `product_attributes` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_product_attributes_organization` (`organization`),
  `name` VARCHAR(120) NOT NULL,
  INDEX `idx_product_attributes_name` (`name`),
  `slug` VARCHAR(140) NOT NULL,
  INDEX `idx_product_attributes_slug` (`slug`),
  `values` JSON NOT NULL,
  `status` ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  INDEX `idx_product_attributes_status` (`status`),
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_product_attributes_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

-- down
DROP TABLE IF EXISTS `product_attributes`;
