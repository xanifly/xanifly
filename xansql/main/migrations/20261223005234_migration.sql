-- up
ALTER TABLE `chat_conversations` ADD COLUMN `isBlocked` TINYINT(1) NOT NULL DEFAULT FALSE;

CREATE INDEX `idx_chat_conversations_isBlocked` ON `chat_conversations` (`isBlocked`);

ALTER TABLE `chat_conversations` ADD COLUMN `blockedAt` DATETIME NULL;

-- down
DROP INDEX `idx_chat_conversations_isBlocked` ON `chat_conversations`;

ALTER TABLE `chat_conversations` DROP COLUMN `isBlocked`;

ALTER TABLE `chat_conversations` DROP COLUMN `blockedAt`;
