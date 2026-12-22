-- up
ALTER TABLE `chat_conversations` ADD COLUMN `contactAvatar` VARCHAR(1000) NULL;

-- down
ALTER TABLE `chat_conversations` DROP COLUMN `contactAvatar`;
