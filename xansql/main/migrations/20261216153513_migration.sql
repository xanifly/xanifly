-- up
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(120) NULL,
  `email` VARCHAR(255) NOT NULL UNIQUE,
  `password` VARCHAR(128) NULL,
  `phone` VARCHAR(30) NULL UNIQUE,
  `avatar` VARCHAR(512) NULL,
  `type` ENUM('admin', 'user') NOT NULL DEFAULT 'user',
  INDEX `idx_users_type` (`type`),
  `permissions` JSON NOT NULL,
  `status` ENUM('active', 'suspended', 'pending') NOT NULL DEFAULT 'active',
  INDEX `idx_users_status` (`status`),
  `emailVerifiedAt` DATETIME NULL,
  `phoneVerifiedAt` DATETIME NULL,
  `lastLoginAt` DATETIME NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS `user_profiles` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user` INT NOT NULL UNIQUE,
  `firstName` VARCHAR(60) NULL,
  `lastName` VARCHAR(60) NULL,
  `designation` VARCHAR(100) NULL,
  `dateOfBirth` DATETIME NULL,
  `gender` ENUM('male', 'female', 'other') NULL,
  INDEX `idx_user_profiles_gender` (`gender`),
  `bio` VARCHAR(500) NULL,
  `address` VARCHAR(500) NULL,
  `city` VARCHAR(100) NULL,
  `state` VARCHAR(100) NULL,
  `postalCode` VARCHAR(20) NULL,
  `country` VARCHAR(80) NULL,
  `locale` VARCHAR(16) NOT NULL DEFAULT 'en',
  `timezone` VARCHAR(64) NOT NULL DEFAULT 'UTC',
  `preferences` JSON NOT NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_user_profiles_user` FOREIGN KEY (`user`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `social_accounts` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user` INT NOT NULL,
  INDEX `idx_social_accounts_user` (`user`),
  `provider` ENUM('google', 'github', 'apple', 'facebook') NOT NULL,
  INDEX `idx_social_accounts_provider` (`provider`),
  `providerAccountId` VARCHAR(191) NOT NULL,
  INDEX `idx_social_accounts_providerAccountId` (`providerAccountId`),
  `email` VARCHAR(255) NULL,
  `name` VARCHAR(120) NULL,
  `avatar` VARCHAR(512) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_social_accounts_user` FOREIGN KEY (`user`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `auth_tokens` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user` INT NULL,
  INDEX `idx_auth_tokens_user` (`user`),
  `identifier` VARCHAR(255) NOT NULL,
  INDEX `idx_auth_tokens_identifier` (`identifier`),
  `channel` ENUM('email', 'phone') NOT NULL,
  INDEX `idx_auth_tokens_channel` (`channel`),
  `type` ENUM('login_otp', 'register_otp', 'email_verification', 'phone_verification', 'password_reset') NOT NULL,
  INDEX `idx_auth_tokens_type` (`type`),
  `tokenHash` VARCHAR(128) NOT NULL,
  INDEX `idx_auth_tokens_tokenHash` (`tokenHash`),
  `attempts` INT NOT NULL DEFAULT 0,
  `expiresAt` DATETIME NOT NULL,
  `usedAt` DATETIME NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_auth_tokens_user` FOREIGN KEY (`user`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `organizations` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `oid` VARCHAR(32) NOT NULL UNIQUE,
  `name` VARCHAR(150) NOT NULL,
  `businessType` VARCHAR(60) NOT NULL,
  INDEX `idx_organizations_businessType` (`businessType`),
  `email` VARCHAR(255) NULL,
  `phone` VARCHAR(30) NULL,
  `logo` VARCHAR(512) NULL,
  `brandColor` VARCHAR(32) NOT NULL DEFAULT '#2563eb',
  `address` VARCHAR(500) NULL,
  `country` VARCHAR(80) NULL,
  `currency` VARCHAR(10) NOT NULL DEFAULT 'USD',
  `timezone` VARCHAR(64) NOT NULL DEFAULT 'UTC',
  `owner` INT NOT NULL,
  INDEX `idx_organizations_owner` (`owner`),
  `status` ENUM('active', 'inactive', 'suspended') NOT NULL DEFAULT 'active',
  INDEX `idx_organizations_status` (`status`),
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_organizations_owner` FOREIGN KEY (`owner`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `branches` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_branches_organization` (`organization`),
  `bid` VARCHAR(32) NOT NULL UNIQUE,
  `name` VARCHAR(150) NOT NULL,
  `email` VARCHAR(255) NULL,
  `phone` VARCHAR(30) NULL,
  `address` VARCHAR(500) NULL,
  `state` VARCHAR(100) NULL,
  `country` VARCHAR(80) NULL,
  `timezone` VARCHAR(64) NOT NULL DEFAULT 'UTC',
  `isMain` TINYINT(1) NOT NULL DEFAULT FALSE,
  `status` ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  INDEX `idx_branches_status` (`status`),
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_branches_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `user_sessions` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user` INT NOT NULL,
  INDEX `idx_user_sessions_user` (`user`),
  `activeOrganization` INT NULL,
  INDEX `idx_user_sessions_activeOrganization` (`activeOrganization`),
  `activeBranch` INT NULL,
  INDEX `idx_user_sessions_activeBranch` (`activeBranch`),
  `token` VARCHAR(64) NOT NULL UNIQUE,
  `ipAddress` VARCHAR(64) NULL,
  `userAgent` VARCHAR(512) NULL,
  `expiresAt` DATETIME NOT NULL,
  `revokedAt` DATETIME NULL,
  `lastActiveAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_user_sessions_user` FOREIGN KEY (`user`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_user_sessions_activeOrganization` FOREIGN KEY (`activeOrganization`) REFERENCES `organizations` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_user_sessions_activeBranch` FOREIGN KEY (`activeBranch`) REFERENCES `branches` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `organization_apps` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_organization_apps_organization` (`organization`),
  `app` VARCHAR(60) NOT NULL,
  INDEX `idx_organization_apps_app` (`app`),
  `installedBy` INT NULL,
  INDEX `idx_organization_apps_installedBy` (`installedBy`),
  `installedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_organization_apps_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_organization_apps_installedBy` FOREIGN KEY (`installedBy`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `user_organizations` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user` INT NOT NULL,
  INDEX `idx_user_organizations_user` (`user`),
  `organization` INT NOT NULL,
  INDEX `idx_user_organizations_organization` (`organization`),
  `branch` INT NOT NULL,
  INDEX `idx_user_organizations_branch` (`branch`),
  `permissions` JSON NOT NULL,
  `status` ENUM('active', 'inactive', 'suspended') NOT NULL DEFAULT 'active',
  INDEX `idx_user_organizations_status` (`status`),
  `isDefault` TINYINT(1) NOT NULL DEFAULT FALSE,
  `joinedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_user_organizations_user` FOREIGN KEY (`user`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_user_organizations_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_user_organizations_branch` FOREIGN KEY (`branch`) REFERENCES `branches` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `organization_invitations` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_organization_invitations_organization` (`organization`),
  `branch` INT NOT NULL,
  INDEX `idx_organization_invitations_branch` (`branch`),
  `invitedBy` INT NOT NULL,
  INDEX `idx_organization_invitations_invitedBy` (`invitedBy`),
  `email` VARCHAR(255) NULL,
  INDEX `idx_organization_invitations_email` (`email`),
  `phone` VARCHAR(30) NULL,
  INDEX `idx_organization_invitations_phone` (`phone`),
  `permissions` JSON NOT NULL,
  `token` VARCHAR(64) NOT NULL UNIQUE,
  `status` ENUM('pending', 'accepted', 'expired', 'revoked') NOT NULL DEFAULT 'pending',
  INDEX `idx_organization_invitations_status` (`status`),
  `expiresAt` DATETIME NOT NULL,
  `acceptedAt` DATETIME NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_organization_invitations_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_organization_invitations_branch` FOREIGN KEY (`branch`) REFERENCES `branches` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_organization_invitations_invitedBy` FOREIGN KEY (`invitedBy`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `wallets` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user` INT NOT NULL UNIQUE,
  `balance` DECIMAL(14, 6) NOT NULL DEFAULT 0,
  `currency` VARCHAR(10) NOT NULL DEFAULT 'USD',
  `lowBalanceThreshold` DECIMAL(14, 6) NOT NULL DEFAULT 2,
  `lowBalanceNotifiedAt` DATETIME NULL,
  `totalRecharged` DECIMAL(14, 6) NOT NULL DEFAULT 0,
  `totalSpent` DECIMAL(14, 6) NOT NULL DEFAULT 0,
  `status` ENUM('active', 'low', 'empty') NOT NULL DEFAULT 'active',
  INDEX `idx_wallets_status` (`status`),
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_wallets_user` FOREIGN KEY (`user`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `wallet_transactions` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `wallet` INT NOT NULL,
  INDEX `idx_wallet_transactions_wallet` (`wallet`),
  `user` INT NOT NULL,
  INDEX `idx_wallet_transactions_user` (`user`),
  `organization` INT NULL,
  INDEX `idx_wallet_transactions_organization` (`organization`),
  `type` ENUM('recharge', 'usage', 'bonus', 'refund', 'adjustment') NOT NULL,
  INDEX `idx_wallet_transactions_type` (`type`),
  `amount` DECIMAL(14, 6) NOT NULL,
  `balanceAfter` DECIMAL(14, 6) NOT NULL,
  `currency` VARCHAR(10) NOT NULL DEFAULT 'USD',
  `status` ENUM('pending', 'completed', 'failed') NOT NULL DEFAULT 'completed',
  INDEX `idx_wallet_transactions_status` (`status`),
  `provider` VARCHAR(40) NULL,
  INDEX `idx_wallet_transactions_provider` (`provider`),
  `providerTxId` VARCHAR(191) NULL,
  INDEX `idx_wallet_transactions_providerTxId` (`providerTxId`),
  `referenceId` VARCHAR(191) NULL,
  INDEX `idx_wallet_transactions_referenceId` (`referenceId`),
  `description` VARCHAR(255) NULL,
  `metadata` JSON NOT NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_wallet_transactions_wallet` FOREIGN KEY (`wallet`) REFERENCES `wallets` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_wallet_transactions_user` FOREIGN KEY (`user`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_wallet_transactions_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `user_usages` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user` INT NOT NULL,
  INDEX `idx_user_usages_user` (`user`),
  `organization` INT NULL,
  INDEX `idx_user_usages_organization` (`organization`),
  `branch` INT NULL,
  INDEX `idx_user_usages_branch` (`branch`),
  `type` ENUM('db_read', 'db_write', 'ai_input_token', 'ai_output_token', 'ai_voice_second') NOT NULL,
  INDEX `idx_user_usages_type` (`type`),
  `model` VARCHAR(80) NULL,
  INDEX `idx_user_usages_model` (`model`),
  `quantity` INT NOT NULL DEFAULT 0,
  `unitSize` INT NOT NULL DEFAULT 1,
  `unitPrice` DECIMAL(14, 6) NOT NULL DEFAULT 0,
  `cost` DECIMAL(14, 6) NOT NULL DEFAULT 0,
  `currency` VARCHAR(10) NOT NULL DEFAULT 'USD',
  `windowStart` DATETIME NOT NULL,
  INDEX `idx_user_usages_windowStart` (`windowStart`),
  `windowEnd` DATETIME NOT NULL,
  INDEX `idx_user_usages_windowEnd` (`windowEnd`),
  `metadata` JSON NOT NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_user_usages_user` FOREIGN KEY (`user`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_user_usages_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_user_usages_branch` FOREIGN KEY (`branch`) REFERENCES `branches` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `user_rates` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user` INT NULL,
  INDEX `idx_user_rates_user` (`user`),
  `type` ENUM('db_read', 'db_write', 'ai_input_token', 'ai_output_token', 'ai_voice_second') NOT NULL,
  INDEX `idx_user_rates_type` (`type`),
  `model` VARCHAR(80) NULL,
  INDEX `idx_user_rates_model` (`model`),
  `label` VARCHAR(100) NOT NULL,
  `unitName` VARCHAR(40) NOT NULL,
  `unitSize` INT NOT NULL DEFAULT 1,
  `unitPrice` DECIMAL(14, 6) NOT NULL,
  `currency` VARCHAR(10) NOT NULL DEFAULT 'USD',
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_user_rates_user` FOREIGN KEY (`user`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user` INT NULL,
  INDEX `idx_audit_logs_user` (`user`),
  `organization` INT NULL,
  INDEX `idx_audit_logs_organization` (`organization`),
  `branch` INT NULL,
  INDEX `idx_audit_logs_branch` (`branch`),
  `action` VARCHAR(120) NOT NULL,
  INDEX `idx_audit_logs_action` (`action`),
  `entity` VARCHAR(80) NOT NULL,
  INDEX `idx_audit_logs_entity` (`entity`),
  `entityId` VARCHAR(80) NULL,
  INDEX `idx_audit_logs_entityId` (`entityId`),
  `metadata` JSON NOT NULL,
  `ipAddress` VARCHAR(64) NULL,
  `userAgent` VARCHAR(512) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_audit_logs_user` FOREIGN KEY (`user`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_audit_logs_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_audit_logs_branch` FOREIGN KEY (`branch`) REFERENCES `branches` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `notifications` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user` INT NOT NULL,
  INDEX `idx_notifications_user` (`user`),
  `organization` INT NULL,
  INDEX `idx_notifications_organization` (`organization`),
  `branch` INT NULL,
  INDEX `idx_notifications_branch` (`branch`),
  `type` VARCHAR(80) NOT NULL,
  INDEX `idx_notifications_type` (`type`),
  `channel` ENUM('in_app', 'email', 'sms', 'push') NOT NULL DEFAULT 'in_app',
  INDEX `idx_notifications_channel` (`channel`),
  `title` VARCHAR(180) NOT NULL,
  `message` VARCHAR(1000) NOT NULL,
  `actionUrl` VARCHAR(512) NULL,
  `readAt` DATETIME NULL,
  INDEX `idx_notifications_readAt` (`readAt`),
  `metadata` JSON NOT NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_notifications_user` FOREIGN KEY (`user`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_notifications_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_notifications_branch` FOREIGN KEY (`branch`) REFERENCES `branches` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
);

-- down
DROP TABLE IF EXISTS `notifications`;

DROP TABLE IF EXISTS `audit_logs`;

DROP TABLE IF EXISTS `user_rates`;

DROP TABLE IF EXISTS `user_usages`;

DROP TABLE IF EXISTS `wallet_transactions`;

DROP TABLE IF EXISTS `wallets`;

DROP TABLE IF EXISTS `organization_invitations`;

DROP TABLE IF EXISTS `user_organizations`;

DROP TABLE IF EXISTS `organization_apps`;

DROP TABLE IF EXISTS `user_sessions`;

DROP TABLE IF EXISTS `branches`;

DROP TABLE IF EXISTS `organizations`;

DROP TABLE IF EXISTS `auth_tokens`;

DROP TABLE IF EXISTS `social_accounts`;

DROP TABLE IF EXISTS `user_profiles`;

DROP TABLE IF EXISTS `users`;
