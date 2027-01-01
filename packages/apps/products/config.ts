import { Package, Plus } from "lucide-react";
import type { AppConfig } from "xanos";
import { ProductsDocs } from "./docs";
import { productDrawers } from "./drawers";
import { productsPermission } from "./permission";
import { productWidgets } from "./widgets";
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
  widgets: productWidgets,
  drawers: productDrawers,
  contextMenu: [
    {
      label: "New Product",
      icon: Plus,
      drawer: "products:create",
      permission: "create",
    },
  ],
  apps: {
    reviews: {
      entityType: "product",
      label: "Product",
      sidebar: {
        label: "Products",
        icon: Package,
        description: "Product quality & customer reviews",
      },
      defaultCriteria: ["Quality", "Value for Money"],
      async loadTargets({
        orgId,
        search,
      }: {
        orgId: number;
        search?: string;
      }) {
        const q = search?.trim() ?? "";
        const rows = (await ProductModel.find({
          where: {
            organization: orgId,
            ...(q
              ? {
                  OR: [{ name: { contains: q } }, { slug: { contains: q } }],
                }
              : {}),
          },
          select: { id: true, name: true, productType: true, thumbnail: true },
          order: { name: "asc" },
          limit: { take: 50 },
        }).catch(() => [])) as any[];
        return (rows ?? []).map((r) => ({
          id: Number(r.id),
          name: String(r.name ?? `Product #${r.id}`),
          subtitle: r.productType ? String(r.productType) : null,
          image: typeof r.thumbnail === "string" && r.thumbnail ? r.thumbnail : null,
        }));
      },
    },
  },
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
      { name: "products_import", url: "/products/import", description: "Bulk import products from CSV" },
      { name: "products_settings", url: "/products/settings", description: "Product settings (SKU prefix & default tax rate)" },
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
    system: [
      {
        title: "Product Cards & Variants",
        scope: "customer",
        prompt: `
- Product cards: use \`products.search_catalog\` (returns cards with \`Order Now\` and \`View Details\`), or \`send_cards\` with \`ORDER_ID_<id>_<name>\` and \`VIEW_ID_<id>_<name>\` payloads. Include your short reply text in the same turn for speed.
- If the customer asks "how to order" / "কীভাবে অর্ডার করব" (or follows up on a product already shown in chat), do NOT call \`products.search_catalog\` with a generic keyword and do NOT show a different product! Refer to the EXACT product already discussed, tell them to tap \`Order Now\` or share their variant/size, phone number, and delivery address.
- On \`[selected: VIEW_ID_...]\`: share that item's details (description, price, variants) with a quick-reply button to order.
- On \`[selected: ORDER_ID_...]\`: immediately move to the next step for THAT item—if you call \`products.search_catalog\` to inspect its variants/price, always pass \`showCards: false\`. Never resend the same product card/list.
- Variants & choices: whenever an item has options (e.g. sizes M/L/XL, colors) or you ask the customer to pick an option, always call \`send_quick_replies\` with the real options in the same turn.
        `.trim(),
      },
      {
        title: "Product Photos & Visual Match",
        scope: "customer",
        prompt: `
- For product photos, always call \`products.match_by_image\` first with visual keywords and the \`imageUrl\` from \`[imageUrl: ...]\`. If nothing matches, politely say you couldn't find that exact item and ask for its name—do not call \`products.search_catalog\` with an empty query.
- Never call \`handoff_to_human\` just because a product photo didn't match.
        `.trim(),
      },
      {
        title: "Product & Stock Rules",
        scope: "workspace",
        prompt: `
- Always prefer typed product tools first: \`create_product\` (creates product WITH price & initial stock atomically — never drops stock to 0), \`update_product_status\` (supports \`zeroStock: true\` for archive/inactive + stock 0), and \`get_product_stock\` (exact stock & selling price lookup by name).
- If using \`mutate\` for a product with price/stock, nest \`product_variants\` + \`inventory_stocks\` inside \`children\`.
        `.trim(),
      },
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
            showCards: {
              type: "boolean",
              description:
                "Set true (default) when browsing/showing products to the customer. Set false when only checking variants, options, or price for a product the customer already selected (e.g. after clicking Order Now).",
            },
          },
        },
        async execute(args, ctx) {
          const q = String(args.query ?? "").trim();
          const showCards = args.showCards !== false;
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
            message: showCards
              ? `Found ${results.length} catalog item(s). Product cards have been attached automatically — write a short 1-sentence reply introducing them (do NOT call send_cards again).`
              : `Found ${results.length} catalog item(s) for lookup only (no cards attached). Now reply directly and call send_quick_replies if the item has variants/options.`,
            data: results,
            ...(showCards && cards.length > 0 ? { action: { type: "cards", cards } } : {}),
          };
        },
      },
      {
        name: "products.match_by_image",
        description:
          "Hybrid visual product search: compares a customer's uploaded photo against product thumbnails using cached image descriptions and direct visual verification. ALWAYS call this when a customer sends an image asking if a product is available.",
        scope: "customer",
        parameters: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "Visual keywords describing what you see in the customer's photo (e.g. 'redwood trees forest sunlight' or 'black leather sneaker').",
            },
            imageUrl: {
              type: "string",
              description: "Exact customer photo URL (from [imageUrl: ...] in the message).",
            },
          },
          required: ["query"],
        },
        async execute(args, ctx) {
          if (typeof window !== "undefined") {
            return { ok: false, message: "Visual matching runs on the server only." };
          }
          const { matchProductByVisual } = await import("./lib/visualMatch");
          const match = await matchProductByVisual({
            orgId: ctx.orgId,
            query: String(args.query ?? ""),
            customerImageUrl: args.imageUrl ? String(args.imageUrl) : undefined,
          });
          if (!match.matched || !match.product) {
            return {
              ok: true,
              message:
                "No matching active product found for that photo. Politely inform the customer (do NOT show random unrelated products).",
              data: null,
            };
          }
          const item = match.product;
          const card = {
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
              { title: "Order Now", payload: `ORDER_ID_${item.id}_${item.name}` },
              { title: "View Details", payload: `VIEW_ID_${item.id}_${item.name}` },
            ],
          };
          return {
            ok: true,
            message: `Matched product "${item.name}" visually! Card attached automatically — write a short 1-sentence reply.`,
            data: item,
            action: { type: "cards", cards: [card] },
          };
        },
      },
      {
        name: "products.catalog_summary",
        description:
          "Get organization-wide product catalog summary in one call: total, active, draft, archived, byType (physical, digital, service), missingPhoto, and uncategorized counts.",
        scope: "workspace",
        parameters: { type: "object", properties: {} },
        async execute(_args, ctx) {
          const rows = (await ProductModel.find({
            where: { organization: ctx.orgId },
            select: {
              id: true,
              status: true,
              productType: true,
              thumbnail: true,
              category: true,
            },
            limit: { take: 5000, skip: 0 },
          }).catch(() => [])) as Array<{
            id: number;
            status?: string;
            productType?: string;
            thumbnail?: string | null;
            category?: unknown;
          }>;

          let active = 0;
          let draft = 0;
          let archived = 0;
          let physical = 0;
          let digital = 0;
          let service = 0;
          let missingPhoto = 0;
          let uncategorized = 0;

          for (const r of rows ?? []) {
            if (r.status === "active") active++;
            else if (r.status === "draft") draft++;
            else if (r.status === "archived") archived++;

            if (r.productType === "digital") digital++;
            else if (r.productType === "service") service++;
            else physical++;

            if (!r.thumbnail) missingPhoto++;
            if (!r.category) uncategorized++;
          }

          const data = {
            total: rows?.length ?? 0,
            active,
            draft,
            archived,
            byType: { physical, digital, service },
            health: { missingPhoto, uncategorized },
          };
          return {
            ok: true,
            message: `Catalog: ${data.total} products (${active} active, ${draft} draft, ${archived} archived). Missing photo: ${missingPhoto}, Uncategorized: ${uncategorized}.`,
            data,
          };
        },
      },
      {
        name: "products.list_categories",
        description:
          "List active product categories so the customer AI can answer 'what categories/types of products do you have?' quickly.",
        scope: "customer",
        parameters: { type: "object", properties: {} },
        async execute(_args, ctx) {
          const rows = (await ProductCategoryModel.find({
            where: { organization: ctx.orgId, status: "active" },
            select: { id: true, name: true },
            order: { name: "asc" },
            limit: { take: 50, skip: 0 },
          }).catch(() => [])) as Array<{ id: number; name?: string }>;
          const list = (rows ?? []).map((r) => ({
            id: Number(r.id),
            name: String(r.name ?? ""),
          }));
          if (list.length === 0) {
            return {
              ok: true,
              message: "No active categories found.",
              data: [],
            };
          }
          return {
            ok: true,
            message: `Active categories: ${list.map((c) => c.name).join(", ")}.`,
            data: list,
          };
        },
      },
    ],
  },
};

export default config;
