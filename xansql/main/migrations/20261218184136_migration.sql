-- up
ALTER TABLE `product_variants` ADD COLUMN `regularPrice` DECIMAL(14, 2) NULL;

ALTER TABLE `product_variants` DROP COLUMN `compareAtPrice`;

-- down
ALTER TABLE `product_variants` DROP COLUMN `regularPrice`;

ALTER TABLE `product_variants` ADD COLUMN `compareAtPrice` DECIMAL(14, 2) NULL;
