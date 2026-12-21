-- up
CREATE TABLE IF NOT EXISTS `chat_channels` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_chat_channels_organization` (`organization`),
  `type` ENUM('web', 'whatsapp', 'messenger', 'instagram', 'sms', 'call') NOT NULL DEFAULT 'web',
  INDEX `idx_chat_channels_type` (`type`),
  `name` VARCHAR(120) NOT NULL,
  `identifier` VARCHAR(160) NULL,
  `status` ENUM('active', 'ready', 'disconnected') NOT NULL DEFAULT 'ready',
  INDEX `idx_chat_channels_status` (`status`),
  `aiAutoReply` TINYINT(1) NOT NULL DEFAULT TRUE,
  `configJson` VARCHAR(4000) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_chat_channels_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `chat_conversations` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_chat_conversations_organization` (`organization`),
  `branch` INT NOT NULL,
  INDEX `idx_chat_conversations_branch` (`branch`),
  `channel` ENUM('web', 'whatsapp', 'messenger', 'instagram', 'sms', 'call') NOT NULL DEFAULT 'web',
  INDEX `idx_chat_conversations_channel` (`channel`),
  `sourceLabel` VARCHAR(120) NULL,
  `contactName` VARCHAR(160) NOT NULL,
  `contactHandle` VARCHAR(160) NULL,
  `contactPhone` VARCHAR(60) NULL,
  `customerId` INT NULL,
  INDEX `idx_chat_conversations_customerId` (`customerId`),
  `assignedUserId` INT NULL,
  INDEX `idx_chat_conversations_assignedUserId` (`assignedUserId`),
  `assignedUserName` VARCHAR(120) NULL,
  `status` ENUM('open', 'pending', 'resolved') NOT NULL DEFAULT 'open',
  INDEX `idx_chat_conversations_status` (`status`),
  `aiEnabled` TINYINT(1) NOT NULL DEFAULT TRUE,
  `unreadCount` INT NOT NULL DEFAULT 0,
  `lastMessagePreview` VARCHAR(250) NULL,
  `lastMessageAt` DATETIME NULL,
  INDEX `idx_chat_conversations_lastMessageAt` (`lastMessageAt`),
  `notes` VARCHAR(2000) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_chat_conversations_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_chat_conversations_branch` FOREIGN KEY (`branch`) REFERENCES `branches` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `chat_messages` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_chat_messages_organization` (`organization`),
  `conversation` INT NOT NULL,
  INDEX `idx_chat_messages_conversation` (`conversation`),
  `direction` ENUM('inbound', 'outbound') NOT NULL DEFAULT 'inbound',
  `senderType` ENUM('customer', 'agent', 'ai', 'system') NOT NULL DEFAULT 'customer',
  `senderName` VARCHAR(120) NULL,
  `type` ENUM('text', 'call_log', 'image', 'file', 'order_card', 'product_card') NOT NULL DEFAULT 'text',
  INDEX `idx_chat_messages_type` (`type`),
  `body` VARCHAR(4000) NULL,
  `attachmentUrl` VARCHAR(500) NULL,
  `metaJson` VARCHAR(4000) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_chat_messages_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_chat_messages_conversation` FOREIGN KEY (`conversation`) REFERENCES `chat_conversations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS `chat_canned_replies` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `organization` INT NOT NULL,
  INDEX `idx_chat_canned_replies_organization` (`organization`),
  `shortcut` VARCHAR(60) NOT NULL,
  INDEX `idx_chat_canned_replies_shortcut` (`shortcut`),
  `title` VARCHAR(120) NOT NULL,
  `category` VARCHAR(60) NOT NULL DEFAULT 'General',
  `body` VARCHAR(2000) NOT NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_chat_canned_replies_organization` FOREIGN KEY (`organization`) REFERENCES `organizations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);

-- down
DROP TABLE IF EXISTS `chat_canned_replies`;

DROP TABLE IF EXISTS `chat_messages`;

DROP TABLE IF EXISTS `chat_conversations`;

DROP TABLE IF EXISTS `chat_channels`;
