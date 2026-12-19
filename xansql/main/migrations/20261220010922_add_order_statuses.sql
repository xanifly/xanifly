-- up
ALTER TABLE `orders` MODIFY COLUMN `status` ENUM('pending', 'no_response', 'on_hold', 'confirmed', 'processing', 'shipped', 'partial_delivered', 'delivered', 'cancelled', 'returned') NOT NULL DEFAULT 'pending';

-- down
ALTER TABLE `orders` MODIFY COLUMN `status` ENUM('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'returned') NOT NULL DEFAULT 'pending';
