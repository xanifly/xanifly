import { PackagePlus } from "lucide-react";
import type { AppConfig } from "xanos";
import { getDhakaMonthRange } from "@/workspace-ai/dateContext";
import { PurchasesDocs } from "./docs";
import { purchaseDrawers } from "./drawers";
import { purchasesPermission } from "./permission";
import { purchaseWidgets } from "./widgets";
import { PurchaseItemModel, PurchaseModel } from "./db";

const config: AppConfig = {
  type: "app",
  id: "purchases",
  name: "Purchases",
  description:
    "Manage supplier purchase orders, stock receiving, and payable balances.",
  icon: PackagePlus,
  color: "#6366f1",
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
    "construction_real_estate",
    "agriculture_farming",
  ],
  order: 35,
  appdocs: PurchasesDocs,
  onUninstall: {
    message:
      "Uninstalling Purchases will permanently delete all purchase orders and line items.",
    callback() {},
  },
  permissions: purchasesPermission,
  widgets: purchaseWidgets,
  drawers: purchaseDrawers,
  ai: {
    models: {
      PurchaseModel,
      PurchaseItemModel,
    },
    navigate: [
      { name: "purchases_overview", url: "/purchases", description: "Purchases overview" },
      { name: "purchases_list", url: "/purchases/list", description: "All supplier purchase orders" },
      { name: "purchases_reports", url: "/purchases/reports", description: "Purchase analytics and reports" },
    ],
    actions: [
      { name: "create_purchase", description: "Open the New Purchase Order creation drawer.", drawer: "purchases:create" },
      { name: "view_purchase", description: "Open the Purchase Order details drawer.", drawer: "purchases:view" },
    ],
    system: [
      {
        title: "Purchase Reporting",
        scope: "workspace",
        prompt: `
- Prefer \`purchases.summary\` for monthly purchase totals, pending orders, and unpaid supplier bills.
        `.trim(),
      },
    ],
    tools: [
      {
        name: "purchases.summary",
        description:
          "Get exact organization-wide purchase order summary: counts by status, this month's total, all-time total, paid, and due amounts.",
        scope: "workspace",
        parameters: { type: "object", properties: {} },
        async execute(_args, ctx) {
          const month = getDhakaMonthRange();
          const orgWhere = { organization: ctx.orgId };
          const validStatus = { notIn: ["cancelled"] as const };
          const [total, orderedCount, receivedCount, monthTotal, allTotal, allDue] =
            await Promise.all([
              PurchaseModel.count(orgWhere),
              PurchaseModel.count({ ...orgWhere, status: "ordered" }),
              PurchaseModel.count({ ...orgWhere, status: "received" }),
              PurchaseModel.sum("totalAmount", { ...orgWhere, status: validStatus, createdAt: { between: [month.start, month.end] } }),
              PurchaseModel.sum("totalAmount", { ...orgWhere, status: validStatus }),
              PurchaseModel.sum("dueAmount", { ...orgWhere, status: validStatus }),
            ]);
          const data = {
            total: Number(total ?? 0),
            ordered: Number(orderedCount ?? 0),
            received: Number(receivedCount ?? 0),
            thisMonth: Number(monthTotal ?? 0),
            allTimeTotal: Number(allTotal ?? 0),
            totalDue: Number(allDue ?? 0),
          };
          return {
            ok: true,
            message: `Purchases: ${data.total} (This month: ${data.thisMonth}, Due: ${data.totalDue}).`,
            data,
          };
        },
      },
    ],
  },
};

export default config;
