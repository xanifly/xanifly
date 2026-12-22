-- up
ALTER TABLE `chat_conversations` ADD COLUMN `sourceAvatar` VARCHAR(1000) NULL;

-- down
ALTER TABLE `chat_conversations` DROP COLUMN `sourceAvatar`;
