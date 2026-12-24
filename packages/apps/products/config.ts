import { Package, Plus, Printer } from "lucide-react";
import type { AppConfig } from "xanos";
import { ProductsDocs } from "./docs";
import { productDrawers } from "./drawers";
import { productsPermission } from "./permission";
import {
  ProductAttributeModel,
  ProductBrandModel,
  ProductCategoryModel,
  ProductModel,
  ProductUnitModel,
  ProductVariantModel,
} from "./db";

const config: AppConfig = {
  type: "app",
  id: "products",
  name: "Products",
  description: "Manage your product catalog, SKUs, pricing, and variants.",
  icon: Package,
  color: "#2563eb",
  category: "inventory",
  audience: "organization",
  businessTypes: [
    "retail_ecommerce",
    "fashion_lifestyle",
    "electronics_tech",
    "home_living",
    "wholesale_distribution",
    "food_beverage",
    "health_beauty",
    "manufacturing_production",
    "agriculture_farming",
  ],
  order: 10,
  appdocs: ProductsDocs,
  onUninstall: {
    message:
      "Uninstalling Products will permanently remove your product catalog, variants, SKUs, and pricing tiers.",
    callback() {},
  },
  permissions: productsPermission,
  drawers: productDrawers,
  contextMenu: [
    {
      label: "New Product",
      icon: Plus,
      drawer: "products:create",
      permission: "create",
    },
    {
      label: "Barcode Labels",
      icon: Printer,
      href: "/labels",
      permission: "view",
    },
  ],
  ai: {
    models: {
      ProductModel,
      ProductVariantModel,
      ProductCategoryModel,
      ProductBrandModel,
      ProductAttributeModel,
      ProductUnitModel,
    },
    navigate: [
      { name: "products_overview", url: "/products", description: "Products overview" },
      { name: "products_list", url: "/products/list", description: "All products catalog list" },
      { name: "products_categories", url: "/products/categories", description: "Product categories" },
      { name: "products_brands", url: "/products/brands", description: "Product brands" },
      { name: "products_attributes", url: "/products/attributes", description: "Product attributes and variants" },
      { name: "products_units", url: "/products/units", description: "Product measurement units" },
      { name: "products_labels", url: "/products/labels", description: "Barcode labels printing" },
    ],
    actions: [
      {
        name: "create_product",
        description: "Open the Add Product drawer to create a new product.",
        drawer: "products:create",
        parameters: {
          type: "object",
          properties: {
            name: { type: "string", description: "Product name" },
            sku: { type: "string", description: "Optional SKU code" },
            price: { type: "number", description: "Selling price" },
          },
        },
      },
      { name: "edit_product", description: "Open the Edit Product drawer.", drawer: "products:edit" },
      { name: "view_product", description: "Open the View Product drawer.", drawer: "products:view" },
      { name: "create_category", description: "Open the Add Category drawer.", drawer: "products:category" },
      { name: "create_brand", description: "Open the Add Brand drawer.", drawer: "products:brand" },
      { name: "create_attribute", description: "Open the Add Attribute drawer.", drawer: "products:attribute" },
      { name: "create_unit", description: "Open the Add Unit drawer.", drawer: "products:unit" },
    ],
  },
};

export default config;
