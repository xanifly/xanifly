-- up
ALTER TABLE `chat_conversations` MODIFY COLUMN `channel` ENUM('web', 'whatsapp', 'messenger', 'instagram', 'telegram', 'sms', 'call') NOT NULL DEFAULT 'web';

-- down
ALTER TABLE `chat_conversations` MODIFY COLUMN `channel` ENUM('web', 'whatsapp', 'messenger', 'instagram', 'sms', 'call') NOT NULL DEFAULT 'web';
