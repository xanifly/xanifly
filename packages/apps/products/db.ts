import db from "xanos/db";
import ProductAttributeSchema from "./schemas/ProductAttributeSchema";
import ProductBrandSchema from "./schemas/ProductBrandSchema";
import ProductCategorySchema from "./schemas/ProductCategorySchema";
import ProductSchema from "./schemas/ProductSchema";
import ProductUnitSchema from "./schemas/ProductUnitSchema";
import ProductVariantSchema from "./schemas/ProductVariantSchema";

export const ProductAttributeModel = db.model(ProductAttributeSchema);
export const ProductCategoryModel = db.model(ProductCategorySchema);
export const ProductBrandModel = db.model(ProductBrandSchema);
export const ProductUnitModel = db.model(ProductUnitSchema);
export const ProductModel = db.model(ProductSchema);
export const ProductVariantModel = db.model(ProductVariantSchema);

export {
  ProductAttributeSchema,
  ProductBrandSchema,
  ProductCategorySchema,
  ProductSchema,
  ProductUnitSchema,
  ProductVariantSchema,
};
export type { ProductOptionGroup } from "./schemas/ProductSchema";
export type { ProductVariantOptionValue } from "./schemas/ProductVariantSchema";

export default db;
