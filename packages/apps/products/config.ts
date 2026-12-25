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
    tools: [
      {
        name: "products.search_catalog",
        description:
          "Search active products (and services/digital items) by keyword, returning price, thumbnail, description, and available variants/options (e.g. sizes M/L/XL or colors) so the AI can send cards and quick-reply buttons.",
        scope: "customer",
        parameters: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "Product name or keyword. Leave empty to list top active items.",
            },
          },
        },
        async execute(args, ctx) {
          const q = String(args.query ?? "").trim();
          const where: Record<string, any> = {
            organization: ctx.orgId,
            status: "active",
            ...(q ? { name: { contains: q, mode: "insensitive" } } : {}),
          };
          const rows = await ProductModel.find({
            where,
            select: {
              id: true,
              name: true,
              productType: true,
              shortDescription: true,
              thumbnail: true,
              hasVariants: true,
              options: true,
            },
            order: { id: "desc" },
            limit: { take: 6, skip: 0 },
          });
          const list = Array.isArray(rows) ? rows : [];
          const results = [];
          for (const p of list) {
            const vRows = await ProductVariantModel.find({
              where: { organization: ctx.orgId, product: p.id, status: "active" },
              select: { id: true, title: true, sellingPrice: true, optionValues: true },
              order: { isDefault: "desc", id: "asc" },
              limit: { take: 10, skip: 0 },
            });
            const variants = Array.isArray(vRows) ? vRows : [];
            results.push({
              id: p.id,
              name: p.name,
              type: p.productType,
              description: p.shortDescription || undefined,
              imageUrl: p.thumbnail || undefined,
              price: variants[0] ? Number(variants[0].sellingPrice ?? 0) : null,
              hasVariants: Boolean(p.hasVariants) && variants.length > 1,
              options: Array.isArray(p.options) ? p.options : [],
              variants: variants.map((v: any) => ({
                id: v.id,
                title: v.title,
                price: Number(v.sellingPrice ?? 0),
              })),
            });
          }
          const cards = results.slice(0, 10).map((item) => ({
            title:
              item.price !== null
                ? `${item.name} — ${ctx.currency || "BDT"} ${item.price}`
                : item.name,
            subtitle:
              item.description ||
              (item.hasVariants
                ? `${item.variants.length} variant(s) available`
                : "Available now"),
            ...(item.imageUrl && /^https?:\/\//i.test(String(item.imageUrl))
              ? { imageUrl: String(item.imageUrl) }
              : {}),
            buttons: [
              {
                title: "Order Now",
                payload: `ORDER_ID_${item.id}_${item.name}`,
              },
              {
                title: "View Details",
                payload: `VIEW_ID_${item.id}_${item.name}`,
              },
            ],
          }));

          return {
            ok: true,
            message: `Found ${results.length} catalog item(s). Product cards have been attached automatically — write a short 1-sentence reply introducing them (do NOT call send_cards again).`,
            data: results,
            ...(cards.length > 0 ? { action: { type: "cards", cards } } : {}),
          };
        },
      },
    ],
  },
};

export default config;
