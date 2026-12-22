-- up
ALTER TABLE `chat_conversations` ADD COLUMN `sourceId` VARCHAR(120) NULL;

CREATE INDEX `idx_chat_conversations_sourceId` ON `chat_conversations` (`sourceId`);

-- down
DROP INDEX `idx_chat_conversations_sourceId` ON `chat_conversations`;

ALTER TABLE `chat_conversations` DROP COLUMN `sourceId`;
