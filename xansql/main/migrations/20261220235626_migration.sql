-- up
CREATE TABLE IF NOT EXISTS `hrm_employees` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_hrm_employees_organization` (`organization`),
  `branch` INT NOT NULL,
  INDEX `idx_hrm_employees_branch` (`branch`),
  `name` VARCHAR(160) NOT NULL,
  `phone` VARCHAR(40) NULL,
  `email` VARCHAR(180) NULL,
  `roleTitle` VARCHAR(100) NOT NULL DEFAULT 'Staff',
  `department` VARCHAR(100) NULL,
  `baseSalary` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `joinedAt` DATETIME NULL,
  `status` ENUM('active', 'on_leave', 'terminated') NOT NULL DEFAULT 'active',
  INDEX `idx_hrm_employees_status` (`status`),
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_hrm_employees_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_hrm_employees_branch` FOREIGN KEY (`branch`) REFERENCES `branches` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `hrm_attendance` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_hrm_attendance_organization` (`organization`),
  `branch` INT NOT NULL,
  INDEX `idx_hrm_attendance_branch` (`branch`),
  `employee` INT NOT NULL,
  INDEX `idx_hrm_attendance_employee` (`employee`),
  `date` VARCHAR(10) NOT NULL,
  INDEX `idx_hrm_attendance_date` (`date`),
  `status` ENUM('present', 'absent', 'late', 'leave') NOT NULL DEFAULT 'present',
  INDEX `idx_hrm_attendance_status` (`status`),
  `note` VARCHAR(250) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_hrm_attendance_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_hrm_attendance_branch` FOREIGN KEY (`branch`) REFERENCES `branches` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_hrm_attendance_employee` FOREIGN KEY (`employee`) REFERENCES `hrm_employees` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `hrm_payrolls` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_hrm_payrolls_organization` (`organization`),
  `branch` INT NOT NULL,
  INDEX `idx_hrm_payrolls_branch` (`branch`),
  `employee` INT NOT NULL,
  INDEX `idx_hrm_payrolls_employee` (`employee`),
  `month` VARCHAR(7) NOT NULL,
  INDEX `idx_hrm_payrolls_month` (`month`),
  `baseSalary` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `bonus` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `deduction` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `netAmount` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `status` ENUM('pending', 'paid') NOT NULL DEFAULT 'pending',
  INDEX `idx_hrm_payrolls_status` (`status`),
  `paidAt` DATETIME NULL,
  `note` VARCHAR(300) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_hrm_payrolls_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_hrm_payrolls_branch` FOREIGN KEY (`branch`) REFERENCES `branches` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_hrm_payrolls_employee` FOREIGN KEY (`employee`) REFERENCES `hrm_employees` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `invoices` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_invoices_organization` (`organization`),
  `branch` INT NOT NULL,
  INDEX `idx_invoices_branch` (`branch`),
  `customer` INT NULL,
  INDEX `idx_invoices_customer` (`customer`),
  `invoiceNumber` VARCHAR(60) NOT NULL,
  INDEX `idx_invoices_invoiceNumber` (`invoiceNumber`),
  `docType` ENUM('invoice', 'quotation') NOT NULL DEFAULT 'invoice',
  INDEX `idx_invoices_docType` (`docType`),
  `customerName` VARCHAR(180) NOT NULL DEFAULT 'Client',
  `customerEmail` VARCHAR(180) NULL,
  `customerPhone` VARCHAR(40) NULL,
  `itemsJson` JSON NOT NULL,
  `subtotal` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `discountAmount` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `taxAmount` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `totalAmount` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `paidAmount` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `dueAmount` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `status` ENUM('draft', 'sent', 'partial', 'paid', 'overdue', 'cancelled') NOT NULL DEFAULT 'draft',
  INDEX `idx_invoices_status` (`status`),
  `issueDate` DATETIME NOT NULL,
  `dueDate` DATETIME NULL,
  `note` VARCHAR(500) NULL,
  `createdBy` INT NULL,
  INDEX `idx_invoices_createdBy` (`createdBy`),
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_invoices_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_invoices_branch` FOREIGN KEY (`branch`) REFERENCES `branches` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_invoices_customer` FOREIGN KEY (`customer`) REFERENCES `customers` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_invoices_createdBy` FOREIGN KEY (`createdBy`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `coupons` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_coupons_organization` (`organization`),
  `code` VARCHAR(50) NOT NULL,
  INDEX `idx_coupons_code` (`code`),
  `title` VARCHAR(150) NOT NULL,
  `type` ENUM('percent', 'flat') NOT NULL DEFAULT 'percent',
  `value` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `minOrderAmount` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `usageLimit` INT NULL,
  `usedCount` INT NOT NULL DEFAULT 0,
  `startsAt` DATETIME NULL,
  `expiresAt` DATETIME NULL,
  `status` ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  INDEX `idx_coupons_status` (`status`),
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_coupons_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `purchases` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_purchases_organization` (`organization`),
  `branch` INT NOT NULL,
  INDEX `idx_purchases_branch` (`branch`),
  `supplier` INT NULL,
  INDEX `idx_purchases_supplier` (`supplier`),
  `poNumber` VARCHAR(60) NOT NULL,
  INDEX `idx_purchases_poNumber` (`poNumber`),
  `supplierName` VARCHAR(180) NOT NULL DEFAULT 'Unknown Supplier',
  `subtotal` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `discountAmount` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `shippingCost` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `totalAmount` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `paidAmount` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `dueAmount` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `paymentStatus` ENUM('unpaid', 'partial', 'paid') NOT NULL DEFAULT 'unpaid',
  INDEX `idx_purchases_paymentStatus` (`paymentStatus`),
  `status` ENUM('draft', 'ordered', 'received', 'cancelled') NOT NULL DEFAULT 'ordered',
  INDEX `idx_purchases_status` (`status`),
  `expectedDate` DATETIME NULL,
  `receivedAt` DATETIME NULL,
  `note` VARCHAR(500) NULL,
  `createdBy` INT NULL,
  INDEX `idx_purchases_createdBy` (`createdBy`),
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_purchases_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_purchases_branch` FOREIGN KEY (`branch`) REFERENCES `branches` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_purchases_supplier` FOREIGN KEY (`supplier`) REFERENCES `suppliers` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_purchases_createdBy` FOREIGN KEY (`createdBy`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `purchase_items` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_purchase_items_organization` (`organization`),
  `purchase` INT NOT NULL,
  INDEX `idx_purchase_items_purchase` (`purchase`),
  `product` INT NULL,
  INDEX `idx_purchase_items_product` (`product`),
  `variant` INT NULL,
  INDEX `idx_purchase_items_variant` (`variant`),
  `productName` VARCHAR(200) NOT NULL,
  `variantTitle` VARCHAR(180) NOT NULL DEFAULT 'Default',
  `sku` VARCHAR(100) NULL,
  `quantity` DECIMAL(14, 3) NOT NULL DEFAULT 1,
  `unitCost` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `lineTotal` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_purchase_items_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_purchase_items_purchase` FOREIGN KEY (`purchase`) REFERENCES `purchases` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_purchase_items_product` FOREIGN KEY (`product`) REFERENCES `products` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_purchase_items_variant` FOREIGN KEY (`variant`) REFERENCES `product_variants` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
);

-- down
DROP TABLE IF EXISTS `purchase_items`;

DROP TABLE IF EXISTS `purchases`;

DROP TABLE IF EXISTS `coupons`;

DROP TABLE IF EXISTS `invoices`;

DROP TABLE IF EXISTS `hrm_payrolls`;

DROP TABLE IF EXISTS `hrm_attendance`;

DROP TABLE IF EXISTS `hrm_employees`;
