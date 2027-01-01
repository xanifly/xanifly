import { ArrowLeftRight, Boxes, Printer, SlidersHorizontal } from "lucide-react";
import type { AppConfig } from "xanos";
import { ProductModel, ProductVariantModel } from "@xanos/products/db";
import { InventoryDocs } from "./docs";
import { inventoryDrawers } from "./drawers";
import { inventoryPermission } from "./permission";
import { inventoryWidgets } from "./widgets";
import {
  InventoryMovementModel,
  InventoryStockModel,
  StockAuditItemModel,
  StockAuditModel,
  StockTransferItemModel,
  StockTransferModel,
} from "./db";

const config: AppConfig = {
  type: "app",
  id: "inventory",
  name: "Inventory",
  description: "Track stock levels, warehouses, transfers, and low-stock alerts.",
  icon: Boxes,
  color: "#10b981",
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
    "transportation_logistics",
    "agriculture_farming",
  ],
  order: 20,
  appdocs: InventoryDocs,
  onUninstall: {
    message:
      "Uninstalling Inventory will permanently delete stock levels, warehouse balances, and adjustment logs.",
    callback() {},
  },
  permissions: inventoryPermission,
  widgets: inventoryWidgets,
  drawers: inventoryDrawers,
  contextMenu: [
    {
      label: "Adjust Stock",
      icon: SlidersHorizontal,
      drawer: "inventory:adjust",
      permission: "adjust",
    },
    {
      label: "Transfer Stock",
      icon: ArrowLeftRight,
      drawer: "inventory:transfer",
      permission: "transfer",
    },
    {
      label: "Barcode Labels",
      icon: Printer,
      href: "/labels",
      permission: "print_labels",
    },
  ],
  ai: {
    models: {
      InventoryStockModel,
      InventoryMovementModel,
      StockTransferModel,
      StockTransferItemModel,
      StockAuditModel,
      StockAuditItemModel,
    },
    navigate: [
      { name: "inventory_overview", url: "/inventory", description: "Inventory overview dashboard" },
      { name: "inventory_stock", url: "/inventory/stock", description: "Current stock levels" },
      { name: "inventory_movements", url: "/inventory/movements", description: "Stock movement logs" },
      { name: "inventory_transfers", url: "/inventory/transfers", description: "Stock transfers between branches" },
      { name: "inventory_audits", url: "/inventory/audits", description: "Stock audits and counts" },
      { name: "inventory_labels", url: "/inventory/labels", description: "Barcode labels printing" },
      { name: "inventory_reports", url: "/inventory/reports", description: "Inventory valuation and reports" },
      { name: "inventory_settings", url: "/inventory/settings", description: "Inventory settings (reorder point, negative stock, label defaults)" },
    ],
    actions: [
      { name: "adjust_stock", description: "Open the Stock Adjustment drawer.", drawer: "inventory:adjust" },
      { name: "transfer_stock", description: "Open the Stock Transfer drawer.", drawer: "inventory:transfer" },
      { name: "receive_stock", description: "Open the Bulk Stock Receive drawer.", drawer: "inventory:receive" },
      { name: "audit_stock", description: "Open the Stock Audit drawer.", drawer: "inventory:audit" },
    ],
    system: [
      {
        title: "Inventory & Stock Reporting",
        scope: "workspace",
        prompt: `
- Use \`set_stock\` to set an exact stock quantity (absolute upsert, never adds).
- Prefer \`inventory.stock_summary\` for total stock counts, low-stock, out-of-stock, and inventory valuation questions.
- Prefer \`inventory.low_stock_list\` when asked which specific products/SKUs are out of stock or running low.
- When highlighting business risks, call out out-of-stock and low-stock items concisely.
        `.trim(),
      },
      {
        title: "Stock Availability",
        scope: "customer",
        prompt: `
- When a customer asks if a product, size, or variant is available / in stock, call \`inventory.check_availability\` with the product name (and optional variant/size).
- Only share the availability status (In Stock, Limited Stock, or Out of Stock) — never reveal exact internal stock counts or cost prices.
        `.trim(),
      },
    ],
    tools: [
      {
        name: "inventory.stock_summary",
        description:
          "Get exact organization-wide stock summary in one call by combining active product variants with inventory stocks: totalProducts, activeVariants, inStock, lowStock, outOfStock, totalUnits, costValue, and retailValue.",
        scope: "workspace",
        parameters: { type: "object", properties: {} },
        async execute(_args, ctx) {
          const orgWhere = { organization: ctx.orgId };
          const [totalProducts, variants, stocks] = await Promise.all([
            ProductModel.count(orgWhere),
            ProductVariantModel.find({
              where: { ...orgWhere, status: "active" },
              select: { id: true, costPrice: true, sellingPrice: true },
              limit: { take: 5000, skip: 0 },
            }),
            InventoryStockModel.find({
              where: orgWhere,
              select: { variant: true, quantity: true, reorderPoint: true },
              limit: { take: 10000, skip: 0 },
            }),
          ]);

          const qtyByVariant = new Map<number, { qty: number; reorder: number }>();
          for (const s of stocks ?? []) {
            const vid = Number(
              typeof (s as any).variant === "object"
                ? (s as any).variant?.id
                : (s as any).variant,
            );
            if (!Number.isFinite(vid) || vid <= 0) continue;
            const prev = qtyByVariant.get(vid) ?? { qty: 0, reorder: 5 };
            prev.qty += Number((s as any).quantity ?? 0);
            const rp = Number((s as any).reorderPoint ?? 5);
            if (rp > prev.reorder) prev.reorder = rp;
            qtyByVariant.set(vid, prev);
          }

          let inStock = 0;
          let lowStock = 0;
          let outOfStock = 0;
          let totalUnits = 0;
          let costValue = 0;
          let retailValue = 0;

          for (const v of variants ?? []) {
            const vid = Number((v as any).id);
            const info = qtyByVariant.get(vid) ?? { qty: 0, reorder: 5 };
            const qty = info.qty;
            const cost = Number((v as any).costPrice ?? 0);
            const price = Number((v as any).sellingPrice ?? 0);
            if (qty <= 0) {
              outOfStock += 1;
            } else {
              inStock += 1;
              if (qty <= info.reorder) lowStock += 1;
              totalUnits += qty;
              costValue += qty * cost;
              retailValue += qty * price;
            }
          }

          const data = {
            totalProducts: Number(totalProducts ?? 0),
            activeVariants: Array.isArray(variants) ? variants.length : 0,
            inStock,
            lowStock,
            outOfStock,
            totalUnits: Number(totalUnits.toFixed(3)),
            costValue: Number(costValue.toFixed(2)),
            retailValue: Number(retailValue.toFixed(2)),
          };

          return {
            ok: true,
            message: `${data.activeVariants} active variants: ${inStock} in stock, ${lowStock} low stock, ${outOfStock} out of stock. Total units: ${data.totalUnits}, Cost value: ${data.costValue}, Retail value: ${data.retailValue}.`,
            data,
          };
        },
      },
      {
        name: "inventory.low_stock_list",
        description:
          "List active product variants that are currently out of stock or at/below their reorder point, sorted with out-of-stock items first.",
        scope: "workspace",
        parameters: {
          type: "object",
          properties: {
            limit: {
              type: "number",
              description: "Maximum number of items to return (default 15, max 50).",
            },
            filter: {
              type: "string",
              description: "Filter: all (default), low_stock, or out_of_stock.",
              enum: ["all", "low_stock", "out_of_stock"],
            },
          },
        },
        async execute(args, ctx) {
          const maxItems = Math.min(50, Math.max(1, Number(args.limit ?? 15) || 15));
          const filter = String(args.filter ?? "all");
          const orgWhere = { organization: ctx.orgId };
          const [products, variants, stocks] = await Promise.all([
            ProductModel.find({
              where: { ...orgWhere, status: "active" },
              select: { id: true, name: true, trackInventory: true },
              limit: { take: 5000, skip: 0 },
            }),
            ProductVariantModel.find({
              where: { ...orgWhere, status: "active" },
              select: { id: true, product: true, title: true, sku: true },
              limit: { take: 5000, skip: 0 },
            }),
            InventoryStockModel.find({
              where: orgWhere,
              select: { variant: true, quantity: true, reorderPoint: true },
              limit: { take: 10000, skip: 0 },
            }),
          ]);

          const prodMap = new Map<number, { name: string; track: boolean }>();
          for (const p of (products ?? []) as any[]) {
            prodMap.set(Number(p.id), {
              name: String(p.name ?? ""),
              track: Boolean(p.trackInventory),
            });
          }

          const qtyByVariant = new Map<number, { qty: number; reorder: number }>();
          for (const s of (stocks ?? []) as any[]) {
            const vid = Number(
              typeof s.variant === "object" ? s.variant?.id : s.variant,
            );
            if (!Number.isFinite(vid) || vid <= 0) continue;
            const prev = qtyByVariant.get(vid) ?? { qty: 0, reorder: 5 };
            prev.qty += Number(s.quantity ?? 0);
            const rp = Number(s.reorderPoint ?? 5);
            if (rp > prev.reorder) prev.reorder = rp;
            qtyByVariant.set(vid, prev);
          }

          const items: Array<{
            name: string;
            variant: string;
            sku: string | null;
            quantity: number;
            reorderPoint: number;
            status: "out_of_stock" | "low_stock";
          }> = [];

          for (const v of (variants ?? []) as any[]) {
            const pid = Number(
              typeof v.product === "object" ? v.product?.id : v.product,
            );
            const prod = prodMap.get(pid);
            if (!prod || !prod.track) continue;
            const info = qtyByVariant.get(Number(v.id)) ?? { qty: 0, reorder: 5 };
            const status =
              info.qty <= 0
                ? "out_of_stock"
                : info.qty <= info.reorder
                  ? "low_stock"
                  : null;
            if (!status) continue;
            if (filter !== "all" && filter !== status) continue;
            items.push({
              name: prod.name,
              variant: String(v.title ?? "Default"),
              sku: v.sku ? String(v.sku) : null,
              quantity: Number(info.qty.toFixed(3)),
              reorderPoint: info.reorder,
              status,
            });
          }

          items.sort((a, b) => a.quantity - b.quantity);
          const sliced = items.slice(0, maxItems);
          return {
            ok: true,
            message:
              items.length === 0
                ? "All tracked active items are adequately stocked."
                : `Found ${items.length} item(s) needing restock (showing ${sliced.length}).`,
            data: { total: items.length, items: sliced },
          };
        },
      },
      {
        name: "inventory.check_availability",
        description:
          "Check whether a product (and optional variant/size) is in stock, limited stock, or out of stock. Safe for customers (does not expose exact counts or costs).",
        scope: "customer",
        parameters: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "Product name or keyword.",
            },
            variant: {
              type: "string",
              description: "Optional variant/size/color name (e.g. M, L, Black).",
            },
          },
          required: ["query"],
        },
        async execute(args, ctx) {
          const q = String(args.query ?? "").trim();
          const variantQuery = String(args.variant ?? "").trim().toLowerCase();
          if (!q) {
            return { ok: false, message: "Product name is required." };
          }
          const products = (await ProductModel.find({
            where: {
              organization: ctx.orgId,
              status: "active",
              name: { contains: q, mode: "insensitive" },
            },
            select: { id: true, name: true, trackInventory: true },
            limit: { take: 5, skip: 0 },
          }).catch(() => [])) as any[];
          if (!products || products.length === 0) {
            return {
              ok: true,
              message: `No active product found matching "${q}".`,
              data: [],
            };
          }
          const productIds = products.map((p) => Number(p.id));
          const [variants, stocks] = await Promise.all([
            ProductVariantModel.find({
              where: {
                organization: ctx.orgId,
                product: { in: productIds },
                status: "active",
              },
              select: { id: true, product: true, title: true, sellingPrice: true },
              limit: { take: 50, skip: 0 },
            }).catch(() => []),
            InventoryStockModel.find({
              where: {
                organization: ctx.orgId,
                product: { in: productIds },
              },
              select: { variant: true, quantity: true, reserved: true, reorderPoint: true },
              limit: { take: 200, skip: 0 },
            }).catch(() => []),
          ]);

          const availByVariant = new Map<number, { avail: number; reorder: number }>();
          for (const s of (stocks ?? []) as any[]) {
            const vid = Number(
              typeof s.variant === "object" ? s.variant?.id : s.variant,
            );
            if (!Number.isFinite(vid) || vid <= 0) continue;
            const prev = availByVariant.get(vid) ?? { avail: 0, reorder: 5 };
            prev.avail += Math.max(
              0,
              Number(s.quantity ?? 0) - Number(s.reserved ?? 0),
            );
            const rp = Number(s.reorderPoint ?? 5);
            if (rp > prev.reorder) prev.reorder = rp;
            availByVariant.set(vid, prev);
          }

          const results = products.map((p) => {
            const pid = Number(p.id);
            const pVariants = ((variants ?? []) as any[]).filter((v) => {
              const vPid = Number(
                typeof v.product === "object" ? v.product?.id : v.product,
              );
              if (vPid !== pid) return false;
              if (!variantQuery) return true;
              return String(v.title ?? "").toLowerCase().includes(variantQuery);
            });
            return {
              product: String(p.name ?? ""),
              variants: pVariants.map((v) => {
                const info = availByVariant.get(Number(v.id)) ?? {
                  avail: 0,
                  reorder: 5,
                };
                const availability = !p.trackInventory
                  ? "in_stock"
                  : info.avail <= 0
                    ? "out_of_stock"
                    : info.avail <= info.reorder
                      ? "limited_stock"
                      : "in_stock";
                return {
                  title: String(v.title ?? "Default"),
                  price: Number(v.sellingPrice ?? 0),
                  availability,
                };
              }),
            };
          });

          return {
            ok: true,
            message: `Checked availability for ${results.length} matching product(s). Share only the status (In Stock / Limited Stock / Out of Stock).`,
            data: results,
          };
        },
      },
    ],
  },
};

export default config;
