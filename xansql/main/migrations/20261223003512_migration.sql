-- up
ALTER TABLE `chat_conversations` ADD COLUMN `aiPausedUntil` DATETIME NULL;

-- down
ALTER TABLE `chat_conversations` DROP COLUMN `aiPausedUntil`;
