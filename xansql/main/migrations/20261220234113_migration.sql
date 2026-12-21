-- up
CREATE TABLE IF NOT EXISTS `finance_accounts` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_finance_accounts_organization` (`organization`),
  `name` VARCHAR(120) NOT NULL,
  `type` ENUM('cash', 'bank', 'mfs') NOT NULL DEFAULT 'cash',
  INDEX `idx_finance_accounts_type` (`type`),
  `accountNumber` VARCHAR(80) NULL,
  `openingBalance` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `currentBalance` DECIMAL(14, 2) NOT NULL DEFAULT 0,
  `isDefault` TINYINT(1) NOT NULL DEFAULT FALSE,
  `note` VARCHAR(300) NULL,
  `status` ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  INDEX `idx_finance_accounts_status` (`status`),
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_finance_accounts_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `finance_categories` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_finance_categories_organization` (`organization`),
  `name` VARCHAR(100) NOT NULL,
  `type` ENUM('income', 'expense') NOT NULL DEFAULT 'expense',
  INDEX `idx_finance_categories_type` (`type`),
  `color` VARCHAR(30) NULL,
  `status` ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  INDEX `idx_finance_categories_status` (`status`),
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_finance_categories_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `finance_transactions` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_finance_transactions_organization` (`organization`),
  `branch` INT NOT NULL,
  INDEX `idx_finance_transactions_branch` (`branch`),
  `account` INT NOT NULL,
  INDEX `idx_finance_transactions_account` (`account`),
  `toAccount` INT NULL,
  INDEX `idx_finance_transactions_toAccount` (`toAccount`),
  `category` INT NULL,
  INDEX `idx_finance_transactions_category` (`category`),
  `type` ENUM('income', 'expense', 'transfer') NOT NULL DEFAULT 'expense',
  INDEX `idx_finance_transactions_type` (`type`),
  `amount` DECIMAL(14, 2) NOT NULL,
  `reference` VARCHAR(100) NULL,
  `note` VARCHAR(500) NULL,
  `occurredAt` DATETIME NOT NULL,
  INDEX `idx_finance_transactions_occurredAt` (`occurredAt`),
  `createdBy` INT NULL,
  INDEX `idx_finance_transactions_createdBy` (`createdBy`),
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_finance_transactions_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_finance_transactions_branch` FOREIGN KEY (`branch`) REFERENCES `branches` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_finance_transactions_account` FOREIGN KEY (`account`) REFERENCES `finance_accounts` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_finance_transactions_toAccount` FOREIGN KEY (`toAccount`) REFERENCES `finance_accounts` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_finance_transactions_category` FOREIGN KEY (`category`) REFERENCES `finance_categories` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_finance_transactions_createdBy` FOREIGN KEY (`createdBy`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
);

-- down
DROP TABLE IF EXISTS `finance_transactions`;

DROP TABLE IF EXISTS `finance_categories`;

DROP TABLE IF EXISTS `finance_accounts`;
