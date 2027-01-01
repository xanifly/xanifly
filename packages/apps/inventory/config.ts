import { Boxes, Printer } from "lucide-react";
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
      label: "Barcode Labels",
      icon: Printer,
      href: "/labels",
      permission: "view",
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
- When highlighting business risks, call out out-of-stock and low-stock items concisely.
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
    ],
  },
};

export default config;
