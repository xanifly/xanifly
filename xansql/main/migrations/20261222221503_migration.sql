-- up
ALTER TABLE `chat_messages` MODIFY COLUMN `attachmentUrl` VARCHAR(2000) NULL;

-- down
ALTER TABLE `chat_messages` MODIFY COLUMN `attachmentUrl` VARCHAR(500) NULL;
