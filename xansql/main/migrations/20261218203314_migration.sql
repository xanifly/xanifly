-- up
ALTER TABLE `inventory_movements` MODIFY COLUMN `type` ENUM('opening', 'stock_in', 'adjustment', 'damage', 'lost', 'expired', 'transfer_out', 'transfer_in', 'sale', 'return') NOT NULL DEFAULT 'adjustment';

-- down
ALTER TABLE `inventory_movements` MODIFY COLUMN `type` ENUM('opening', 'stock_in', 'adjustment', 'damage', 'transfer_out', 'transfer_in', 'sale', 'return') NOT NULL DEFAULT 'adjustment';
