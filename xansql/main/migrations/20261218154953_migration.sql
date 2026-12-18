-- up
CREATE TABLE IF NOT EXISTS `product_categories` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_product_categories_organization` (`organization`),
  `parent` INT NULL,
  INDEX `idx_product_categories_parent` (`parent`),
  `name` VARCHAR(120) NOT NULL,
  INDEX `idx_product_categories_name` (`name`),
  `slug` VARCHAR(140) NOT NULL,
  INDEX `idx_product_categories_slug` (`slug`),
  `description` VARCHAR(500) NULL,
  `image` VARCHAR(512) NULL,
  `status` ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  INDEX `idx_product_categories_status` (`status`),
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_product_categories_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_product_categories_parent` FOREIGN KEY (`parent`) REFERENCES `product_categories` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `product_brands` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_product_brands_organization` (`organization`),
  `name` VARCHAR(120) NOT NULL,
  INDEX `idx_product_brands_name` (`name`),
  `slug` VARCHAR(140) NOT NULL,
  INDEX `idx_product_brands_slug` (`slug`),
  `description` VARCHAR(500) NULL,
  `logo` VARCHAR(512) NULL,
  `status` ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  INDEX `idx_product_brands_status` (`status`),
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_product_brands_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `product_units` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_product_units_organization` (`organization`),
  `name` VARCHAR(80) NOT NULL,
  INDEX `idx_product_units_name` (`name`),
  `shortName` VARCHAR(24) NOT NULL,
  `allowDecimal` TINYINT(1) NOT NULL DEFAULT FALSE,
  `status` ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  INDEX `idx_product_units_status` (`status`),
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_product_units_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `products` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_products_organization` (`organization`),
  `category` INT NULL,
  INDEX `idx_products_category` (`category`),
  `brand` INT NULL,
  INDEX `idx_products_brand` (`brand`),
  `unit` INT NULL,
  INDEX `idx_products_unit` (`unit`),
  `name` VARCHAR(200) NOT NULL,
  INDEX `idx_products_name` (`name`),
  `slug` VARCHAR(220) NOT NULL,
  INDEX `idx_products_slug` (`slug`),
  `shortDescription` VARCHAR(500) NULL,
  `description` VARCHAR(5000) NULL,
  `productType` ENUM('physical', 'digital', 'service') NOT NULL DEFAULT 'physical',
  INDEX `idx_products_productType` (`productType`),
  `hasVariants` TINYINT(1) NOT NULL DEFAULT FALSE,
  `trackInventory` TINYINT(1) NOT NULL DEFAULT TRUE,
  `taxRate` DECIMAL(5, 2) NOT NULL DEFAULT 0,
  `tags` JSON NOT NULL,
  `options` JSON NOT NULL,
  `thumbnail` VARCHAR(512) NULL,
  `status` ENUM('active', 'draft', 'archived') NOT NULL DEFAULT 'active',
  INDEX `idx_products_status` (`status`),
  `createdBy` INT NULL,
  INDEX `idx_products_createdBy` (`createdBy`),
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_products_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_products_category` FOREIGN KEY (`category`) REFERENCES `product_categories` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_products_brand` FOREIGN KEY (`brand`) REFERENCES `product_brands` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_products_unit` FOREIGN KEY (`unit`) REFERENCES `product_units` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_products_createdBy` FOREIGN KEY (`createdBy`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `product_variants` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_product_variants_organization` (`organization`),
  `product` INT NOT NULL,
  INDEX `idx_product_variants_product` (`product`),
  `title` VARCHAR(200) NOT NULL DEFAULT 'Default',
  `optionValues` JSON NOT NULL,
  `sku` VARCHAR(100) NULL,
  INDEX `idx_product_variants_sku` (`sku`),
  `barcode` VARCHAR(100) NULL,
  INDEX `idx_product_variants_barcode` (`barcode`),
  `costPrice` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `sellingPrice` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `compareAtPrice` DECIMAL(14, 2) NULL,
  `weight` DECIMAL(10, 3) NULL,
  `image` VARCHAR(512) NULL,
  `isDefault` TINYINT(1) NOT NULL DEFAULT FALSE,
  `sortOrder` INT NOT NULL DEFAULT 0,
  `status` ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  INDEX `idx_product_variants_status` (`status`),
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_product_variants_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_product_variants_product` FOREIGN KEY (`product`) REFERENCES `products` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

-- down
DROP TABLE IF EXISTS `product_variants`;

DROP TABLE IF EXISTS `products`;

DROP TABLE IF EXISTS `product_units`;

DROP TABLE IF EXISTS `product_brands`;

DROP TABLE IF EXISTS `product_categories`;
